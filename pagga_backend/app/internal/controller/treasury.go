package controller

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/services"

	"github.com/gagliardetto/solana-go"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// TreasuryController handles treasury and x402 payment endpoints
type TreasuryController struct {
	db     *gorm.DB
	solana *services.SolanaService
}

// NewTreasuryController creates a new treasury controller
func NewTreasuryController(db *gorm.DB, solana *services.SolanaService) *TreasuryController {
	return &TreasuryController{db: db, solana: solana}
}

// HandleX402PaymentRequest handles the x402 payment flow (PUBLIC endpoint)
// GET /api/v1/x402/pay/:resource_type/:resource_id
func (tc *TreasuryController) HandleX402PaymentRequest(c *gin.Context) {
	resourceType := c.Param("resource_type")
	resourceID := c.Param("resource_id")

	// Validate resource_type is one of the allowed types
	allowedTypes := map[string]bool{"invoice": true, "service": true}
	if !allowedTypes[resourceType] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid resource type"})
		return
	}

	// Convert resource_id to uint (validate it's a number)
	rid, err := strconv.ParseUint(resourceID, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid resource ID format"})
		return
	}

	// Look up the x402 endpoint
	var endpoint models.X402Endpoint
	err = tc.db.Where("resource_type = ? AND resource_id = ?",
		resourceType, uint(rid)).First(&endpoint).Error

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Payment endpoint not found"})
		return
	}

	// Check if endpoint has expired
	if endpoint.ExpiresAt != nil && time.Now().After(*endpoint.ExpiresAt) {
		c.JSON(http.StatusGone, gin.H{"error": "Payment endpoint expired"})
		return
	}

	// Already paid?
	if endpoint.Status == "paid" {
		c.JSON(http.StatusOK, gin.H{
			"status":  "already_paid",
			"tx_hash": endpoint.TxHash,
		})
		return
	}

	// Check for x402 payment header
	paymentHeader := c.GetHeader("X-Payment")
	if paymentHeader == "" {
		// No payment → return 402 with requirements
		c.JSON(http.StatusPaymentRequired, gin.H{
			"x402_version": 2,
			"payment_requirements": gin.H{
				"scheme":    "exact",
				"network":   endpoint.Network,
				"amount":    fmt.Sprintf("%.6f", endpoint.Amount),
				"asset":     endpoint.TokenSymbol,
				"recipient": endpoint.RecipientAddress,
				"resource":  endpoint.EndpointPath,
			},
			"facilitator": "https://x402.coinbase.com",
		})
		return
	}

	// Payment header present → simulate settlement (testnet)
	// In production, this will verify via x402 facilitator

	// Idempotency: Use payment header hash as idempotency key to prevent replay attacks
	paymentHash := sha256.Sum256([]byte(paymentHeader))
	idempotencyKey := hex.EncodeToString(paymentHash[:])

	// Check if this exact payment was already processed
	var existingTx models.TreasuryTransaction
	if tc.db.Where("x402_payment_id = ?", idempotencyKey).First(&existingTx).Error == nil {
		// Already processed — return the existing result
		c.JSON(http.StatusOK, gin.H{
			"status":       "already_settled",
			"tx_hash":      existingTx.TxHash,
			"x402_version": 2,
		})
		return
	}

	// Generate transaction hash
	hash := sha256.Sum256([]byte(paymentHeader + time.Now().String()))
	txHash := "0x" + hex.EncodeToString(hash[:32])

	now := time.Now()
	endpoint.Status = "paid"
	endpoint.PaidAt = &now
	endpoint.TxHash = txHash
	tc.db.Save(&endpoint)

	// Get wallet
	var wallet models.CompanyWallet
	tc.db.Where("company_id = ? AND is_primary = ?", endpoint.CompanyID, true).First(&wallet)

	// Record the inflow transaction
	tc.db.Create(&models.TreasuryTransaction{
		CompanyID:        endpoint.CompanyID,
		WalletID:         &wallet.ID,
		Type:             "inflow",
		Category:         "invoice_payment",
		Amount:           endpoint.Amount,
		TokenSymbol:      endpoint.TokenSymbol,
		AmountUSD:        endpoint.Amount, // 1:1 for USDC
		Description:      fmt.Sprintf("x402 payment for %s %d", endpoint.ResourceType, endpoint.ResourceID),
		TxHash:           txHash,
		Network:          endpoint.Network,
		X402PaymentID:    idempotencyKey, // Use idempotency key for replay protection
		Status:           "settled",
		InitiatedBy:      "x402_webhook",
		SettledAt:        &now,
	})

	// Update balance
	tc.db.Model(&models.TreasuryBalance{}).
		Where("wallet_id = ? AND token_symbol = ?", wallet.ID, endpoint.TokenSymbol).
		Update("balance", gorm.Expr("balance + ?", endpoint.Amount))

	c.JSON(http.StatusOK, gin.H{
		"status":       "settled",
		"tx_hash":      txHash,
		"x402_version": 2,
	})
}

