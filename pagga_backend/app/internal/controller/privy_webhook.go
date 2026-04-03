package controller

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// PrivyWebhookEvent соответствует payload от Privy
// https://docs.privy.io/user-management/users/webhooks/handling-events
type PrivyWebhookEvent struct {
	Type string `json:"type"`
	User struct {
		ID             string `json:"id"`
		CreatedAt      int64  `json:"created_at,omitempty"`
		IsGuest        bool   `json:"is_guest,omitempty"`
		LinkedAccounts []struct {
			Type             string `json:"type"`
			Address          string `json:"address"`
			FirstVerifiedAt  int64  `json:"first_verified_at,omitempty"`
			LatestVerifiedAt int64  `json:"latest_verified_at,omitempty"`
			VerifiedAt       int64  `json:"verified_at,omitempty"`
		} `json:"linked_accounts,omitempty"`
		Wallets []struct {
			Address string `json:"address"`
			Type    string `json:"type,omitempty"`
		} `json:"wallets,omitempty"`
		MfaMethods []interface{} `json:"mfa_methods,omitempty"`
	} `json:"user"`
	Account *struct {
		Type    string `json:"type"`
		Address string `json:"address"`
	} `json:"account,omitempty"`
}

func verifySvixSignature(body []byte, secret, id, timestamp, signature string, log *logging.Logger) error {
	ts, err := strconv.ParseInt(timestamp, 10, 64)
	if err != nil {
		return fmt.Errorf("invalid timestamp: %w", err)
	}

	now := time.Now().Unix()
	if now-ts > 300 {
		return fmt.Errorf("timestamp too old")
	}
	if ts-now > 300 {
		return fmt.Errorf("timestamp too far in future")
	}

	secretKeyBytes := []byte(secret)
	if strings.HasPrefix(secret, "whsec_") {
		base64Secret := strings.TrimPrefix(secret, "whsec_")
		var decodeErr error
		secretKeyBytes, decodeErr = base64.StdEncoding.DecodeString(base64Secret)
		if decodeErr != nil {
			return fmt.Errorf("failed to decode base64 secret: %w", decodeErr)
		}
	}

	signedContent := fmt.Sprintf("%s.%d.%s", id, ts, string(body))
	mac := hmac.New(sha256.New, secretKeyBytes)
	mac.Write([]byte(signedContent))
	expected := mac.Sum(nil)

	signatures := strings.Fields(signature)
	for _, sig := range signatures {
		sig = strings.TrimSpace(sig)
		if !strings.HasPrefix(sig, "v1,") {
			continue
		}
		base64Sig := strings.TrimPrefix(sig, "v1,")
		got, err := base64.StdEncoding.DecodeString(base64Sig)
		if err != nil {
			continue
		}
		if len(got) == len(expected) && subtle.ConstantTimeCompare(got, expected) == 1 {
			return nil
		}
	}

	return fmt.Errorf("signature verification failed")
}

// HandlePrivyWebhook handles webhook events from Privy. Validates Svix signature.
func HandlePrivyWebhook(authService *services.AuthService, cfg *config.Config, log *logging.Logger, db *gorm.DB) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		body, err := io.ReadAll(ctx.Request.Body)
		if err != nil {
			log.Errorf("Failed to read Privy webhook body: %v", err)
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "message": err.Error()})
			return
		}

		id := ctx.GetHeader("svix-id")
		timestamp := ctx.GetHeader("svix-timestamp")
		signature := ctx.GetHeader("svix-signature")

		if id == "" || timestamp == "" || signature == "" {
			log.Warnf("Missing svix headers: id=%s, timestamp=%s, signature=%s", id, timestamp, signature)
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_signature", "message": "Missing svix headers"})
			return
		}

		secret := cfg.AppConfig.Privy.WebhookSecret
		if secret == "" {
			log.Errorf("Privy webhook secret not configured")
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "server_configuration_error", "message": "Webhook secret not configured"})
			return
		}

		if err := verifySvixSignature(body, secret, id, timestamp, signature, log); err != nil {
			log.Warnf("Invalid Privy webhook signature: %v", err)
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_signature", "message": err.Error()})
			return
		}

		log.Infof("Privy webhook signature verified: id=%s", id)

		var event PrivyWebhookEvent
		if err := json.Unmarshal(body, &event); err != nil {
			log.Errorf("Failed to parse Privy webhook JSON: %v", err)
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "message": "Invalid JSON"})
			return
		}

		log.Infof("Privy webhook event: type=%s, user_id=%s", event.Type, event.User.ID)

		if event.Type == "privy.test" {
			ctx.JSON(http.StatusOK, gin.H{"received": true, "type": "privy.test"})
			return
		}

		privyUserID := event.User.ID
		if privyUserID == "" {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_required_field", "message": "Missing user.id"})
			return
		}

		c := ctx.Request.Context()
		user, err := authService.GetUserByPrivyUserID(c, privyUserID)
		if err != nil {
			log.Errorf("Failed to get user by Privy ID %s: %v", privyUserID, err)
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "storage_error"})
			return
		}
		if user == nil {
			log.Infof("User not found for Privy ID %s, ignoring webhook", privyUserID)
			ctx.JSON(http.StatusOK, gin.H{"received": true, "ignored": true, "reason": "user_not_found"})
			return
		}

		changed := false

		switch event.Type {
		case "user.created", "user.authenticated", "user.linked_account", "user.updated_account":
			for _, account := range event.User.LinkedAccounts {
				if (account.Type == "email" || account.Type == "google_oauth" || account.Type == "apple_oauth") && account.Address != "" {
					if user.Email == "" {
						user.Email = account.Address
						changed = true
					}
					if account.VerifiedAt > 0 && !user.EmailVerified {
						user.EmailVerified = true
						changed = true
					}
				}
			}

		case "user.wallet_created":
			for _, wallet := range event.User.Wallets {
				if wallet.Address != "" && user.PrivyWalletAddress == "" {
					user.PrivyWalletAddress = wallet.Address
					changed = true
					break
				}
			}
			// Sync new wallet into any partner records where this user is the primary contact
			// so the inviting org can see the address in @mention / send-money flows.
			if user.PrivyWalletAddress != "" && user.Email != "" && db != nil {
				walletValue := fmt.Sprintf(`"%s"`, user.PrivyWalletAddress)
				db.Exec(
					`UPDATE partners SET wallet_addresses = jsonb_set(COALESCE(wallet_addresses, '{}'), '{solana}', ?::jsonb, true), updated_at = NOW() WHERE primary_contact_email = ?`,
					walletValue, user.Email,
				)
				log.Infof("✅ Synced wallet %s to partner records for user %s", user.PrivyWalletAddress, user.Email)
			}
		}

		if changed {
			if err := authService.UpdateUser(c, user); err != nil {
				log.Errorf("Failed to update user %d: %v", user.ID, err)
				ctx.JSON(http.StatusInternalServerError, gin.H{"error": "user_update_failed"})
				return
			}
			log.Infof("Updated user %d from Privy webhook: type=%s", user.ID, event.Type)
		}

		ctx.JSON(http.StatusOK, gin.H{"received": true, "type": event.Type, "updated": changed})
	}
}
