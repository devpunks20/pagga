package services

import (
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/pkg/logging"

	"github.com/gagliardetto/solana-go"
	"github.com/gagliardetto/solana-go/programs/system"
	"github.com/gagliardetto/solana-go/rpc"
	"gorm.io/gorm"
)

// fetchLiveSOLPrice gets the current SOL/USD price from Jupiter Price API.
func fetchLiveSOLPrice() float64 {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, "GET",
		"https://api.jup.ag/price/v2?ids=So11111111111111111111111111111111111111112", nil)
	if err != nil {
		return 150.0
	}

	resp, err := http.DefaultClient.Do(req)
	if err != nil || resp.StatusCode != 200 {
		return 150.0
	}
	defer resp.Body.Close()

	var result struct {
		Data map[string]struct {
			Price json.Number `json:"price"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return 150.0
	}

	if entry, ok := result.Data["So11111111111111111111111111111111111111112"]; ok {
		if p, err := entry.Price.Float64(); err == nil && p > 0 {
			return p
		}
	}
	return 150.0
}

// SolanaService handles Solana blockchain interactions
type SolanaService struct {
	db        *gorm.DB
	cfg       *config.Config
	log       *logging.Logger
	rpcClient *rpc.Client
	network   string
}

// WalletBalance represents a Solana wallet balance
type WalletBalance struct {
	Address       string  `json:"address"`
	SOLBalance    float64 `json:"sol_balance"`
	USDCBalance   float64 `json:"usdc_balance"`
	TotalUSD      float64 `json:"total_usd"`
	Network       string  `json:"network"`
	TokenAccounts []TokenAccount `json:"token_accounts,omitempty"`
}

// TokenAccount represents an SPL token account
type TokenAccount struct {
	Mint          string  `json:"mint"`
	TokenSymbol   string  `json:"token_symbol"`
	Balance       float64 `json:"balance"`
	Decimals      uint8   `json:"decimals"`
	USDValue      float64 `json:"usd_value"`
}

// TransactionHistory represents a transaction
type TransactionHistory struct {
	Signature   string  `json:"signature"`
	Timestamp   int64   `json:"timestamp"`
	Type        string  `json:"type"`
	Amount      float64 `json:"amount"`
	Currency    string  `json:"currency"`
	From        string  `json:"from"`
	To          string  `json:"to"`
	Status      string  `json:"status"`
	Fee         float64 `json:"fee"`
}

// Well-known Solana token mint addresses
const (
	// Mainnet
	USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
	USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"

	// Devnet (Circle's devnet USDC)
	USDC_MINT_DEVNET = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"
)

// NewSolanaService creates a new Solana service
func NewSolanaService(db *gorm.DB, cfg *config.Config, log *logging.Logger, network string) *SolanaService {
	// Determine RPC endpoint based on network
	var rpcEndpoint string
	switch network {
	case "mainnet":
		rpcEndpoint = rpc.MainNetBeta_RPC
	case "devnet":
		rpcEndpoint = rpc.DevNet_RPC
	case "testnet":
		rpcEndpoint = rpc.TestNet_RPC
	default:
		rpcEndpoint = rpc.MainNetBeta_RPC
	}

	// Create RPC client
	rpcClient := rpc.New(rpcEndpoint)

	return &SolanaService{
		db:        db,
		cfg:       cfg,
		log:       log,
		rpcClient: rpcClient,
		network:   network,
	}
}

// GetWalletBalance fetches the balance for a Solana wallet address
func (s *SolanaService) GetWalletBalance(ctx context.Context, address string) (*WalletBalance, error) {
	s.log.Info("Fetching Solana wallet balance", map[string]interface{}{
		"address": address,
		"network": s.network,
	})

	// Parse the wallet address
	pubKey, err := solana.PublicKeyFromBase58(address)
	if err != nil {
		s.log.Error("Invalid Solana address", map[string]interface{}{
			"address": address,
			"error":   err.Error(),
		})
		return nil, fmt.Errorf("invalid Solana address: %w", err)
	}

	// Get SOL balance
	balance, err := s.rpcClient.GetBalance(ctx, pubKey, rpc.CommitmentFinalized)
	if err != nil {
		s.log.Error("Failed to fetch SOL balance", map[string]interface{}{
			"address": address,
			"error":   err.Error(),
		})
		return nil, fmt.Errorf("failed to fetch balance: %w", err)
	}

	// Convert lamports to SOL (1 SOL = 1e9 lamports)
	solBalance := float64(balance.Value) / 1e9

	// Get token accounts (SPL tokens like USDC, USDT)
	tokenAccounts, err := s.getTokenAccounts(ctx, pubKey)
	if err != nil {
		s.log.Warn("Failed to fetch token accounts", map[string]interface{}{
			"address": address,
			"error":   err.Error(),
		})
		// Continue without token accounts
		tokenAccounts = []TokenAccount{}
	}

	// Calculate USDC balance from token accounts
	var usdcBalance float64
	for _, token := range tokenAccounts {
		if token.TokenSymbol == "USDC" {
			usdcBalance = token.Balance
		}
	}

	// Fetch real SOL price from Jupiter API (falls back to $150 on failure)
	solPriceUSD := fetchLiveSOLPrice()
	totalUSD := (solBalance * solPriceUSD) + usdcBalance

	walletBalance := &WalletBalance{
		Address:       address,
		SOLBalance:    solBalance,
		USDCBalance:   usdcBalance,
		TotalUSD:      totalUSD,
		Network:       s.network,
		TokenAccounts: tokenAccounts,
	}

	s.log.Info("Wallet balance fetched successfully", map[string]interface{}{
		"address":      address,
		"sol_balance":  solBalance,
		"usdc_balance": usdcBalance,
		"total_usd":    totalUSD,
	})

	return walletBalance, nil
}

// getTokenAccounts fetches real SPL token balances for a wallet.
// It queries each known token mint separately and calls GetTokenAccountBalance
// for each found account, so we get real on-chain amounts.
func (s *SolanaService) getTokenAccounts(ctx context.Context, pubKey solana.PublicKey) ([]TokenAccount, error) {
	// Choose the right USDC mint for the network
	usdcMint := USDC_MINT
	if s.network == "devnet" {
		usdcMint = USDC_MINT_DEVNET
	}

	type mintConfig struct {
		address string
		symbol  string
		decimals uint8
	}
	mints := []mintConfig{
		{usdcMint, "USDC", 6},
	}

	var accounts []TokenAccount
	for _, mint := range mints {
		mintPubKey, err := solana.PublicKeyFromBase58(mint.address)
		if err != nil {
			continue
		}

		// Find all token accounts for this mint owned by the wallet
		result, err := s.rpcClient.GetTokenAccountsByOwner(
			ctx,
			pubKey,
			&rpc.GetTokenAccountsConfig{Mint: &mintPubKey},
			&rpc.GetTokenAccountsOpts{Encoding: solana.EncodingBase64},
		)
		if err != nil || result == nil || len(result.Value) == 0 {
			continue
		}

		// Get the balance for the first (canonical) token account
		tokenAccountPubKey := result.Value[0].Pubkey
		balResp, err := s.rpcClient.GetTokenAccountBalance(ctx, tokenAccountPubKey, rpc.CommitmentFinalized)
		if err != nil || balResp == nil || balResp.Value == nil {
			continue
		}

		var uiAmount float64
		if balResp.Value.UiAmount != nil {
			uiAmount = *balResp.Value.UiAmount
		}

		accounts = append(accounts, TokenAccount{
			Mint:        mint.address,
			TokenSymbol: mint.symbol,
			Balance:     uiAmount,
			Decimals:    mint.decimals,
			USDValue:    uiAmount, // stablecoins are 1:1
		})
	}

	return accounts, nil
}

// AirdropSOL requests a devnet/testnet SOL airdrop to the given address.
// Only works on devnet/testnet — returns an error on mainnet.
func (s *SolanaService) AirdropSOL(ctx context.Context, address string, solAmount float64) (string, error) {
	if s.network == "mainnet" {
		return "", fmt.Errorf("airdrop not available on mainnet")
	}
	pubKey, err := solana.PublicKeyFromBase58(address)
	if err != nil {
		return "", fmt.Errorf("invalid address: %w", err)
	}
	lamports := uint64(solAmount * 1e9)
	sig, err := s.rpcClient.RequestAirdrop(ctx, pubKey, lamports, rpc.CommitmentFinalized)
	if err != nil {
		return "", fmt.Errorf("airdrop failed: %w", err)
	}
	s.log.Info("Devnet airdrop requested", map[string]interface{}{
		"address":  address,
		"sol":      solAmount,
		"sig":      sig.String(),
	})
	return sig.String(), nil
}

// GetLiveBalance fetches the current on-chain SOL and USDC balance.
// Returns (solBalance, usdcBalance, error).
func (s *SolanaService) GetLiveBalance(ctx context.Context, address string) (float64, float64, error) {
	balance, err := s.GetWalletBalance(ctx, address)
	if err != nil {
		return 0, 0, err
	}
	return balance.SOLBalance, balance.USDCBalance, nil
}

// GetTransactionHistory fetches transaction history for a wallet
func (s *SolanaService) GetTransactionHistory(ctx context.Context, address string, limit int) ([]TransactionHistory, error) {
	s.log.Info("Fetching transaction history", map[string]interface{}{
		"address": address,
		"limit":   limit,
	})

	// Parse the wallet address
	pubKey, err := solana.PublicKeyFromBase58(address)
	if err != nil {
		return nil, fmt.Errorf("invalid Solana address: %w", err)
	}

	// Get signatures for address
	signatures, err := s.rpcClient.GetSignaturesForAddress(ctx, pubKey)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch signatures: %w", err)
	}

	var transactions []TransactionHistory
	for i, sig := range signatures {
		if i >= limit {
			break
		}

		// Parse signature data
		transaction := TransactionHistory{
			Signature: sig.Signature.String(),
			Timestamp: sig.BlockTime.Time().Unix(),
			Type:      "transfer",
			Amount:    0, // Would be parsed from transaction
			Currency:  "SOL",
			From:      address,
			To:        "",
			Status:    "confirmed",
			Fee:       0,
		}

		transactions = append(transactions, transaction)
	}

	s.log.Info("Transaction history fetched", map[string]interface{}{
		"address": address,
		"count":   len(transactions),
	})

	return transactions, nil
}

// GetCompanyPrivateKey derives a deterministic devnet keypair from a company external ID.
// Uses crypto/ed25519.NewKeyFromSeed so the public key bytes are properly derived
// and stored in key[32:64] — required by gagliardetto's PrivateKey.PublicKey().
func GetCompanyPrivateKey(companyExternalID string) solana.PrivateKey {
	seed := sha256.Sum256([]byte("pagga-devnet-" + companyExternalID))
	edPrivKey := ed25519.NewKeyFromSeed(seed[:])
	return solana.PrivateKey(edPrivKey)
}

// GetRecipientAddress derives a deterministic devnet address for a named recipient.
// Used when the recipient is not yet on-chain — generates a stable demo address.
func GetRecipientAddress(recipientName string) string {
	seed := sha256.Sum256([]byte("pagga-recipient-" + recipientName))
	edPrivKey := ed25519.NewKeyFromSeed(seed[:])
	privKey := solana.PrivateKey(edPrivKey)
	return privKey.PublicKey().String()
}

// SendOnChainSOL sends a real SOL transfer on Solana devnet.
// Returns the transaction signature or an error.
func (s *SolanaService) SendOnChainSOL(ctx context.Context, fromPrivKey solana.PrivateKey, toAddress string, solAmount float64) (string, error) {
	if s.network == "mainnet" {
		return "", fmt.Errorf("on-chain transfers disabled on mainnet for safety")
	}

	toPubKey, err := solana.PublicKeyFromBase58(toAddress)
	if err != nil {
		return "", fmt.Errorf("invalid recipient address: %w", err)
	}

	fromPubKey := fromPrivKey.PublicKey()
	lamports := uint64(solAmount * 1e9)

	// Get latest blockhash
	recent, err := s.rpcClient.GetLatestBlockhash(ctx, rpc.CommitmentFinalized)
	if err != nil {
		return "", fmt.Errorf("failed to get blockhash: %w", err)
	}

	// Build transaction
	tx, err := solana.NewTransaction(
		[]solana.Instruction{
			system.NewTransferInstruction(lamports, fromPubKey, toPubKey).Build(),
		},
		recent.Value.Blockhash,
		solana.TransactionPayer(fromPubKey),
	)
	if err != nil {
		return "", fmt.Errorf("failed to build transaction: %w", err)
	}

	// Sign
	_, err = tx.Sign(func(key solana.PublicKey) *solana.PrivateKey {
		if key.Equals(fromPubKey) {
			return &fromPrivKey
		}
		return nil
	})
	if err != nil {
		return "", fmt.Errorf("failed to sign transaction: %w", err)
	}

	// Send
	sig, err := s.rpcClient.SendTransactionWithOpts(ctx, tx, rpc.TransactionOpts{
		SkipPreflight:       false,
		PreflightCommitment: rpc.CommitmentProcessed,
	})
	if err != nil {
		return "", fmt.Errorf("failed to broadcast transaction: %w", err)
	}

	s.log.Info("On-chain SOL transfer sent", map[string]interface{}{
		"from":      fromPubKey.String(),
		"to":        toAddress,
		"sol":       solAmount,
		"signature": sig.String(),
	})
	return sig.String(), nil
}

// ValidateAddress validates a Solana address
func (s *SolanaService) ValidateAddress(address string) bool {
	_, err := solana.PublicKeyFromBase58(address)
	return err == nil
}

// GetNetwork returns the current network
func (s *SolanaService) GetNetwork() string {
	return s.network
}

// GenerateMockWalletData generates mock wallet data for testing
// This is temporary until real wallet connections are implemented
func (s *SolanaService) GenerateMockWalletData(ctx context.Context) *WalletBalance {
	return &WalletBalance{
		Address:     "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
		SOLBalance:  125.5,
		USDCBalance: 89500,
		TotalUSD:    214500,
		Network:     s.network,
		TokenAccounts: []TokenAccount{
			{
				Mint:        USDC_MINT,
				TokenSymbol: "USDC",
				Balance:     89500,
				Decimals:    6,
				USDValue:    89500,
			},
		},
	}
}