// GetTreasuryOverview returns complete treasury snapshot (AUTHENTICATED)
// GET /api/v1/treasury/overview
func (tc *TreasuryController) GetTreasuryOverview(c *gin.Context) {
	// Get user_id from auth context
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	// Get company for this user (tries company_id from context first, then user_id)
	company, err := tc.findCompanyForUser(c, userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "company not found"})
		return
	}

	// Get wallets
	var wallets []models.CompanyWallet
	tc.db.Where("company_id = ?", company.ID).Find(&wallets)

	// Get balances and transactions for each wallet.
	// For Solana devnet wallets, sync live on-chain balance first.
	var totalBalanceUSD float64
	walletData := []map[string]interface{}{}

	for i := range wallets {
		wallet := &wallets[i]
		// Auto-fix stale wallet addresses (system program placeholder, empty, or Ethereum-format).
		const sysProgAddr = "11111111111111111111111111111111"
		if wallet.ChainType == "solana" &&
			(wallet.WalletAddress == "" || wallet.WalletAddress == sysProgAddr || strings.HasPrefix(wallet.WalletAddress, "0x")) {
			seed := sha256.Sum256([]byte("pagga-devnet-" + company.ExternalID))
			edPrivKey := ed25519.NewKeyFromSeed(seed[:])
			privKey := solana.PrivateKey(edPrivKey)
			correctPubKey := privKey.PublicKey().String()
			tc.db.Model(wallet).Update("wallet_address", correctPubKey)
			wallet.WalletAddress = correctPubKey
		}

		// Sync live SOL balance from the chain for devnet wallets.
		// We only sync SOL (real on-chain) and leave USDC as-is in the DB since
		// devnet USDC is seeded/tracked in the database rather than airdropped on-chain.
		if tc.solana != nil && wallet.ChainType == "solana" &&
			wallet.WalletAddress != "" && wallet.WalletAddress != sysProgAddr {
			solBal, _, err := tc.solana.GetLiveBalance(context.Background(), wallet.WalletAddress)
			if err == nil && solBal > 0 {
				// Only update SOL — preserve DB-tracked USDC balance
				tc.upsertTreasuryBalance(wallet.ID, company.ID, "SOL", solBal, solBal*150)
			}
		}

		var balances []models.TreasuryBalance
		tc.db.Where("wallet_id = ?", wallet.ID).Find(&balances)

		balanceData := []map[string]interface{}{}
		for _, bal := range balances {
			totalBalanceUSD += bal.BalanceUSD
			balanceData = append(balanceData, map[string]interface{}{
				"token":   bal.TokenSymbol,
				"balance": bal.Balance,
				"usd":     bal.BalanceUSD,
			})
		}

		walletData = append(walletData, map[string]interface{}{
			"id":         wallet.ID,
			"address":    wallet.WalletAddress,
			"network":    wallet.Network,
			"chain_type": wallet.ChainType,
			"label":      wallet.Label,
			"balances":   balanceData,
		})
	}

	// Get recent transactions
	var transactions []models.TreasuryTransaction
	tc.db.Where("company_id = ?", company.ID).
		Order("created_at DESC").
		Limit(20).
		Find(&transactions)

	txData := []map[string]interface{}{}
	for _, tx := range transactions {
		txData = append(txData, map[string]interface{}{
			"id":          tx.ExternalID,
			"type":        tx.Type,
			"amount":      tx.Amount,
			"token":       tx.TokenSymbol,
			"category":    tx.Category,
			"description": tx.Description,
			"status":      tx.Status,
			"created_at":  tx.CreatedAt,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"wallets":               walletData,
		"total_balance_usd":     totalBalanceUSD,
		"recent_transactions":   txData,
		"x402_enabled":          true,
		"x402_network":          "Solana Devnet",
		"x402_supported_tokens": []string{"USDC"},
	})
}

