package services

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"
)

// AuthService contains user authentication logic, including Privy-based flows.
type AuthService struct {
	cfg   *config.Config
	jwt   *JWTService
	users storage.UserRepository
	log   *logging.Logger
}

func NewAuthService(
	cfg *config.Config,
	jwt *JWTService,
	users storage.UserRepository,
	log *logging.Logger,
) *AuthService {
	return &AuthService{
		cfg:   cfg,
		jwt:   jwt,
		users: users,
		log:   log,
	}
}

// CreateOrGetPrivyUser either finds an existing user by linked account (email/wallet/telegram) or privy ID, or creates a new one.
// Search: FindByPrivyLinkedAccount -> GetByEmail (for email type, backward compat) -> GetByPrivyUserID.
// Email is only set for real email addresses; wallet-only users have empty Email.
func (s *AuthService) CreateOrGetPrivyUser(
	ctx context.Context,
	linkedAccountType string,
	linkedAccountID string,
	privyUserID string,
	privyWalletAddress string,
) (*models.User, error) {
	var user *models.User
	var err error

	// 1. Lookup by PrivyLinkedAccountID (primary)
	if linkedAccountID != "" {
		user, err = s.users.FindByPrivyLinkedAccount(ctx, linkedAccountID)
		if err != nil {
			return nil, fmt.Errorf("get user by linked account: %w", err)
		}
	}

	// 2. Fallback to GetByEmail for backward compat with old users
	// (email type: old users have email in Email; wallet type: old users have 0x... in Email)
	if user == nil && linkedAccountID != "" {
		user, err = s.users.GetByEmail(ctx, linkedAccountID)
		if err != nil {
			return nil, fmt.Errorf("get user by email: %w", err)
		}
	}

	// 3. Fallback: lookup by PrivyUserID (e.g. user linked multiple accounts)
	if user == nil && privyUserID != "" {
		user, err = s.users.GetByPrivyUserID(ctx, privyUserID)
		if err != nil {
			return nil, fmt.Errorf("get user by privy id: %w", err)
		}
	}

	// Email verification: email/google/apple login implies verification when address contains @
	emailVerified := (linkedAccountType == "email" || linkedAccountType == "google" || linkedAccountType == "apple") &&
		linkedAccountID != "" && containsAt(linkedAccountID)

	// If user does not exist, create new.
	if user == nil {
		user = s.buildNewUser(linkedAccountType, linkedAccountID, privyUserID, privyWalletAddress, emailVerified)
		if err := s.users.Create(ctx, user); err != nil {
			return nil, fmt.Errorf("create user: %w", err)
		}
	} else {
		// Update existing user: fill Privy fields, migrate wallet from Email if needed.
		if err := s.updateExistingUser(ctx, user, linkedAccountType, linkedAccountID, privyUserID, privyWalletAddress, emailVerified); err != nil {
			return nil, err
		}
	}

	return user, nil
}

func (s *AuthService) buildNewUser(linkedAccountType, linkedAccountID, privyUserID, privyWalletAddress string, emailVerified bool) *models.User {
	u := &models.User{
		PrivyUserID:            privyUserID,
		PrivyLinkedAccountType: linkedAccountType,
		PrivyLinkedAccountID:   linkedAccountID,
		PrivyWalletAddress:     privyWalletAddress,
		EmailVerified:          emailVerified,
		ContractsRemaining:     1000, // Default contract limit for new users
	}
	switch linkedAccountType {
	case "email", "google", "apple":
		u.Email = linkedAccountID
	case "wallet":
		// Email stays empty
	case "telegram":
		u.Email = linkedAccountID + "@telegram.user"
	default:
		u.Email = linkedAccountID
	}
	return u
}

