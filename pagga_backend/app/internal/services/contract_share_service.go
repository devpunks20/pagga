package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"github.com/golang-jwt/jwt/v5"
)

// ContractShareClaims holds JWT claims for share tokens.
type ContractShareClaims struct {
	ContractExternalID string `json:"contract_external_id"`
	RecipientEmail     string `json:"recipient_email"`
	RecipientID        string `json:"recipient_id"`
	jwt.RegisteredClaims
}

// RecipientShareInfo describes one recipient and share link.
type RecipientShareInfo struct {
	Email     string `json:"email"`
	ShareLink string `json:"shareLink"`
}

// ContractShareService encapsulates contract sharing logic (tokens + emails).
type ContractShareService struct {
	cfg         *config.Config
	storage     *storage.Storage
	log         *logging.Logger
	emailSender EmailSender
}

// NewContractShareService creates ContractShareService.
func NewContractShareService(
	cfg *config.Config,
	st *storage.Storage,
	log *logging.Logger,
) *ContractShareService {
	return &ContractShareService{
		cfg:         cfg,
		storage:     st,
		log:         log,
		emailSender: NewEmailSender(cfg, log),
	}
}

// GenerateShareToken creates a JWT share token (HS256) with the given claims.
func (s *ContractShareService) GenerateShareToken(externalID, recipientID, email string, ttl time.Duration) (string, error) {
	secret := []byte(s.cfg.AppConfig.JWTToken.JwtSecret)
	if len(secret) == 0 {
		return "", fmt.Errorf("JWT_SECRET is not configured")
	}
	now := time.Now().UTC()
	claims := ContractShareClaims{
		ContractExternalID: externalID,
		RecipientEmail:     email,
		RecipientID:        recipientID,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
			IssuedAt:  jwt.NewNumericDate(now),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(secret)
}

// ParseShareToken parses and validates a JWT share token, returns claims on success.
func (s *ContractShareService) ParseShareToken(tokenString string) (*ContractShareClaims, error) {
	secret := []byte(s.cfg.AppConfig.JWTToken.JwtSecret)
	token, err := jwt.ParseWithClaims(tokenString, &ContractShareClaims{}, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", t.Header["alg"])
		}
		return secret, nil
	})
	if err != nil {
		return nil, err
	}
	claims, ok := token.Claims.(*ContractShareClaims)
	if !ok || !token.Valid {
		return nil, fmt.Errorf("invalid share token")
	}
	return claims, nil
}

// isJWT returns true if the string looks like a JWT (three base64 parts separated by dots).
func isJWT(s string) bool {
	parts := strings.Split(s, ".")
	return len(parts) == 3
}

// ShareContract creates share tokens for recipients and sends email invites.
func (s *ContractShareService) ShareContract(
	ctx context.Context,
	externalID string,
	recipientEmails []string,
	message string,
	ttlDays int,
) ([]RecipientShareInfo, error) {
	if ttlDays <= 0 {
		ttlDays = 30
	}
	expiresAt := time.Now().UTC().Add(time.Duration(ttlDays) * 24 * time.Hour)

	contract, err := s.storage.Contract.GetByID(ctx, externalID)
	if err != nil {
		return nil, fmt.Errorf("get contract by external ID: %w", err)
	}
	if contract == nil {
		return nil, fmt.Errorf("contract not found")
	}

	domain := s.cfg.AppConfig.Api.BaseURL
	if domain == "" {
		domain = "http://localhost:8006"
	}

	var infos []RecipientShareInfo

	ttl := time.Duration(ttlDays) * 24 * time.Hour
	for _, email := range recipientEmails {
		if email == "" {
			continue
		}

		token, err := s.GenerateShareToken(contract.ExternalID, "", email, ttl)
		if err != nil {
			return nil, fmt.Errorf("generate share token: %w", err)
		}
		shareToken := &models.ContractShareToken{
			Token:          token,
			ContractID:     contract.ID,
			RecipientEmail: email,
			ExpiresAt:      expiresAt,
		}

		if err := s.storage.ContractShare.Create(ctx, shareToken); err != nil {
			return nil, fmt.Errorf("create share token: %w", err)
		}

		link := fmt.Sprintf("%s/api/v1/contracts/view/%s", domain, token)
		infos = append(infos, RecipientShareInfo{
			Email:     email,
			ShareLink: link,
		})

		subject := "You have been invited to sign a contract"
		body := fmt.Sprintf("You have been invited to sign a contract.\n\nLink: %s\n\nMessage: %s\n", link, message)
		if err := s.emailSender.SendInvite(email, subject, body); err != nil {
			s.log.Errorf("failed to send invite email to %s: %v", email, err)
		}
	}

	// Mark contract as shared.
	contract.IsShared = true
	if err := s.storage.Contract.Update(ctx, contract); err != nil {
		s.log.Warnf("failed to set is_shared on contract: %v", err)
	}

	return infos, nil
}