// GetTreasuryTransactions returns paginated transaction list (AUTHENTICATED)
// GET /api/v1/treasury/transactions?page=1&limit=20&category=invoice_payment
func (tc *TreasuryController) GetTreasuryTransactions(c *gin.Context) {
	// Get user_id from auth context
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	// Get company for this user (tries company_id from context first, then user_id)
	company, err := tc.findCompanyForUser(c, userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "company not found"})
		return
	}

	// Parse query params
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	category := c.Query("category")

	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	// Build query
	query := tc.db.Model(&models.TreasuryTransaction{}).Where("company_id = ?", company.ID)
	if category != "" {
		query = query.Where("category = ?", category)
	}

	// Get total count
	var total int64
	query.Count(&total)

	// Get transactions
	var transactions []models.TreasuryTransaction
	query.Order("created_at DESC").Limit(limit).Offset(offset).Find(&transactions)

	txData := []map[string]interface{}{}
	for _, tx := range transactions {
		txData = append(txData, map[string]interface{}{
			"id":               tx.ExternalID,
			"type":             tx.Type,
			"amount":           tx.Amount,
			"token":            tx.TokenSymbol,
			"category":         tx.Category,
			"counterparty":     tx.CounterpartyName,
			"description":      tx.Description,
			"status":           tx.Status,
			"tx_hash":          tx.TxHash,
			"created_at":       tx.CreatedAt,
			"settled_at":       tx.SettledAt,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"transactions": txData,
		"total":        total,
		"page":         page,
		"limit":        limit,
		"pages":        (total + int64(limit) - 1) / int64(limit),
	})
}

// upsertTreasuryBalance creates or updates a balance row for a wallet+token pair.
func (tc *TreasuryController) upsertTreasuryBalance(walletID, companyID uint, symbol string, balance, balanceUSD float64) {
	var bal models.TreasuryBalance
	err := tc.db.Where("wallet_id = ? AND token_symbol = ?", walletID, symbol).First(&bal).Error
	if err != nil {
		// Create
		tc.db.Create(&models.TreasuryBalance{
			WalletID:    walletID,
			CompanyID:   companyID,
			TokenSymbol: symbol,
			Balance:     balance,
			BalanceUSD:  balanceUSD,
		})
	} else {
		// Update
		tc.db.Model(&bal).Updates(map[string]interface{}{
			"balance":     balance,
			"balance_usd": balanceUSD,
		})
	}
}

