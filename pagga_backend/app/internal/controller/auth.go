package controller

import (
	"net/http"

	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
)

// AuthController exposes auxiliary auth endpoints (refresh, etc.).
type AuthController struct {
	auth *services.AuthService
}

// NewAuthController constructs AuthController.
func NewAuthController(auth *services.AuthService) *AuthController {
	return &AuthController{auth: auth}
}

type refreshTokenRequest struct {
	RefreshToken string `json:"refresh_token" binding:"required"`
}

// HandleRefreshBearer обновляет access/refresh токены по refresh токену.
// @Summary Обновление access/refresh токенов
// @Description Обновляет access/refresh токены. Передайте refresh токен в теле запроса
// @Tags Auth
// @Accept json
// @Produce json
// @Param request body refreshTokenRequest true "Refresh токен"
// @Success 200 {object} services.TokenPair
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Router /auth/refresh [post]
func (c *AuthController) HandleRefreshBearer(ctx *gin.Context) {
	var req refreshTokenRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body"})
		return
	}

	tokens, err := c.auth.RefreshTokens(ctx.Request.Context(), req.RefreshToken)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, tokens)
}