// GetContractByShareToken validates token and returns contract and recipient email.
// Supports JWT tokens; falls back to UUID lookup for legacy tokens.
func (s *ContractShareService) GetContractByShareToken(
	ctx context.Context,
	tokenStr string,
) (*models.Contract, string, error) {
	if isJWT(tokenStr) {
		claims, err := s.ParseShareToken(tokenStr)
		if err != nil {
			return nil, "", fmt.Errorf("invalid_share_token")
		}
		// Verify token exists in DB (we issued it)
		shareToken, err := s.storage.ContractShare.GetByToken(ctx, tokenStr)
		if err != nil {
			return nil, "", fmt.Errorf("get share token: %w", err)
		}
		if shareToken == nil {
			return nil, "", fmt.Errorf("token_not_found")
		}
		contract, err := s.storage.Contract.GetByID(ctx, claims.ContractExternalID)
		if err != nil {
			return nil, "", fmt.Errorf("get contract: %w", err)
		}
		if contract == nil {
			return nil, "", fmt.Errorf("contract_not_found")
		}
		return contract, claims.RecipientEmail, nil
	}

	// Fallback: legacy UUID token lookup
	shareToken, err := s.storage.ContractShare.GetByToken(ctx, tokenStr)
	if err != nil {
		return nil, "", fmt.Errorf("get share token: %w", err)
	}
	if shareToken == nil {
		return nil, "", fmt.Errorf("token_not_found")
	}
	if time.Now().UTC().After(shareToken.ExpiresAt) {
		return nil, "", fmt.Errorf("token_expired")
	}
	contract, err := s.storage.Contract.GetByDBID(ctx, shareToken.ContractID)
	if err != nil {
		return nil, "", fmt.Errorf("get contract: %w", err)
	}
	if contract == nil {
		return nil, "", fmt.Errorf("contract_not_found")
	}
	return contract, shareToken.RecipientEmail, nil
}

// GeneratePublicShareLink creates a public share token and returns the link and expiration.
func (s *ContractShareService) GeneratePublicShareLink(ctx context.Context, externalID string, ttlDays int) (string, time.Time, error) {
	if ttlDays <= 0 {
		ttlDays = 30
	}
	ttl := time.Duration(ttlDays) * 24 * time.Hour
	expiresAt := time.Now().UTC().Add(ttl)

	contract, err := s.storage.Contract.GetByID(ctx, externalID)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("get contract: %w", err)
	}
	if contract == nil {
		return "", time.Time{}, fmt.Errorf("contract not found")
	}

	token, err := s.GenerateShareToken(externalID, "", "public@share", ttl)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("generate share token: %w", err)
	}
	shareToken := &models.ContractShareToken{
		Token:          token,
		ContractID:     contract.ID,
		RecipientEmail: "public@share",
		ExpiresAt:      expiresAt,
	}

	if err := s.storage.ContractShare.Create(ctx, shareToken); err != nil {
		return "", time.Time{}, fmt.Errorf("create share token: %w", err)
	}

	domain := s.cfg.AppConfig.Api.BaseURL
	if domain == "" {
		domain = "http://localhost:8006"
	}
	domain = trimTrailingSlash(domain)
	shareLink := fmt.Sprintf("%s/api/v1/contracts/public/%s", domain, token)

	s.log.Infof("Generated public share link for contract %s, expires at %s", externalID, expiresAt.Format(time.RFC3339))
	return shareLink, expiresAt, nil
}

func trimTrailingSlash(s string) string {
	for len(s) > 0 && s[len(s)-1] == '/' {
		s = s[:len(s)-1]
	}
	return s
}