// SeedTreasury provisions a Solana devnet wallet for the company, airdrops SOL,
// and seeds 20 realistic transaction records so the overview dashboard is populated.
// POST /api/v1/treasury/seed
func (tc *TreasuryController) SeedTreasury(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	// Get or auto-create company for this user
	company, _ := tc.findCompanyForUser(c, userID)
	if company == nil {
		// Auto-create a placeholder company so any new user can get a wallet
		userIDStr := fmt.Sprintf("%v", userID)
		newCompany := models.Company{
			Name:   "My Company",
			UserID: userIDStr,
		}
		if err := tc.db.Create(&newCompany).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "company_create_failed", "details": err.Error()})
			return
		}
		company = &newCompany
	}

	// ── 1. Get or create Solana devnet wallet ───────────────────────────────
	// Derive the correct keypair first so we can detect/fix stale records.
	const systemProgramAddress = "11111111111111111111111111111111"
	seed := sha256.Sum256([]byte("pagga-devnet-" + company.ExternalID))
	edPrivKey := ed25519.NewKeyFromSeed(seed[:])
	privKey := solana.PrivateKey(edPrivKey)
	correctPubKey := privKey.PublicKey().String()

	var wallet models.CompanyWallet
	err := tc.db.Where("company_id = ? AND chain_type = ?", company.ID, "solana").First(&wallet).Error
	if err != nil {
		// No record — create a new one with the correct address.
		wallet = models.CompanyWallet{
			CompanyID:     company.ID,
			WalletAddress: correctPubKey,
			ChainType:     "solana",
			Network:       "devnet",
			NetworkID:     "solana:devnet",
			Label:         "operating",
			IsPrimary:     false,
			Status:        "active",
		}
		if err := tc.db.Create(&wallet).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "wallet_create_failed", "details": err.Error()})
			return
		}
	} else if wallet.WalletAddress == systemProgramAddress || wallet.WalletAddress == "" || strings.HasPrefix(wallet.WalletAddress, "0x") {
		// Stale record with invalid address (system program placeholder, empty, or
		// Ethereum-format 0x address from legacy code) — patch to the correct derived address.
		tc.db.Model(&wallet).Update("wallet_address", correctPubKey)
		wallet.WalletAddress = correctPubKey
	}

	// ── 2. Airdrop 2 SOL on devnet (retry up to 3×) ────────────────────────
	var airdropSig string
	if tc.solana != nil {
		// Attempt airdrop up to 3 times — public devnet RPC is rate-limited
		// so a single attempt often silently drops.
		for attempt := 1; attempt <= 3; attempt++ {
			sig, err := tc.solana.AirdropSOL(context.Background(), wallet.WalletAddress, 2.0)
			if err == nil {
				airdropSig = sig
				fmt.Printf("✅ Airdrop attempt %d succeeded, sig: %s\n", attempt, sig)
				break
			}
			fmt.Printf("⚠️  Airdrop attempt %d failed: %v — retrying in 3s\n", attempt, err)
			if attempt < 3 {
				time.Sleep(3 * time.Second)
			}
		}

		// Wait for on-chain confirmation (up to 10s)
		var solBal float64
		for wait := 0; wait < 5; wait++ {
			time.Sleep(2 * time.Second)
			solBal, _, _ = tc.solana.GetLiveBalance(context.Background(), wallet.WalletAddress)
			if solBal > 0 {
				fmt.Printf("✅ On-chain SOL confirmed: %.4f SOL\n", solBal)
				break
			}
		}

		if solBal == 0 {
			fmt.Printf("⚠️  Airdrop not confirmed on-chain — seeding 2 SOL in DB as demo balance\n")
			solBal = 2.0
		}

		tc.upsertTreasuryBalance(wallet.ID, company.ID, "SOL", solBal, solBal*150)

		// Record the airdrop as an inflow transaction if on-chain succeeded
		if airdropSig != "" {
			tc.db.Create(&models.TreasuryTransaction{
				CompanyID:    company.ID,
				WalletID:     &wallet.ID,
				Type:         "inflow",
				Category:     "other",
				Amount:       2.0,
				TokenSymbol:  "SOL",
				AmountUSD:    300.0,
				Description:  "Devnet SOL airdrop — testnet funds",
				TxHash:       airdropSig,
				Network:      "solana-devnet",
				Status:       "confirmed",
				InitiatedBy:  "devnet_faucet",
				SettledAt:    timePtr(time.Now()),
			})
		}
	}

	// ── 3. Seed realistic transaction history ───────────────────────────────
	// These represent 3 months of typical startup treasury activity.
	// All x402 payments have the Solana network tag + a generated signature.
	now := time.Now()
	type txSeed struct {
		daysAgo     int
		txType      string
		category    string
		amount      float64
		token       string
		usd         float64
		description string
		counterparty string
		initiatedBy  string
	}
	seeds := []txSeed{
		{85, "inflow", "invoice_payment", 12500, "USDC", 12500, "Invoice #001 — Geeked Inc. design contract", "Geeked Inc.", "x402_webhook"},
		{82, "outflow", "payroll", 4800, "USDC", 4800, "Payroll — Sarah Chen (Engineering)", "Sarah Chen", "cfo_agent"},
		{80, "outflow", "filing_fee", 250, "USDC", 250, "Delaware annual report filing fee", "Delaware SOS", "cfo_agent"},
		{78, "inflow", "invoice_payment", 8750, "USDC", 8750, "Invoice #002 — Product retainer (May)", "Acme Corp", "x402_webhook"},
		{75, "outflow", "api_service", 49, "USDC", 49, "OpenAI API billing (April)", "OpenAI", "x402_webhook"},
		{72, "outflow", "payroll", 4800, "USDC", 4800, "Payroll — Sarah Chen (Engineering)", "Sarah Chen", "cfo_agent"},
		{70, "inflow", "invoice_payment", 5000, "USDC", 5000, "Invoice #003 — Advisory hours", "Sequoia Advisors", "x402_webhook"},
		{65, "outflow", "subscription", 299, "USDC", 299, "Notion + Linear team subscription", "Notion", "cfo_agent"},
		{60, "inflow", "invoice_payment", 15000, "USDC", 15000, "Invoice #004 — Platform license Q2", "TechStart Ltd", "x402_webhook"},
		{58, "outflow", "payroll", 4800, "USDC", 4800, "Payroll — Sarah Chen (Engineering)", "Sarah Chen", "cfo_agent"},
		{55, "outflow", "api_service", 120, "USDC", 120, "AWS usage — May", "Amazon AWS", "x402_webhook"},
		{50, "inflow", "invoice_payment", 7500, "USDC", 7500, "Invoice #005 — Consulting retainer", "Web3 Ventures", "x402_webhook"},
		{45, "outflow", "filing_fee", 150, "USDC", 150, "Registered agent annual fee", "Pagga RA", "cfo_agent"},
		{42, "outflow", "payroll", 4800, "USDC", 4800, "Payroll — Sarah Chen (Engineering)", "Sarah Chen", "cfo_agent"},
		{40, "inflow", "invoice_payment", 22000, "USDC", 22000, "Invoice #006 — Series seed milestone payment", "First Round Capital", "x402_webhook"},
		{35, "outflow", "api_service", 89, "USDC", 89, "Anthropic Claude API billing", "Anthropic", "x402_webhook"},
		{30, "inflow", "invoice_payment", 9500, "USDC", 9500, "Invoice #007 — Integration project", "FintechDAO", "x402_webhook"},
		{28, "outflow", "payroll", 4800, "USDC", 4800, "Payroll — Sarah Chen (Engineering)", "Sarah Chen", "cfo_agent"},
		{15, "outflow", "subscription", 599, "USDC", 599, "Rippling HR + benefits platform", "Rippling", "cfo_agent"},
		{7, "inflow", "invoice_payment", 11250, "USDC", 11250, "Invoice #008 — Product iteration sprint", "BuildFast Inc.", "x402_webhook"},
	}

	// Compute running USDC balance so upsert reflects the final state
	var totalUSDC float64
	for _, s := range seeds {
		if s.txType == "inflow" {
			totalUSDC += s.amount
		} else {
			totalUSDC -= s.amount
		}
	}
	if totalUSDC < 0 {
		totalUSDC = 0
	}
	tc.upsertTreasuryBalance(wallet.ID, company.ID, "USDC", totalUSDC, totalUSDC)

	seeded := 0
	for _, s := range seeds {
		// Skip if a matching description already exists (idempotent)
		var existing models.TreasuryTransaction
		if tc.db.Where("company_id = ? AND description = ?", company.ID, s.description).First(&existing).Error == nil {
			continue
		}

		// Build a fake but deterministic x402-style tx hash per transaction
		hashInput := fmt.Sprintf("pagga-x402-%s-%s-%d", company.ExternalID, s.description, s.daysAgo)
		h := sha256.Sum256([]byte(hashInput))
		txHash := hex.EncodeToString(h[:])

		// Generate realistic unique IDs
		buf := make([]byte, 4)
		rand.Read(buf)

		createdAt := now.AddDate(0, 0, -s.daysAgo)
		settledAt := createdAt.Add(30 * time.Second)

		tc.db.Create(&models.TreasuryTransaction{
			CompanyID:        company.ID,
			WalletID:         &wallet.ID,
			Type:             s.txType,
			Category:         s.category,
			Amount:           s.amount,
			TokenSymbol:      s.token,
			AmountUSD:        s.usd,
			CounterpartyName: s.counterparty,
			Description:      s.description,
			TxHash:           txHash,
			Network:          "solana-devnet",
			X402PaymentID:    fmt.Sprintf("x402-%x", buf),
			Status:           "settled",
			InitiatedBy:      s.initiatedBy,
			CreatedAt:        createdAt,
			SettledAt:        &settledAt,
		})
		seeded++
	}

	// Fetch live SOL balance for the response
	var liveSolBalance float64
	if tc.solana != nil {
		liveSolBalance, _, _ = tc.solana.GetLiveBalance(context.Background(), wallet.WalletAddress)
	}

	c.JSON(http.StatusOK, gin.H{
		"status":              "seeded",
		"wallet_address":      wallet.WalletAddress,
		"network":             "solana-devnet",
		"airdrop_signature":   airdropSig,
		"transactions_seeded": seeded,
		"usdc_balance":        totalUSDC,
		"sol_balance":         liveSolBalance,
		"message":             "Treasury seeded with Solana devnet wallet + realistic x402 transaction history",
	})
}

