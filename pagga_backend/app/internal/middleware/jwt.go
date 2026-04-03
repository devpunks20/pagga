package middleware

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"pagga_backend/app/internal/config"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

// JWTAuthMiddleware validates Bearer token and puts user_id and company_id into Gin context.
// Falls back to X-API-Key header when no valid JWT is present.
func JWTAuthMiddleware(cfg *config.Config, db *gorm.DB) gin.HandlerFunc {
	secret := []byte(cfg.AppConfig.JWTToken.JwtSecret)

	return func(c *gin.Context) {
		// Try JWT auth first
		if tryJWTAuth(c, secret, db) {
			c.Next()
			return
		}

		// Fallback: try API key auth
		if tryAPIKeyAuth(c, db) {
			c.Next()
			return
		}

		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
	}
}

// tryJWTAuth validates a Bearer JWT token and sets user_id/company_id in context.
// Returns true if authentication succeeded.
func tryJWTAuth(c *gin.Context, secret []byte, db *gorm.DB) bool {
	authHeader := c.GetHeader("Authorization")
	if authHeader == "" {
		return false
	}

	parts := strings.SplitN(authHeader, " ", 2)
	if len(parts) != 2 || parts[0] != "Bearer" {
		return false
	}

	token, err := jwt.Parse(parts[1], func(t *jwt.Token) (interface{}, error) {
		return secret, nil
	})
	if err != nil || !token.Valid {
		return false
	}

	var userIDStr string
	if claims, ok := token.Claims.(jwt.MapClaims); ok {
		if raw, ok := claims["user_id"]; ok {
			switch v := raw.(type) {
			case string:
				userIDStr = v
				c.Set("user_id", v)
			case float64:
				userIDStr = formatUserID(v)
				c.Set("user_id", userIDStr)
			}
		}
	}

	// Look up user's company from team_members table
	if userIDStr != "" && db != nil {
		ctx := context.Background()
		var companyID uint

		// Try to parse as numeric user ID first
		if userID, err := strconv.ParseUint(userIDStr, 10, 32); err == nil {
			// Numeric user_id - query by user_id directly
			if err := db.WithContext(ctx).Table("team_members").
				Where("user_id = ? AND status = ?", uint(userID), "ACTIVE").
				Select("company_id").
				Limit(1).
				Scan(&companyID).Error; err == nil && companyID > 0 {
				c.Set("company_id", fmt.Sprintf("%d", companyID))
			}
		} else {
			// String user_id (probably email) - look up user first, then find team membership
			var user struct {
				ID uint
			}
			if err := db.WithContext(ctx).Table("users").
				Where("email = ?", userIDStr).
				Select("id").
				First(&user).Error; err == nil && user.ID > 0 {
				// Found user, now find their company
				if err := db.WithContext(ctx).Table("team_members").
					Where("user_id = ? AND status = ?", user.ID, "ACTIVE").
					Select("company_id").
					Limit(1).
					Scan(&companyID).Error; err == nil && companyID > 0 {
					c.Set("company_id", fmt.Sprintf("%d", companyID))
				}
			}
		}
	}

	return true
}

// tryAPIKeyAuth validates an X-API-Key header against the api_keys table.
// Only accepts keys with a company_id (rejects external developer keys).
// Returns true if authentication succeeded.
func tryAPIKeyAuth(c *gin.Context, db *gorm.DB) bool {
	apiKey := c.GetHeader("X-API-Key")
	if apiKey == "" || db == nil {
		return false
	}

	hash := sha256.Sum256([]byte(apiKey))
	keyHash := hex.EncodeToString(hash[:])

	var result struct {
		ID        string
		CompanyID *uint
		KeyPrefix string
	}
	err := db.WithContext(context.Background()).Table("api_keys").
		Select("id, company_id, key_prefix").
		Where("key_hash = ? AND revoked_at IS NULL", keyHash).
		First(&result).Error
	if err != nil || result.CompanyID == nil {
		return false
	}

	c.Set("user_id", "bot:"+result.KeyPrefix)
	c.Set("company_id", fmt.Sprintf("%d", *result.CompanyID))

	// Update last_used_at asynchronously
	go db.Exec("UPDATE api_keys SET last_used_at = NOW() WHERE id = ?", result.ID)

	return true
}

// formatUserID converts float user_id from JWT claims to integer-like string.
func formatUserID(v float64) string {
	return strings.TrimSuffix(strings.TrimRight(fmt.Sprintf("%.0f", v), "0"), ".")
}
