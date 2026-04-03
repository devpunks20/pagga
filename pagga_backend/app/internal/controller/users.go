package controller

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// GetCurrentUser returns текущего авторизованного пользователя.
// @Summary Получить текущего пользователя
// @Description Возвращает данные текущего авторизованного пользователя
// @Tags Users
// @Accept json
// @Produce json
// @Success 200 {object} models.User
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /users/me [get]
func (c *Controller) GetCurrentUser(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	user, err := c.storage.User.GetByEmail(ctx, userID)
	if err != nil {
		c.log.Errorf("error getting current user: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "user_get_failed"})
		return
	}
	if user == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "user_not_found"})
		return
	}

	ctx.JSON(http.StatusOK, user)
}

// GetCurrentUserStatus возвращает статус готовности пользователя к работе с контрактами.
// @Summary Проверить статус готовности пользователя
// @Description Возвращает информацию о том, что нужно сделать пользователю перед работой с контрактами
// @Tags Users
// @Accept json
// @Produce json
// @Success 200 {object} map[string]interface{}
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /users/me/status [get]
func (c *Controller) GetCurrentUserStatus(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	user, err := c.storage.User.GetByEmail(ctx, userID)
	if err != nil {
		c.log.Errorf("error getting current user: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "user_get_failed"})
		return
	}
	if user == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "user_not_found"})
		return
	}

	emailVerified := user.EmailVerified
	// walletConnected := user.TONAddress != "" && user.TONPublicKey != ""
	isReady := emailVerified // && walletConnected

	missing := []string{}
	if !emailVerified {
		missing = append(missing, "email_verification")
	}
	// if !walletConnected {
	// 	missing = append(missing, "wallet_connection")
	// }

	ctx.JSON(http.StatusOK, gin.H{
		"emailVerified": emailVerified,
		// "walletConnected":     walletConnected,
		"isReady":             isReady,
		"missingRequirements": missing,
	})
}

// ProvisionWallets creates embedded Privy wallets for all users who are missing one.
// @Summary Provision wallets for users without one
// @Description Creates embedded Ethereum wallets via Privy API for all users that have a Privy ID but no wallet address
// @Tags Admin
// @Produce json
// @Success 200 {object} map[string]interface{}
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /admin/wallets/provision [post]
func (c *Controller) ProvisionWallets(ctx *gin.Context) {
	results, err := c.services.PrivyWallet.ProvisionMissingWallets(ctx.Request.Context())
	if err != nil {
		c.log.Errorf("Failed to provision wallets: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{
			"error":   "provision_failed",
			"message": err.Error(),
		})
		return
	}

	succeeded := 0
	failed := 0
	for _, r := range results {
		if r.Success {
			succeeded++
		} else {
			failed++
		}
	}

	// Also sync partner wallet_addresses from Privy for any partners without one
	partnersSynced, syncErr := c.services.PrivyWallet.SyncPartnerWallets(ctx.Request.Context())
	if syncErr != nil {
		c.log.Errorf("Failed to sync partner wallets: %v", syncErr)
	}

	ctx.JSON(http.StatusOK, gin.H{
		"total":           len(results),
		"succeeded":       succeeded,
		"failed":          failed,
		"results":         results,
		"partners_synced": partnersSynced,
	})
}

