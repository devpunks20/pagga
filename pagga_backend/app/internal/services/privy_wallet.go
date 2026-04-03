package services

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// PrivyWalletService handles creating embedded wallets via the Privy REST API.
type PrivyWalletService struct {
	cfg    *config.Config
	users  storage.UserRepository
	db     *gorm.DB
	log    *logging.Logger
	client *http.Client
}

func NewPrivyWalletService(cfg *config.Config, users storage.UserRepository, db *gorm.DB, log *logging.Logger) *PrivyWalletService {
	return &PrivyWalletService{
		cfg:   cfg,
		users: users,
		db:    db,
		log:   log,
		client: &http.Client{
			Timeout: 30 * time.Second,
		},
	}
}

type privyCreateWalletRequest struct {
	ChainType string                    `json:"chain_type"`
	Owner     *privyCreateWalletOwner   `json:"owner,omitempty"`
}

type privyCreateWalletOwner struct {
	UserID string `json:"user_id"`
}

type privyCreateWalletResponse struct {
	ID        string `json:"id"`
	Address   string `json:"address"`
	ChainType string `json:"chain_type"`
}

// ProvisionResult contains the result of a wallet provisioning attempt for a single user.
type ProvisionResult struct {
	UserID         uint   `json:"user_id"`
	Email          string `json:"email,omitempty"`
	PrivyUserID    string `json:"privy_user_id"`
	WalletAddress  string `json:"wallet_address,omitempty"`
	Success        bool   `json:"success"`
	Error          string `json:"error,omitempty"`
}