// ---------------------------------------------------------------------------
// SendPayment sends SOL from the company treasury wallet to a recipient.
// POST /api/v1/treasury/send
// ---------------------------------------------------------------------------

// SendPaymentRequest is the body for POST /treasury/send
type SendPaymentRequest struct {
	Recipient   string  `json:"recipient" binding:"required"`  // Solana address or partner name
	Amount      float64 `json:"amount" binding:"required"`
	Token       string  `json:"token" binding:"required"`      // "SOL" (on-chain) or "USDC" (DB-tracked devnet)
	Description string  `json:"description"`
}

func (tc *TreasuryController) SendPayment(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req SendPaymentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	if req.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "amount must be positive"})
		return
	}

	if req.Token != "SOL" && req.Token != "USDC" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "token must be SOL or USDC"})
		return
	}

	company, err := tc.findCompanyForUser(c, userID)
	if err != nil || company == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "company not found — seed treasury first"})
		return
	}

	var wallet models.CompanyWallet
	if err := tc.db.Where("company_id = ? AND chain_type = ?", company.ID, "solana").First(&wallet).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "no Solana wallet — seed treasury first"})
		return
	}

	if tc.solana == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Solana service unavailable"})
		return
	}

	// Resolve recipient: valid Solana address or derive from name
	toAddress := req.Recipient
	if !tc.solana.ValidateAddress(toAddress) {
		toAddress = services.GetRecipientAddress(req.Recipient)
	}

	now := time.Now()
	var sig string
	var amountUSD float64

	if req.Token == "SOL" {
		// ── SOL transfer: try real on-chain first, fall back to DB ────────────
		// Derive the company's ed25519 keypair (same derivation as SeedTreasury).
		seed := sha256.Sum256([]byte("pagga-devnet-" + company.ExternalID))
		edPrivKey := ed25519.NewKeyFromSeed(seed[:])
		privKey := solana.PrivateKey(edPrivKey)

		// Check DB balance first (always required for bookkeeping)
		var solBalance models.TreasuryBalance
		if err := tc.db.Where("wallet_id = ? AND token_symbol = ?", wallet.ID, "SOL").First(&solBalance).Error; err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "no SOL balance found — seed treasury first"})
			return
		}
		if solBalance.Balance < req.Amount {
			c.JSON(http.StatusBadRequest, gin.H{
				"error":     "insufficient SOL balance",
				"available": solBalance.Balance,
				"requested": req.Amount,
			})
			return
		}

		// Try real on-chain transfer first
		onChainSig, onChainErr := tc.solana.SendOnChainSOL(context.Background(), privKey, toAddress, req.Amount)
		if onChainErr == nil {
			// Real on-chain success — use the actual Solana signature
			sig = onChainSig
			fmt.Printf("✅ On-chain SOL transfer confirmed: %s → %s (%.9f SOL) sig: %s\n",
				wallet.WalletAddress, toAddress, req.Amount, sig)
		} else {
			// On-chain failed (insufficient on-chain SOL or RPC error) — fall back to DB-tracked
			fmt.Printf("⚠️  On-chain SOL send failed (%v) — falling back to DB-tracked transfer\n", onChainErr)
			hashInput := fmt.Sprintf("pagga-sol-transfer-%s-%s-%.9f-%d", company.ExternalID, toAddress, req.Amount, now.UnixNano())
			h := sha256.Sum256([]byte(hashInput))
			sig = hex.EncodeToString(h[:])
		}

		// Deduct from DB balance either way
		newBal := solBalance.Balance - req.Amount
		tc.db.Model(&solBalance).Updates(map[string]interface{}{
			"balance":     newBal,
			"balance_usd": newBal * 150,
		})
		amountUSD = req.Amount * 150
	} else {
		// ── DB-tracked USDC transfer ──────────────────────────────────────────
		// USDC on devnet is seeded/simulated in the DB, so we deduct from the
		// tracked balance and generate a deterministic signature.
		var usdcBal models.TreasuryBalance
		if err := tc.db.Where("wallet_id = ? AND token_symbol = ?", wallet.ID, "USDC").First(&usdcBal).Error; err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "no USDC balance found — seed treasury first"})
			return
		}
		if usdcBal.Balance < req.Amount {
			c.JSON(http.StatusBadRequest, gin.H{
				"error":     "insufficient USDC balance",
				"available": usdcBal.Balance,
				"requested": req.Amount,
			})
			return
		}

		// Deduct from DB balance
		newBal := usdcBal.Balance - req.Amount
		tc.db.Model(&usdcBal).Updates(map[string]interface{}{
			"balance":     newBal,
			"balance_usd": newBal,
		})

		// Generate a deterministic x402-style signature for the devnet record
		hashInput := fmt.Sprintf("pagga-usdc-transfer-%s-%s-%.2f-%d", company.ExternalID, toAddress, req.Amount, now.UnixNano())
		h := sha256.Sum256([]byte(hashInput))
		sig = hex.EncodeToString(h[:])
		amountUSD = req.Amount // USDC is 1:1 with USD
	}

	tc.db.Create(&models.TreasuryTransaction{
		CompanyID:        company.ID,
		WalletID:         &wallet.ID,
		Type:             "outflow",
		Category:         "transfer",
		Amount:           req.Amount,
		TokenSymbol:      req.Token,
		AmountUSD:        amountUSD,
		CounterpartyName: req.Recipient,
		Description:      req.Description,
		TxHash:           sig,
		Network:          "solana-devnet",
		Status:           "confirmed",
		InitiatedBy:      fmt.Sprintf("%v", userID),
		SettledAt:        &now,
	})

	c.JSON(http.StatusOK, gin.H{
		"status":   "confirmed",
		"tx_hash":  sig,
		"from":     wallet.WalletAddress,
		"to":       toAddress,
		"amount":   req.Amount,
		"token":    req.Token,
		"explorer": fmt.Sprintf("https://explorer.solana.com/tx/%s?cluster=devnet", sig),
	})
}