func (s *AuthService) updateExistingUser(
	ctx context.Context,
	user *models.User,
	linkedAccountType, linkedAccountID, privyUserID, privyWalletAddress string,
	emailVerified bool,
) error {
	updated := false

	// Migrate: if Email contains wallet (0x...), move to PrivyLinkedAccountID and clear Email
	if user.Email != "" && strings.HasPrefix(user.Email, "0x") {
		user.PrivyLinkedAccountID = user.Email
		user.PrivyLinkedAccountType = "wallet"
		user.Email = ""
		updated = true
	}

	if linkedAccountID != "" && user.PrivyLinkedAccountID == "" {
		user.PrivyLinkedAccountID = linkedAccountID
		user.PrivyLinkedAccountType = linkedAccountType
		updated = true
	}
	if linkedAccountType != "" && user.PrivyLinkedAccountType == "" {
		user.PrivyLinkedAccountType = linkedAccountType
		updated = true
	}
	if privyUserID != "" && user.PrivyUserID == "" {
		user.PrivyUserID = privyUserID
		updated = true
	}
	if privyWalletAddress != "" && user.PrivyWalletAddress == "" {
		user.PrivyWalletAddress = privyWalletAddress
		updated = true
	}
	if emailVerified && !user.EmailVerified {
		user.EmailVerified = true
		updated = true
	}

	// Set Email for email/google/apple type if not yet set
	if (linkedAccountType == "email" || linkedAccountType == "google" || linkedAccountType == "apple") &&
		linkedAccountID != "" && user.Email == "" {
		user.Email = linkedAccountID
		updated = true
	}

	if updated {
		if err := s.users.Update(ctx, user); err != nil {
			return fmt.Errorf("update user: %w", err)
		}
	}
	return nil
}

func containsAt(s string) bool {
	return strings.Contains(s, "@")
}

// GetConfig returns service config (for webhook handlers).
func (s *AuthService) GetConfig() *config.Config {
	return s.cfg
}

// GetUserByPrivyUserID returns user by privy_user_id.
func (s *AuthService) GetUserByPrivyUserID(ctx context.Context, privyUserID string) (*models.User, error) {
	return s.users.GetByPrivyUserID(ctx, privyUserID)
}

// UpdateUser persists user changes.
func (s *AuthService) UpdateUser(ctx context.Context, user *models.User) error {
	return s.users.Update(ctx, user)
}

// GenerateTokenPairByUserID is a convenience wrapper for JWTService.
func (s *AuthService) GenerateTokenPairByUserID(ctx context.Context, userID string) (TokenPair, error) {
	return s.jwt.GenerateTokenPair(userID)
}

// RefreshTokens validates refresh token and returns new token pair.
func (s *AuthService) RefreshTokens(ctx context.Context, refreshToken string) (*TokenPair, error) {
	claims, err := s.jwt.ValidateRefreshToken(refreshToken)
	if err != nil {
		s.log.Warnf("invalid refresh token: %v", err)
		return nil, errors.New("invalid refresh token")
	}

	var userIDStr string
	switch v := claims["user_id"].(type) {
	case string:
		userIDStr = v
	case float64:
		userIDStr = fmt.Sprintf("%.0f", v)
	default:
		return nil, errors.New("invalid token claims")
	}

	// Try to find user by email first (new tokens use email as user_id)
	var user *models.User
	if strings.Contains(userIDStr, "@") || strings.HasPrefix(userIDStr, "0x") {
		// Email or wallet address
		user, err = s.users.GetByEmail(ctx, userIDStr)
		if err != nil {
			return nil, fmt.Errorf("get user by email: %w", err)
		}
	}

	// Fall back to numeric ID lookup for backward compatibility with old tokens
	if user == nil {
		user, err = s.users.GetByID(ctx, userIDStr)
		if err != nil {
			return nil, fmt.Errorf("get user: %w", err)
		}
	}

	if user == nil {
		return nil, errors.New("user not found")
	}

	// Generate new token with email as user_id
	userIdentifier := user.Email
	if userIdentifier == "" {
		userIdentifier = user.PrivyLinkedAccountID
	}

	tokenPair, err := s.GenerateTokenPairByUserID(ctx, userIdentifier)
	if err != nil {
		return nil, err
	}

	return &tokenPair, nil
}