// CreateWalletForUser creates an embedded Ethereum wallet for a user via Privy API.
func (s *PrivyWalletService) CreateWalletForUser(ctx context.Context, privyUserID string) (address string, walletID string, err error) {
	apiURL := s.cfg.AppConfig.Privy.APIURL
	if apiURL == "" {
		apiURL = "https://api.privy.io/v1"
	}

	reqBody := privyCreateWalletRequest{
		ChainType: "ethereum",
		Owner: &privyCreateWalletOwner{
			UserID: privyUserID,
		},
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", "", fmt.Errorf("marshal request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, apiURL+"/wallets", bytes.NewReader(bodyBytes))
	if err != nil {
		return "", "", fmt.Errorf("create request: %w", err)
	}

	req.SetBasicAuth(s.cfg.AppConfig.Privy.AppID, s.cfg.AppConfig.Privy.AppSecret)
	req.Header.Set("privy-app-id", s.cfg.AppConfig.Privy.AppID)
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.client.Do(req)
	if err != nil {
		return "", "", fmt.Errorf("privy API call: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", "", fmt.Errorf("read response: %w", err)
	}

	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusCreated {
		return "", "", fmt.Errorf("privy API returned %d: %s", resp.StatusCode, string(respBody))
	}

	var walletResp privyCreateWalletResponse
	if err := json.Unmarshal(respBody, &walletResp); err != nil {
		return "", "", fmt.Errorf("unmarshal response: %w", err)
	}

	if walletResp.Address == "" {
		return "", "", fmt.Errorf("privy returned empty wallet address")
	}

	return walletResp.Address, walletResp.ID, nil
}

// privyUserResponse is the shape returned by auth.privy.io GET /api/v1/users/{id}.
type privyUserResponse struct {
	ID             string               `json:"id"`
	LinkedAccounts []privyLinkedAccount `json:"linked_accounts"`
}

type privyLinkedAccount struct {
	Type      string `json:"type"`
	Address   string `json:"address"`
	ChainType string `json:"chain_type"`
}

// fetchSolanaWalletFromPrivy retrieves an existing Solana embedded wallet for a Privy user.
// Returns empty string (no error) if the user has no Solana wallet yet.
func (s *PrivyWalletService) fetchSolanaWalletFromPrivy(ctx context.Context, privyUserID string) (string, error) {
	url := fmt.Sprintf("https://auth.privy.io/api/v1/users/%s", privyUserID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return "", fmt.Errorf("create request: %w", err)
	}
	req.SetBasicAuth(s.cfg.AppConfig.Privy.AppID, s.cfg.AppConfig.Privy.AppSecret)
	req.Header.Set("privy-app-id", s.cfg.AppConfig.Privy.AppID)

	resp, err := s.client.Do(req)
	if err != nil {
		return "", fmt.Errorf("privy API call: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("privy returned %d: %s", resp.StatusCode, string(body))
	}

	var user privyUserResponse
	if err := json.NewDecoder(resp.Body).Decode(&user); err != nil {
		return "", fmt.Errorf("decode response: %w", err)
	}

	for _, acct := range user.LinkedAccounts {
		if acct.Type == "wallet" && acct.ChainType == "solana" && acct.Address != "" {
			return acct.Address, nil
		}
	}
	return "", nil // no Solana wallet yet
}

// EnsureSolanaWallet fetches the existing Solana embedded wallet for a Privy user,
// or creates one if the user doesn't have one yet. Always returns the wallet address.
func (s *PrivyWalletService) EnsureSolanaWallet(ctx context.Context, privyUserID string) (string, error) {
	// First: try to fetch existing wallet (avoids creating a duplicate)
	addr, err := s.fetchSolanaWalletFromPrivy(ctx, privyUserID)
	if err != nil {
		return "", err
	}
	if addr != "" {
		return addr, nil
	}

	// No wallet yet — provision one via auth.privy.io
	url := fmt.Sprintf("https://auth.privy.io/api/v1/users/%s/wallets", privyUserID)
	bodyBytes, _ := json.Marshal(map[string]bool{"create_solana_wallet": true})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(bodyBytes))
	if err != nil {
		return "", fmt.Errorf("create request: %w", err)
	}
	req.SetBasicAuth(s.cfg.AppConfig.Privy.AppID, s.cfg.AppConfig.Privy.AppSecret)
	req.Header.Set("privy-app-id", s.cfg.AppConfig.Privy.AppID)
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.client.Do(req)
	if err != nil {
		return "", fmt.Errorf("privy API call: %w", err)
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusCreated {
		return "", fmt.Errorf("privy returned %d: %s", resp.StatusCode, string(respBody))
	}

	var user privyUserResponse
	if err := json.Unmarshal(respBody, &user); err != nil {
		return "", fmt.Errorf("decode response: %w", err)
	}
	for _, acct := range user.LinkedAccounts {
		if acct.Type == "wallet" && acct.ChainType == "solana" && acct.Address != "" {
			return acct.Address, nil
		}
	}
	return "", fmt.Errorf("wallet created but Solana address not found in Privy response")
}

// SyncPartnerWallets syncs Solana wallet addresses for all partners whose
// wallet_addresses.solana is missing or may be stale.
//
// Priority order for wallet address selection:
//  1. Company treasury wallet (from company_wallets table, is_primary=true)
//  2. Privy embedded Solana wallet (fetched from Privy API)
//
// This ensures the wallet shown on the partner detail page matches the wallet
// shown in the treasury dashboard.
//
// Returns the number of partners successfully synced.
func (s *PrivyWalletService) SyncPartnerWallets(ctx context.Context) (int, error) {
	type partnerRow struct {
		ID                  string
		PrimaryContactEmail string
	}

	var partners []partnerRow
	err := s.db.WithContext(ctx).
		Table("partners").
		Select("id, primary_contact_email").
		Where("primary_contact_email != '' AND (wallet_addresses IS NULL OR wallet_addresses->>'solana' IS NULL OR wallet_addresses->>'solana' = '')").
		Find(&partners).Error
	if err != nil {
		return 0, fmt.Errorf("query partners without wallets: %w", err)
	}

	s.log.Infof("🔍 Found %d partners without Solana wallet to sync", len(partners))

	synced := 0
	for _, p := range partners {
		if p.PrimaryContactEmail == "" {
			continue
		}

		// 1. First: check if a company treasury wallet exists for this user's email
		var companyWallet string
		s.db.WithContext(ctx).Raw(`
			SELECT cw.wallet_address
			FROM company_wallets cw
			JOIN companies c ON c.id = cw.company_id
			WHERE c.user_id = ?
			  AND cw.chain_type = 'solana'
			  AND cw.is_primary = true
			  AND cw.wallet_address != ''
			  AND cw.wallet_address != '11111111111111111111111111111111'
			ORDER BY cw.created_at DESC
			LIMIT 1`, p.PrimaryContactEmail).Scan(&companyWallet)

		walletAddr := companyWallet

		// 2. Fall back to Privy embedded wallet if no company wallet found
		if walletAddr == "" {
			var privyUserID string
			s.db.WithContext(ctx).
				Table("users").
				Select("privy_user_id").
				Where("email = ? AND privy_user_id != ''", p.PrimaryContactEmail).
				Scan(&privyUserID)

			if privyUserID == "" {
				s.log.Debugf("No Privy user or company wallet for partner email %s, skipping", p.PrimaryContactEmail)
				continue
			}

			var err error
			walletAddr, err = s.EnsureSolanaWallet(ctx, privyUserID)
			if err != nil {
				s.log.Errorf("Failed to ensure Solana wallet for %s: %v", p.PrimaryContactEmail, err)
				continue
			}

			if walletAddr != "" {
				// Also update the users table with the Privy wallet address
				s.db.WithContext(ctx).Exec(
					`UPDATE users SET privy_wallet_address = ? WHERE email = ?`,
					walletAddr, p.PrimaryContactEmail,
				)
			}
		}

		if walletAddr == "" {
			continue
		}

		// Persist to partners table (JSONB merge)
		walletValue := fmt.Sprintf(`"%s"`, walletAddr)
		s.db.WithContext(ctx).Exec(
			`UPDATE partners SET wallet_addresses = jsonb_set(COALESCE(wallet_addresses, '{}'), '{solana}', ?::jsonb, true), updated_at = NOW() WHERE id = ?`,
			walletValue, p.ID,
		)

		source := "Privy"
		if companyWallet != "" {
			source = "treasury"
		}
		s.log.Infof("✅ Synced Solana wallet %s (%s) for partner %s (%s)", walletAddr, source, p.ID, p.PrimaryContactEmail)
		synced++
	}

	return synced, nil
}

// ProvisionMissingWallets creates embedded wallets for all users who have a Privy ID but no wallet address.
func (s *PrivyWalletService) ProvisionMissingWallets(ctx context.Context) ([]ProvisionResult, error) {
	// Query users missing wallets directly via GORM
	type userRow struct {
		ID          uint
		Email       string
		PrivyUserID string
	}

	var users []userRow
	err := s.db.WithContext(ctx).
		Table("users").
		Select("id, email, privy_user_id").
		Where("privy_user_id != '' AND (privy_wallet_address = '' OR privy_wallet_address IS NULL)").
		Find(&users).Error
	if err != nil {
		return nil, fmt.Errorf("query users without wallets: %w", err)
	}

	s.log.Infof("Found %d users without wallets to provision", len(users))

	results := make([]ProvisionResult, 0, len(users))

	for _, u := range users {
		result := ProvisionResult{
			UserID:      u.ID,
			Email:       u.Email,
			PrivyUserID: u.PrivyUserID,
		}

		address, _, err := s.CreateWalletForUser(ctx, u.PrivyUserID)
		if err != nil {
			s.log.Errorf("Failed to create wallet for user %d (privy:%s): %v", u.ID, u.PrivyUserID, err)
			result.Error = err.Error()
			results = append(results, result)
			continue
		}

		// Update user record with new wallet address
		if err := s.db.WithContext(ctx).
			Table("users").
			Where("id = ?", u.ID).
			Update("privy_wallet_address", address).Error; err != nil {
			s.log.Errorf("Failed to update wallet address for user %d: %v", u.ID, err)
			result.Error = fmt.Sprintf("wallet created (%s) but DB update failed: %v", address, err)
			results = append(results, result)
			continue
		}

		result.WalletAddress = address
		result.Success = true
		results = append(results, result)

		s.log.Infof("Provisioned wallet %s for user %d (%s)", address, u.ID, u.Email)
	}

	return results, nil
}