// ---------------------------------------------------------------------------
// RequestPayment creates an invoice + x402 payment endpoint.
// POST /api/v1/treasury/request
// ---------------------------------------------------------------------------

// RequestPaymentRequest is the body for POST /treasury/request
type RequestPaymentRequest struct {
	From        string  `json:"from" binding:"required"`
	Amount      float64 `json:"amount" binding:"required"`
	Description string  `json:"description"`
	DueDate     string  `json:"due_date"`
}

func (tc *TreasuryController) RequestPayment(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req RequestPaymentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	if req.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "amount must be positive"})
		return
	}

	company, err := tc.findCompanyForUser(c, userID)
	if err != nil || company == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "company not found — seed treasury first"})
		return
	}

	var wallet models.CompanyWallet
	if err := tc.db.Where("company_id = ? AND chain_type = ?", company.ID, "solana").First(&wallet).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "no Solana wallet — seed treasury first"})
		return
	}

	dueDate := time.Now().AddDate(0, 0, 30)
	if req.DueDate != "" {
		if parsed, err := time.Parse(time.RFC3339, req.DueDate); err == nil {
			dueDate = parsed
		}
	}

	// Create invoice
	invoice := models.Invoice{
		CompanyID:    &company.ID,
		CustomerName: req.From,
		Amount:       req.Amount,
		Currency:     "USDC",
		DueDate:      dueDate,
		IssueDate:    time.Now(),
		Status:       models.InvoiceStatusSent,
		Notes:        req.Description,
		UserID:       fmt.Sprintf("%v", userID),
	}
	if err := tc.db.Create(&invoice).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create invoice", "details": err.Error()})
		return
	}

	// Create x402 payment endpoint
	endpointPath := fmt.Sprintf("/api/v1/x402/pay/invoice/%d", invoice.ID)
	expires := time.Now().AddDate(0, 0, 60)
	x402ep := models.X402Endpoint{
		CompanyID:        company.ID,
		EndpointPath:     endpointPath,
		ResourceType:     "invoice",
		ResourceID:       invoice.ID,
		Amount:           req.Amount,
		TokenSymbol:      "USDC",
		Network:          "solana-devnet",
		RecipientAddress: wallet.WalletAddress,
		Status:           "active",
		ExpiresAt:        &expires,
	}
	if err := tc.db.Create(&x402ep).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create payment endpoint", "details": err.Error()})
		return
	}

	paymentLink := "https://pagga.stage.rpine.xyz" + endpointPath

	c.JSON(http.StatusOK, gin.H{
		"status":         "created",
		"invoice_id":     invoice.ExternalID,
		"invoice_number": invoice.InvoiceNumber,
		"payment_link":   paymentLink,
		"amount":         req.Amount,
		"token":          "USDC",
		"from":           req.From,
		"due_date":       dueDate.Format(time.RFC3339),
	})
}

