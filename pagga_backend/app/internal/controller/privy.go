package controller

import (
	"fmt"
	"net/http"

	"pagga_backend/app/internal/entity"
	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// PrivyController handles authentication flows that are initiated from Privy.
type PrivyController struct {
	authService *services.AuthService
	log         *logging.Logger
	db          *gorm.DB
}

func NewPrivyController(authService *services.AuthService, log *logging.Logger, db *gorm.DB) *PrivyController {
	return &PrivyController{
		authService: authService,
		log:         log,
		db:          db,
	}
}

// Authenticate authorizes user via Privy and returns JWT token pair.
// @Summary Авторизация через Privy
// @Description Авторизует пользователя через Privy (email, OAuth, wallet) и возвращает JWT токены
// @Tags Privy Auth
// @Accept json
// @Produce json
// @Param request body entity.PrivyAuthRequest true "Данные авторизации"
// @Success 200 {object} entity.PrivyAuthResponse
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /privy/authenticate [post]
func (c *PrivyController) Authenticate(ctx *gin.Context) {
	var req entity.PrivyAuthRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{
			"error": "invalid_request_body",
		})
		return
	}

	user, err := c.authService.CreateOrGetPrivyUser(
		ctx.Request.Context(),
		req.LinkedAccountType,
		req.LinkedAccountID,
		req.PrivyUserID,
		req.PrivyWalletAddress,
	)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{
			"error": "auth_failed",
		})
		return
	}

	// Use email as user_id for consistency with notifications and contract parties
	userIdentifier := user.Email
	if userIdentifier == "" {
		// Fallback to PrivyLinkedAccountID for wallet-only users
		userIdentifier = user.PrivyLinkedAccountID
	}

	tokenPair, err := c.authService.GenerateTokenPairByUserID(ctx.Request.Context(), userIdentifier)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{
			"error": "token_generation_failed",
		})
		return
	}

	// If the user has a wallet address, sync it into any partner records where
	// they are the primary contact (so other users can see it for @mention / send-money).
	walletAddr := req.PrivyWalletAddress
	if walletAddr == "" {
		walletAddr = user.PrivyWalletAddress
	}
	if walletAddr != "" && user.Email != "" && c.db != nil {
		walletValue := fmt.Sprintf(`"%s"`, walletAddr)
		c.db.Exec(
			`UPDATE partners SET wallet_addresses = jsonb_set(COALESCE(wallet_addresses, '{}'), '{solana}', ?::jsonb, true), updated_at = NOW() WHERE primary_contact_email = ?`,
			walletValue, user.Email,
		)
		c.log.Infof("✅ Synced wallet %s to partner records for %s on login", walletAddr, user.Email)
	}

	ctx.JSON(http.StatusOK, entity.PrivyAuthResponse{
		User:         user,
		AccessToken:  tokenPair.AccessToken,
		RefreshToken: tokenPair.RefreshToken,
		PrivyUserID:  user.PrivyUserID,
	})
}