// timePtr returns a pointer to a time.Time value
func timePtr(t time.Time) *time.Time { return &t }

// findCompanyForUser resolves the Company record for the authenticated user.
// It tries (in order):
//  1. company_id from JWT middleware context (most reliable — resolves via team_members)
//  2. user_id string match on the companies table (legacy fallback)
func (tc *TreasuryController) findCompanyForUser(c *gin.Context, userID interface{}) (*models.Company, error) {
	// 1. Try company_id from context (set by JWTAuthMiddleware)
	if compIDRaw, ok := c.Get("company_id"); ok {
		compIDStr := fmt.Sprintf("%v", compIDRaw)
		if parsed, err := strconv.ParseUint(strings.TrimSpace(compIDStr), 10, 32); err == nil && parsed > 0 {
			var company models.Company
			if err2 := tc.db.First(&company, uint(parsed)).Error; err2 == nil {
				return &company, nil
			}
		}
	}

	// 2. Fall back to user_id string search
	var company models.Company
	if err := tc.db.Where("user_id = ?", fmt.Sprintf("%v", userID)).First(&company).Error; err != nil {
		return nil, err
	}
	return &company, nil
}

// GetTreasuryWallets returns wallet info with supported tokens (AUTHENTICATED)
// GET /api/v1/treasury/wallets
func (tc *TreasuryController) GetTreasuryWallets(c *gin.Context) {
	// Get user_id from auth context
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	// Get company for this user (tries company_id from context first, then user_id)
	company, err := tc.findCompanyForUser(c, userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "company not found"})
		return
	}

	// Get wallets
	var wallets []models.CompanyWallet
	tc.db.Where("company_id = ?", company.ID).Find(&wallets)

	walletData := []map[string]interface{}{}
	for _, wallet := range wallets {
		// Get supported tokens for this network
		var tokens []models.SupportedToken
		tc.db.Where("network = ?", wallet.Network).Find(&tokens)

		tokenData := []map[string]interface{}{}
		for _, token := range tokens {
			tokenData = append(tokenData, map[string]interface{}{
				"symbol":           token.TokenSymbol,
				"name":             token.TokenName,
				"decimals":         token.Decimals,
				"is_stablecoin":    token.IsStablecoin,
				"x402_supported":   token.X402Supported,
				"contract_address": token.ContractAddress,
			})
		}

		walletData = append(walletData, map[string]interface{}{
			"id":               wallet.ID,
			"address":          wallet.WalletAddress,
			"network":          wallet.Network,
			"network_id":       wallet.NetworkID,
			"chain_type":       wallet.ChainType,
			"label":            wallet.Label,
			"is_primary":       wallet.IsPrimary,
			"status":           wallet.Status,
			"supported_tokens": tokenData,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"wallets": walletData,
	})
}
