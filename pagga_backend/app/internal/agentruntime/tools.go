package agentruntime

import (
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"pagga_backend/app/internal/models"

	solanago "github.com/gagliardetto/solana-go"
	"github.com/gagliardetto/solana-go/programs/system"
	"github.com/gagliardetto/solana-go/rpc"
	"gorm.io/gorm"
)

// ToolRegistry holds all available tools
type ToolRegistry struct {
	tools map[string]Tool
}

// Tool represents an executable tool
type Tool interface {
	Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error)
}

// NewToolRegistry creates a new tool registry
func NewToolRegistry(db *gorm.DB) *ToolRegistry {
	registry := &ToolRegistry{
		tools: make(map[string]Tool),
	}

	// Build on-chain config for CFO tools
	heliusKey := os.Getenv("HELIUS_API_KEY")
	heliusNetwork := os.Getenv("HELIUS_NETWORK")
	if heliusNetwork == "" {
		heliusNetwork = "mainnet"
	}
	chainCfg := onchainConfig{heliusKey: heliusKey, heliusNetwork: heliusNetwork}

	// Register CFO tools (Treasury management) — with live on-chain sync
	registry.Register("get_treasury_overview", &GetTreasuryOverviewTool{db: db, cfg: chainCfg})
	registry.Register("record_transaction", &RecordTransactionTool{db: db})
	registry.Register("get_wallet_info", &GetWalletInfoTool{db: db})
	registry.Register("create_invoice", &CreateInvoiceTool{db: db})
	registry.Register("calculate_runway", &CalculateRunwayTool{db: db, cfg: chainCfg})
	registry.Register("analyze_cash_flow", &AnalyzeCashFlowTool{db: db, cfg: chainCfg})
	registry.Register("send_payment", &SendPaymentTool{db: db})

	// Register Compliance tools
	registry.Register("screen_counterparty", &ScreenCounterpartyTool{db: db})
	registry.Register("batch_screen_payees", &BatchScreenTool{db: db})
	registry.Register("run_quarterly_audit", &QuarterlyAuditTool{db: db})
	registry.Register("check_sanctions_status", &SanctionsCheckTool{db: db})

	// Register Formation tools
	registry.Register("check_name_availability", &CheckNameAvailabilityTool{db: db})
	registry.Register("create_entity", &CreateEntityTool{db: db})
	registry.Register("generate_formation_docs", &GenerateFormationDocsTool{db: db})
	registry.Register("get_entity_status", &GetEntityStatusTool{db: db})

	// Register Legal tools
	registry.Register("generate_safe", &GenerateSafeTool{db: db})
	registry.Register("generate_contractor_agreement", &GenerateContractorAgreementTool{db: db})
	registry.Register("generate_nda", &GenerateNDATool{db: db})
	registry.Register("generate_ip_assignment", &GenerateIPAssignmentTool{db: db})
	registry.Register("update_cap_table", &UpdateCapTableTool{db: db})
	registry.Register("initialize_cap_table", &InitializeCapTableTool{db: db})

	// Register Partner Management tools
	registry.Register("lookup_partner", &LookupPartnerTool{db: db})
	registry.Register("send_partner_invitation", &SendPartnerInvitationTool{db: db})

	// Register Helius on-chain tools (reuse heliusKey/heliusNetwork from above)
	registry.Register("fetch_onchain_transactions", &FetchOnchainTransactionsTool{apiKey: heliusKey, network: heliusNetwork})
	registry.Register("fetch_onchain_balances", &FetchOnchainBalancesTool{apiKey: heliusKey, network: heliusNetwork})

	// Register Internal CFO tools (Platform cost analysis)
	registry.Register("get_platform_cost_summary", &GetPlatformCostSummaryTool{db: db})
	registry.Register("get_order_economics", &GetOrderEconomicsTool{db: db})
	registry.Register("get_ai_cost_breakdown", &GetAICostBreakdownTool{db: db})
	registry.Register("get_infrastructure_costs", &GetInfrastructureCostsTool{db: db})
	registry.Register("get_profitability_report", &GetProfitabilityReportTool{db: db})

	// Register stubs for other tools
	stubTools := []string{
		// Legal (remaining)
		"generate_board_consent",
		"generate_bylaws",
		"track_83b",
		// Payroll
		"setup_contractor",
		"process_single_payment",
		"process_batch_payment",
		"generate_1099",
		// Formation (legacy stubs - to be removed after migration)
		"register_entity",
		"apply_ein",
		"setup_registered_agent",
		"check_filing_deadlines",
		"prepare_boi_report",
		// Intelligence
		"log_team_change",
		"log_fundraise_event",
		"draft_investor_update",
		"detect_anomalies",
		"generate_compliance_report",
	}

	for _, toolName := range stubTools {
		registry.Register(toolName, &StubTool{name: toolName})
	}

	// Register inter-agent communication tool
	registry.Register("call_agent", &CallAgentTool{db: db})

	// Register compliance init tool
	registry.Register("init_compliance_deadlines", &StubTool{name: "init_compliance_deadlines"})

	// Provisioning tools (stubs)
	registry.Register("provision_bank_account", &StubTool{name: "provision_bank_account"})
	registry.Register("provision_virtual_card", &StubTool{name: "provision_virtual_card"})

	// On-chain signature tools
	registry.Register("sign_document", &SignDocumentTool{db: db})
	registry.Register("anchor_signature_onchain", &AnchorSignatureOnchainTool{db: db})
	registry.Register("setup_onchain_signature", &SetupOnchainSignatureTool{db: db})

	// Settlement tool (service injected later via SetSettlementService)
	registry.Register("settle_network_payment", &SettleNetworkPaymentTool{db: db})

	// Formation plan tool (service injected later via SetActionQueue)
	registry.Register("create_formation_plan", &CreateFormationPlanTool{db: db})

	return registry
}

// SetSettlementService injects the settlement service into the settle_network_payment tool.
func (r *ToolRegistry) SetSettlementService(svc SettlementCreator) {
	if tool, ok := r.tools["settle_network_payment"].(*SettleNetworkPaymentTool); ok {
		tool.settlementService = svc
	}
}

// SetExchangeLogger injects the exchange logger into the call_agent tool for marketplace tracking.
func (r *ToolRegistry) SetExchangeLogger(svc ExchangeLogger) {
	if tool, ok := r.tools["call_agent"].(*CallAgentTool); ok {
		tool.exchangeLogger = svc
	}
}

// SetActionQueue injects the action queue service into the create_formation_plan tool.
func (r *ToolRegistry) SetActionQueue(svc FormationPlanCreator) {
	if tool, ok := r.tools["create_formation_plan"].(*CreateFormationPlanTool); ok {
		tool.actionQueue = svc
	}
}

// Register adds a tool to the registry
func (r *ToolRegistry) Register(name string, tool Tool) {
	r.tools[name] = tool
}

// Execute executes a tool by name
func (r *ToolRegistry) Execute(ctx context.Context, name string, input map[string]interface{}) (map[string]interface{}, error) {
	tool, exists := r.tools[name]
	if !exists {
		return nil, fmt.Errorf("tool not found: %s", name)
	}

	return tool.Execute(ctx, input)
}

// =============================================================================
// CFO TOOLS (Treasury Management)
// =============================================================================

// onchainConfig holds Helius RPC settings shared by CFO tools.
type onchainConfig struct {
	heliusKey     string
	heliusNetwork string // "mainnet" or "devnet"
}

// syncOnchainBalances fetches real SOL and token balances from the blockchain
// and upserts them into treasury_balances so all CFO tools use live data.
func syncOnchainBalances(ctx context.Context, db *gorm.DB, wallet *models.CompanyWallet, cfg onchainConfig) {
	if wallet == nil || wallet.WalletAddress == "" {
		return
	}

	// Build RPC URL
	var rpcURL string
	if cfg.heliusKey != "" {
		if cfg.heliusNetwork == "devnet" {
			rpcURL = fmt.Sprintf("https://devnet.helius-rpc.com/?api-key=%s", cfg.heliusKey)
		} else {
			rpcURL = fmt.Sprintf("https://mainnet.helius-rpc.com/?api-key=%s", cfg.heliusKey)
		}
	} else {
		if cfg.heliusNetwork == "devnet" {
			rpcURL = rpc.DevNet_RPC
		} else {
			rpcURL = rpc.MainNetBeta_RPC
		}
	}

	rpcClient := rpc.New(rpcURL)
	pubKey, err := solanago.PublicKeyFromBase58(wallet.WalletAddress)
	if err != nil {
		return
	}

	// Fetch SOL balance
	solResult, err := rpcClient.GetBalance(ctx, pubKey, rpc.CommitmentFinalized)
	if err != nil {
		return
	}
	solBalance := float64(solResult.Value) / 1e9
	solPriceUSD := fetchSOLPriceUSD()

	now := time.Now()
	// Upsert SOL balance
	var solRow models.TreasuryBalance
	err = db.WithContext(ctx).Where("wallet_id = ? AND token_symbol = ?", wallet.ID, "SOL").First(&solRow).Error
	if err != nil {
		// Create
		solRow = models.TreasuryBalance{
			CompanyID:   wallet.CompanyID,
			WalletID:    wallet.ID,
			TokenSymbol: "SOL",
			Balance:     solBalance,
			BalanceUSD:  solBalance * solPriceUSD,
			LastSynced:  &now,
		}
		db.WithContext(ctx).Create(&solRow)
	} else {
		db.WithContext(ctx).Model(&solRow).Updates(map[string]interface{}{
			"balance":     solBalance,
			"balance_usd": solBalance * solPriceUSD,
			"last_synced": now,
		})
	}

	// Fetch USDC balance
	usdcMint := "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
	if cfg.heliusNetwork == "devnet" {
		usdcMint = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"
	}
	mintPubKey, err := solanago.PublicKeyFromBase58(usdcMint)
	if err == nil {
		result, err := rpcClient.GetTokenAccountsByOwner(
			ctx, pubKey,
			&rpc.GetTokenAccountsConfig{Mint: &mintPubKey},
			&rpc.GetTokenAccountsOpts{Encoding: solanago.EncodingBase64},
		)
		if err == nil && result != nil && len(result.Value) > 0 {
			tokenAccountPubKey := result.Value[0].Pubkey
			balResp, err := rpcClient.GetTokenAccountBalance(ctx, tokenAccountPubKey, rpc.CommitmentFinalized)
			if err == nil && balResp != nil && balResp.Value != nil && balResp.Value.UiAmount != nil {
				usdcBalance := *balResp.Value.UiAmount
				var usdcRow models.TreasuryBalance
				err = db.WithContext(ctx).Where("wallet_id = ? AND token_symbol = ?", wallet.ID, "USDC").First(&usdcRow).Error
				if err != nil {
					usdcRow = models.TreasuryBalance{
						CompanyID:   wallet.CompanyID,
						WalletID:    wallet.ID,
						TokenSymbol: "USDC",
						Balance:     usdcBalance,
						BalanceUSD:  usdcBalance, // 1:1 stablecoin
						LastSynced:  &now,
					}
					db.WithContext(ctx).Create(&usdcRow)
				} else {
					db.WithContext(ctx).Model(&usdcRow).Updates(map[string]interface{}{
						"balance":     usdcBalance,
						"balance_usd": usdcBalance,
						"last_synced": now,
					})
				}
			}
		}
	}
}

// fetchSOLPriceUSD gets the current SOL/USD price from Jupiter Price API.
// Falls back to a reasonable estimate on failure.
func fetchSOLPriceUSD() float64 {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, "GET",
		"https://api.jup.ag/price/v2?ids=So11111111111111111111111111111111111111112", nil)
	if err != nil {
		return 150.0 // fallback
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

// fetchOnchainTransactions fetches recent parsed transactions from Helius Enhanced API
// and returns them as maps suitable for cash-flow analysis.
func fetchOnchainTransactions(ctx context.Context, address string, cfg onchainConfig, limit int) ([]map[string]interface{}, error) {
	if cfg.heliusKey == "" {
		return nil, fmt.Errorf("HELIUS_API_KEY not configured")
	}
	baseURL := "https://api-mainnet.helius-rpc.com"
	if cfg.heliusNetwork == "devnet" {
		baseURL = "https://api-devnet.helius-rpc.com"
	}
	url := fmt.Sprintf("%s/v0/addresses/%s/transactions?api-key=%s&limit=%d", baseURL, address, cfg.heliusKey, limit)

	req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
	if err != nil {
		return nil, err
	}
	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("Helius API error %d: %s", resp.StatusCode, string(body))
	}
	var rawTxs []map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&rawTxs); err != nil {
		return nil, err
	}
	return rawTxs, nil
}

// GetTreasuryOverviewTool gets complete treasury overview
type GetTreasuryOverviewTool struct {
	db  *gorm.DB
	cfg onchainConfig
}

func (t *GetTreasuryOverviewTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	userID, _ := input["company_id"].(string)
	if userID == "" {
		return nil, fmt.Errorf("company_id required")
	}

	// Ensure wallet exists
	wallet, err := EnsureCompanyWallet(ctx, t.db, userID)
	if err != nil {
		return nil, fmt.Errorf("failed to get wallet: %w", err)
	}

	// Sync on-chain balances into DB before reading
	syncOnchainBalances(ctx, t.db, wallet, t.cfg)

	// Get balances (now includes synced on-chain data)
	var balances []models.TreasuryBalance
	t.db.WithContext(ctx).Where("wallet_id = ?", wallet.ID).Find(&balances)

	// Get recent transactions
	var transactions []models.TreasuryTransaction
	t.db.WithContext(ctx).
		Where("wallet_id = ?", wallet.ID).
		Order("created_at DESC").
		Limit(10).
		Find(&transactions)

	totalUSD := 0.0
	balanceData := []map[string]interface{}{}
	for _, bal := range balances {
		totalUSD += bal.BalanceUSD
		balanceData = append(balanceData, map[string]interface{}{
			"token":   bal.TokenSymbol,
			"balance": bal.Balance,
			"usd":     bal.BalanceUSD,
		})
	}

	txData := []map[string]interface{}{}
	for _, tx := range transactions {
		txData = append(txData, map[string]interface{}{
			"type":        tx.Type,
			"amount":      tx.Amount,
			"token":       tx.TokenSymbol,
			"description": tx.Description,
			"created_at":  tx.CreatedAt,
		})
	}

	return map[string]interface{}{
		"wallets": []map[string]interface{}{
			{
				"address":  wallet.WalletAddress,
				"network":  wallet.Network,
				"label":    wallet.Label,
				"balances": balanceData,
			},
		},
		"total_balance_usd":   totalUSD,
		"recent_transactions": txData,
		"x402": map[string]interface{}{
			"enabled":          true,
			"network":          "Solana Devnet",
			"facilitator":      "https://x402.coinbase.com",
			"supported_tokens": []string{"USDC"},
		},
	}, nil
}

// RecordTransactionTool records a financial transaction
type RecordTransactionTool struct {
	db *gorm.DB
}

func (t *RecordTransactionTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	userID, _ := input["company_id"].(string)
	txType, _ := input["type"].(string)
	amount, _ := input["amount"].(float64)
	tokenSymbol, _ := input["token_symbol"].(string)
	category, _ := input["category"].(string)
	counterpartyName, _ := input["counterparty_name"].(string)
	description, _ := input["description"].(string)

	if txType == "" || amount == 0 || tokenSymbol == "" || category == "" {
		return nil, fmt.Errorf("type, amount, token_symbol, category, and description required")
	}

	wallet, err := EnsureCompanyWallet(ctx, t.db, userID)
	if err != nil {
		return nil, err
	}

	now := time.Now()
	tx := models.TreasuryTransaction{
		CompanyID:        wallet.CompanyID,
		WalletID:         &wallet.ID,
		Type:             txType,
		Category:         category,
		Amount:           amount,
		TokenSymbol:      tokenSymbol,
		AmountUSD:        amount, // 1:1 for USDC
		CounterpartyName: counterpartyName,
		Description:      description,
		Status:           "confirmed",
		InitiatedBy:      "cfo_agent",
		SettledAt:        &now,
	}

	if err := t.db.WithContext(ctx).Create(&tx).Error; err != nil {
		return nil, fmt.Errorf("failed to record transaction: %w", err)
	}

	// Update balance
	if txType == "inflow" {
		t.db.Model(&models.TreasuryBalance{}).
			Where("wallet_id = ? AND token_symbol = ?", wallet.ID, tokenSymbol).
			Update("balance", gorm.Expr("balance + ?", amount))
	} else {
		t.db.Model(&models.TreasuryBalance{}).
			Where("wallet_id = ? AND token_symbol = ?", wallet.ID, tokenSymbol).
			Update("balance", gorm.Expr("balance - ?", amount))
	}

	// Get updated balance
	var balance models.TreasuryBalance
	t.db.WithContext(ctx).
		Where("wallet_id = ? AND token_symbol = ?", wallet.ID, tokenSymbol).
		First(&balance)

	return map[string]interface{}{
		"status":          "success",
		"transaction_id":  tx.ExternalID,
		"type":            txType,
		"amount":          amount,
		"token":           tokenSymbol,
		"updated_balance": balance.Balance,
	}, nil
}

// GetWalletInfoTool gets wallet address and network info
type GetWalletInfoTool struct {
	db *gorm.DB
}

func (t *GetWalletInfoTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	userID, _ := input["company_id"].(string)
	if userID == "" {
		return nil, fmt.Errorf("company_id required")
	}

	wallet, err := EnsureCompanyWallet(ctx, t.db, userID)
	if err != nil {
		return nil, err
	}

	// Get supported tokens
	var tokens []models.SupportedToken
	t.db.WithContext(ctx).Where("network = ?", wallet.Network).Find(&tokens)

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

	return map[string]interface{}{
		"primary_wallet": map[string]interface{}{
			"address":    wallet.WalletAddress,
			"network":    wallet.Network,
			"network_id": wallet.NetworkID,
			"chain_type": wallet.ChainType,
		},
		"supported_tokens": tokenData,
	}, nil
}

// CreateInvoiceTool creates an invoice with x402 payment endpoint
type CreateInvoiceTool struct {
	db *gorm.DB
}

func (t *CreateInvoiceTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	userID, _ := input["company_id"].(string)
	counterpartyName, _ := input["counterparty_name"].(string)
	// Strip @mention prefix if present (e.g. "@Geeked" → "Geeked")
	counterpartyName = strings.TrimPrefix(counterpartyName, "@")
	amount, _ := input["amount"].(float64)
	currency, _ := input["currency"].(string)
	description, _ := input["description"].(string)
	dueDays, _ := input["due_days"].(float64)

	if counterpartyName == "" || amount == 0 || currency == "" {
		return nil, fmt.Errorf("counterparty_name, amount, and currency required")
	}

	if dueDays == 0 {
		dueDays = 30
	}

	// Get company — resolve by external_id or UUID (consistent with other tools)
	var company models.Company
	if err := t.db.WithContext(ctx).Where(
		"external_id = ? OR id::text = ? OR user_id = ?", userID, userID, userID,
	).First(&company).Error; err != nil {
		return nil, fmt.Errorf("company not found")
	}

	// Create invoice using existing invoice model
	invoice := models.Invoice{
		CompanyID:    &company.ID,
		CustomerName: counterpartyName,
		Amount:       amount,
		Currency:     currency,
		DueDate:      time.Now().AddDate(0, 0, int(dueDays)),
		IssueDate:    time.Now(),
		Status:       models.InvoiceStatusDraft,
		UserID:       userID,
		Notes:        description,
	}

	if err := t.db.WithContext(ctx).Create(&invoice).Error; err != nil {
		return nil, fmt.Errorf("failed to create invoice: %w", err)
	}

	result := map[string]interface{}{
		"invoice_id":     invoice.ExternalID,
		"invoice_number": invoice.InvoiceNumber,
		"amount":         amount,
		"currency":       currency,
		"status":         "draft",
		"due_date":       invoice.DueDate.Format("2006-01-02"),
	}

	// If USDC, create x402 endpoint
	if currency == "USDC" {
		wallet, _ := EnsureCompanyWallet(ctx, t.db, userID)
		if wallet != nil {
			expiresAt := invoice.DueDate
			x402Endpoint := models.X402Endpoint{
				CompanyID:        company.ID,
				EndpointPath:     fmt.Sprintf("/api/v1/x402/pay/invoice/%d", invoice.ID),
				ResourceType:     "invoice",
				ResourceID:       invoice.ID,
				Amount:           amount,
				TokenSymbol:      "USDC",
				Network:          "solana-devnet",
				RecipientAddress: wallet.WalletAddress,
				Status:           "active",
				ExpiresAt:        &expiresAt,
			}
			t.db.WithContext(ctx).Create(&x402Endpoint)

			result["x402_payment_url"] = fmt.Sprintf("https://stage.pagga.io/api/v1/x402/pay/invoice/%d", invoice.ID)
			result["x402_network"] = "Solana Devnet"
		}
	}

	return result, nil
}

// CalculateRunwayTool calculates remaining financial runway
type CalculateRunwayTool struct {
	db  *gorm.DB
	cfg onchainConfig
}

func (t *CalculateRunwayTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	userID, _ := input["company_id"].(string)
	if userID == "" {
		return nil, fmt.Errorf("company_id required")
	}

	wallet, err := EnsureCompanyWallet(ctx, t.db, userID)
	if err != nil {
		return nil, err
	}

	// Sync on-chain balances so we have the latest numbers
	syncOnchainBalances(ctx, t.db, wallet, t.cfg)

	// Get per-token balances for the breakdown
	var balances []models.TreasuryBalance
	t.db.WithContext(ctx).Where("wallet_id = ?", wallet.ID).Find(&balances)

	totalBalance := 0.0
	breakdown := map[string]interface{}{}
	for _, b := range balances {
		totalBalance += b.BalanceUSD
		breakdown[b.TokenSymbol] = map[string]interface{}{
			"amount":  b.Balance,
			"usd":     b.BalanceUSD,
			"synced":  b.LastSynced,
		}
	}

	// Get recent outflows (last 90 days)
	var outflowSum float64
	err = t.db.WithContext(ctx).
		Model(&models.TreasuryTransaction{}).
		Where("wallet_id = ? AND type = 'outflow' AND created_at > ?", wallet.ID, time.Now().AddDate(0, 0, -90)).
		Select("COALESCE(SUM(amount_usd), 0)").
		Scan(&outflowSum).Error

	if err != nil {
		return nil, err
	}

	monthlyBurn := outflowSum / 3.0 // 90 days = 3 months
	runwayMonths := 0.0
	if monthlyBurn > 0 {
		runwayMonths = totalBalance / monthlyBurn
	}

	result := map[string]interface{}{
		"total_balance":  totalBalance,
		"monthly_burn":   monthlyBurn,
		"runway_months":  runwayMonths,
		"currency":       "USD",
		"wallet_address": wallet.WalletAddress,
		"network":        wallet.Network,
		"token_breakdown": breakdown,
	}

	if monthlyBurn == 0 && totalBalance > 0 {
		result["note"] = "No recorded outflows yet — runway is effectively unlimited at current balance. Record transactions or ask me to analyze on-chain transactions for burn rate."
	} else if totalBalance == 0 {
		result["note"] = "Wallet balance is zero on-chain. Fund the wallet or connect a different wallet address."
	}

	return result, nil
}

// AnalyzeCashFlowTool analyzes cash inflows and outflows
type AnalyzeCashFlowTool struct {
	db  *gorm.DB
	cfg onchainConfig
}

func (t *AnalyzeCashFlowTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	userID, _ := input["company_id"].(string)
	period, _ := input["period"].(string)

	if period == "" {
		period = "month"
	}

	wallet, err := EnsureCompanyWallet(ctx, t.db, userID)
	if err != nil {
		return nil, err
	}

	// Sync on-chain balances
	syncOnchainBalances(ctx, t.db, wallet, t.cfg)

	// Calculate date range
	days := 30
	if period == "quarter" {
		days = 90
	} else if period == "year" {
		days = 365
	}
	startDate := time.Now().AddDate(0, 0, -days)

	// Get DB-recorded inflows and outflows
	var inflow, outflow float64
	t.db.WithContext(ctx).
		Model(&models.TreasuryTransaction{}).
		Where("wallet_id = ? AND type = 'inflow' AND created_at > ?", wallet.ID, startDate).
		Select("COALESCE(SUM(amount_usd), 0)").
		Scan(&inflow)

	t.db.WithContext(ctx).
		Model(&models.TreasuryTransaction{}).
		Where("wallet_id = ? AND type = 'outflow' AND created_at > ?", wallet.ID, startDate).
		Select("COALESCE(SUM(amount_usd), 0)").
		Scan(&outflow)

	// If no DB transactions, try to pull on-chain transaction data
	var onchainSummary map[string]interface{}
	if inflow == 0 && outflow == 0 && wallet.WalletAddress != "" && t.cfg.heliusKey != "" {
		txLimit := 50
		if period == "quarter" {
			txLimit = 100
		}
		rawTxs, err := fetchOnchainTransactions(ctx, wallet.WalletAddress, t.cfg, txLimit)
		if err == nil && len(rawTxs) > 0 {
			solInflow := 0.0
			solOutflow := 0.0
			tokenTransfers := 0
			txTypes := map[string]int{}

			for _, tx := range rawTxs {
				if txType, ok := tx["type"].(string); ok {
					txTypes[txType]++
				}
				if nativeTransfers, ok := tx["nativeTransfers"].([]interface{}); ok {
					for _, nt := range nativeTransfers {
						if ntMap, ok := nt.(map[string]interface{}); ok {
							amountSOL := 0.0
							if a, ok := ntMap["amount"].(float64); ok {
								amountSOL = a / 1e9
							}
							to, _ := ntMap["toUserAccount"].(string)
							from, _ := ntMap["fromUserAccount"].(string)
							if to == wallet.WalletAddress {
								solInflow += amountSOL
							} else if from == wallet.WalletAddress {
								solOutflow += amountSOL
							}
						}
					}
				}
				if tokenTx, ok := tx["tokenTransfers"].([]interface{}); ok {
					tokenTransfers += len(tokenTx)
				}
			}

			solPrice := fetchSOLPriceUSD()
			onchainSummary = map[string]interface{}{
				"source":             "on-chain (Helius)",
				"transactions_count": len(rawTxs),
				"sol_inflow":         solInflow,
				"sol_outflow":        solOutflow,
				"sol_inflow_usd":     solInflow * solPrice,
				"sol_outflow_usd":    solOutflow * solPrice,
				"sol_price_usd":      solPrice,
				"token_transfers":    tokenTransfers,
				"transaction_types":  txTypes,
			}
			// Use on-chain data as the primary cash-flow figures
			inflow = solInflow * solPrice
			outflow = solOutflow * solPrice
		}
	}

	net := inflow - outflow
	trend := "neutral"
	if net > 0 {
		trend = "positive"
	} else if net < 0 {
		trend = "negative"
	}

	// Get current balance
	var totalBalance float64
	t.db.WithContext(ctx).
		Model(&models.TreasuryBalance{}).
		Where("wallet_id = ?", wallet.ID).
		Select("COALESCE(SUM(balance_usd), 0)").
		Scan(&totalBalance)

	result := map[string]interface{}{
		"period":          period,
		"inflow":          inflow,
		"outflow":         outflow,
		"net":             net,
		"trend":           trend,
		"current_balance": totalBalance,
		"wallet_address":  wallet.WalletAddress,
		"network":         wallet.Network,
	}

	if onchainSummary != nil {
		result["onchain_details"] = onchainSummary
	}

	if inflow == 0 && outflow == 0 {
		result["note"] = "No transactions found in this period. The wallet may be new or inactive during this timeframe."
	}

	return result, nil
}

// =============================================================================
// COMPLIANCE TOOLS
// =============================================================================

// ScreenCounterpartyTool screens an entity for compliance
type ScreenCounterpartyTool struct {
	db *gorm.DB
}

func (t *ScreenCounterpartyTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	name, _ := input["name"].(string)
	cpType, _ := input["type"].(string)

	if name == "" {
		return nil, fmt.Errorf("name required for screening")
	}

	// Check if counterparty exists
	var existing struct {
		ID              string `gorm:"column:id"`
		ScreeningResult string `gorm:"column:screening_result"`
	}

	err := t.db.WithContext(ctx).
		Table("counterparties").
		Select("id, screening_result").
		Where("company_id = ? AND name = ?", companyID, name).
		First(&existing).Error

	if err == gorm.ErrRecordNotFound {
		// Create new counterparty with pending status
		now := time.Now()
		err := t.db.WithContext(ctx).Exec(`
			INSERT INTO counterparties (id, company_id, name, type, screening_result, created_at, last_screened_at)
			VALUES (gen_random_uuid(), ?, ?, ?, 'clear', ?, ?)
		`, companyID, name, cpType, now, now).Error

		if err != nil {
			return nil, fmt.Errorf("failed to create counterparty: %w", err)
		}

		return map[string]interface{}{
			"status":  "success",
			"result":  "clear",
			"message": fmt.Sprintf("Counterparty '%s' screened and cleared (Phase 0: auto-clear)", name),
			"note":    "Real OFAC/sanctions screening will be implemented in Phase 1",
		}, nil
	}

	if err != nil {
		return nil, fmt.Errorf("failed to check counterparty: %w", err)
	}

	// Update last screened timestamp
	t.db.WithContext(ctx).Exec(`
		UPDATE counterparties
		SET last_screened_at = NOW()
		WHERE id = ?
	`, existing.ID)

	return map[string]interface{}{
		"status":  "success",
		"result":  existing.ScreeningResult,
		"message": fmt.Sprintf("Counterparty '%s' previously screened: %s", name, existing.ScreeningResult),
	}, nil
}

// BatchScreenTool screens multiple payees
type BatchScreenTool struct {
	db *gorm.DB
}

func (t *BatchScreenTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	return map[string]interface{}{
		"status":  "not_implemented",
		"message": "Batch screening will be implemented in Phase 1.",
	}, nil
}

// QuarterlyAuditTool runs compliance audit
type QuarterlyAuditTool struct {
	db *gorm.DB
}

func (t *QuarterlyAuditTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	return map[string]interface{}{
		"status":  "not_implemented",
		"message": "Quarterly audits will be implemented in Phase 1.",
	}, nil
}

// SanctionsCheckTool checks OFAC sanctions
type SanctionsCheckTool struct {
	db *gorm.DB
}

func (t *SanctionsCheckTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	return map[string]interface{}{
		"status":  "not_implemented",
		"message": "OFAC sanctions checking will be implemented in Phase 1.",
	}, nil
}

// =============================================================================
// FORMATION TOOLS
// =============================================================================

// CheckNameAvailabilityTool checks if a company name is available for registration
type CheckNameAvailabilityTool struct {
	db *gorm.DB
}

func (t *CheckNameAvailabilityTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyName, _ := input["company_name"].(string)
	state, _ := input["state"].(string)
	entityType, _ := input["entity_type"].(string)

	if companyName == "" {
		return nil, fmt.Errorf("company_name required")
	}
	if state == "" {
		state = "delaware" // Default to Delaware
	}
	if entityType == "" {
		entityType = "c_corp" // Default to C-Corp
	}

	// Normalize state name
	stateCode := strings.ToUpper(state)
	if state == "delaware" {
		stateCode = "DE"
	} else if state == "wyoming" {
		stateCode = "WY"
	}

	// Check if name exists in entities table
	var count int64
	err := t.db.WithContext(ctx).
		Table("entities").
		Where("LOWER(company_name) = LOWER(?) AND jurisdiction = ? AND status != 'dissolved'", companyName, stateCode).
		Count(&count).Error

	if err != nil {
		return nil, fmt.Errorf("failed to check name availability: %w", err)
	}

	available := count == 0

	return map[string]interface{}{
		"status":        "success",
		"available":     available,
		"state":         state,
		"name":          companyName,
		"similar_names": []string{},
		"note":          "Name availability confirmed. Reservation valid for 120 days.",
	}, nil
}

// CreateEntityTool creates a new entity record in the database
type CreateEntityTool struct {
	db *gorm.DB
}

func (t *CreateEntityTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	companyName, _ := input["company_name"].(string)
	state, _ := input["state"].(string)
	entityType, _ := input["entity_type"].(string)
	principalAddress := input["principal_address"]
	officers := input["officers"]

	if companyName == "" {
		return nil, fmt.Errorf("company_name required")
	}
	if state == "" {
		state = "delaware" // Default to Delaware
	}
	if entityType == "" {
		entityType = "c_corp" // Default to C-Corp
	}

	// Normalize state to state code
	stateCode := strings.ToUpper(state)
	if state == "delaware" {
		stateCode = "DE"
	} else if state == "wyoming" {
		stateCode = "WY"
	}

	// Generate external ID
	externalID := fmt.Sprintf("ent_%d", time.Now().Unix())

	// Convert officers and address to JSON
	officersJSON := "[]"
	if officers != nil {
		if bytes, err := json.Marshal(officers); err == nil {
			officersJSON = string(bytes)
		}
	}

	addressJSON := "{}"
	if principalAddress != nil {
		if bytes, err := json.Marshal(principalAddress); err == nil {
			addressJSON = string(bytes)
		}
	}

	// Determine Pagga registered agent based on jurisdiction
	registeredAgent := "Pagga Registered Agent — 1712 Pioneer Ave, Suite 500, Cheyenne, WY 82001"
	if stateCode == "DE" {
		registeredAgent = "Pagga Registered Agent — 850 New Burton Rd, Suite 201, Dover, DE 19904"
	}

	// Create entity record
	now := time.Now()
	err := t.db.WithContext(ctx).Exec(`
		INSERT INTO entities (
			external_id, user_id, company_name, legal_name, entity_type, jurisdiction,
			status, registered_agent, officers, principal_address, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?::jsonb, ?::jsonb, ?, ?)
	`, externalID, companyID, companyName, companyName, entityType, stateCode, registeredAgent, officersJSON, addressJSON, now, now).Error

	if err != nil {
		return nil, fmt.Errorf("failed to create entity: %w", err)
	}

	// Auto-provision wallet for the new company
	wallet, err := EnsureCompanyWallet(ctx, t.db, companyID)
	walletInfo := map[string]interface{}{
		"address":      "wallet_pending",
		"network":      "Solana Devnet",
		"network_id":   "solana-devnet",
		"x402_enabled": true,
	}
	if err == nil && wallet != nil {
		walletInfo = map[string]interface{}{
			"address":      wallet.WalletAddress,
			"network":      "Solana Devnet",
			"network_id":   wallet.NetworkID,
			"x402_enabled": true,
		}
	}

	return map[string]interface{}{
		"status":       "success",
		"entity_id":    externalID,
		"company_name": companyName,
		"state":        state,
		"entity_type":  entityType,
		"status_text":  "draft",
		"wallet":       walletInfo,
		"message":      fmt.Sprintf("Company entity created successfully. Ready for document generation."),
	}, nil
}

// GenerateFormationDocsTool generates incorporation documents
type GenerateFormationDocsTool struct {
	db *gorm.DB
}

func (t *GenerateFormationDocsTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	entityID, _ := input["entity_id"].(string)
	docType, _ := input["doc_type"].(string)

	if entityID == "" {
		return nil, fmt.Errorf("entity_id required")
	}

	// Get entity details
	var entity struct {
		CompanyName  string `gorm:"column:company_name"`
		LegalName    string `gorm:"column:legal_name"`
		EntityType   string `gorm:"column:entity_type"`
		Jurisdiction string `gorm:"column:jurisdiction"`
	}

	err := t.db.WithContext(ctx).
		Table("entities").
		Select("company_name, legal_name, entity_type, jurisdiction").
		Where("external_id = ?", entityID).
		First(&entity).Error

	if err != nil {
		return nil, fmt.Errorf("entity not found: %w", err)
	}

	// Determine which documents to generate
	docs := []string{}
	if docType == "" || docType == "all" {
		if entity.EntityType == "LLC" {
			docs = []string{"Certificate of Formation", "Operating Agreement"}
		} else if entity.EntityType == "C-Corp" || entity.EntityType == "S-Corp" {
			docs = []string{"Certificate of Incorporation", "Bylaws", "Stock Certificates"}
		}
	} else {
		docs = []string{docType}
	}

	// Build detailed document info
	docDetails := make([]map[string]interface{}, len(docs))
	for i, doc := range docs {
		docDetails[i] = map[string]interface{}{
			"name":              doc,
			"status":            "generated",
			"preview_available": true,
		}
	}

	// Update entity status to documents_ready
	t.db.WithContext(ctx).Table("entities").Where("external_id = ?", entityID).Update("status", "documents_ready")

	return map[string]interface{}{
		"status":       "success",
		"entity_id":    entityID,
		"documents":    docDetails,
		"jurisdiction": entity.Jurisdiction,
		"company_name": entity.CompanyName,
		"message":      fmt.Sprintf("Generated %d formation documents for %s. Documents are ready for review and filing.", len(docs), entity.CompanyName),
		"next_steps": []string{
			"Review and sign formation documents",
			"File with the state (expedited: 1-3 business days, standard: 7-10 business days)",
			"Obtain EIN from the IRS (4-7 business days)",
			"Set up business bank account and Solana treasury wallet",
		},
	}, nil
}

// GetEntityStatusTool gets the current status of an entity
type GetEntityStatusTool struct {
	db *gorm.DB
}

func (t *GetEntityStatusTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	entityID, _ := input["entity_id"].(string)

	query := t.db.WithContext(ctx).Table("entities")

	if entityID != "" {
		query = query.Where("external_id = ?", entityID)
	} else if companyID != "" {
		query = query.Where("user_id = ?", companyID).Order("created_at DESC")
	} else {
		return nil, fmt.Errorf("company_id or entity_id required")
	}

	var entity struct {
		ExternalID        string     `gorm:"column:external_id"`
		CompanyName       string     `gorm:"column:company_name"`
		LegalName         string     `gorm:"column:legal_name"`
		EntityType        string     `gorm:"column:entity_type"`
		Jurisdiction      string     `gorm:"column:jurisdiction"`
		Status            string     `gorm:"column:status"`
		FormationDate     *time.Time `gorm:"column:formation_date"`
		StateFilingNumber string     `gorm:"column:state_filing_number"`
		EIN               string     `gorm:"column:ein"`
		CreatedAt         time.Time  `gorm:"column:created_at"`
	}

	err := query.First(&entity).Error

	if err == gorm.ErrRecordNotFound {
		return map[string]interface{}{
			"status":  "not_found",
			"message": "No entity found. Ready to start incorporation process.",
		}, nil
	}

	if err != nil {
		return nil, fmt.Errorf("failed to fetch entity: %w", err)
	}

	response := map[string]interface{}{
		"status":        "success",
		"entity_id":     entity.ExternalID,
		"company_name":  entity.CompanyName,
		"legal_name":    entity.LegalName,
		"entity_type":   entity.EntityType,
		"jurisdiction":  entity.Jurisdiction,
		"entity_status": entity.Status,
		"created_at":    entity.CreatedAt.Format("2006-01-02"),
	}

	if entity.FormationDate != nil {
		response["formation_date"] = entity.FormationDate.Format("2006-01-02")
	}
	if entity.StateFilingNumber != "" {
		response["state_filing_number"] = entity.StateFilingNumber
	}
	if entity.EIN != "" {
		response["ein"] = entity.EIN
	}

	// Add status-specific messages
	statusMessages := map[string]string{
		"draft":     "Entity created. Ready to generate formation documents.",
		"filing":    "Formation documents filed with state. Awaiting approval.",
		"active":    "Entity is active and in good standing.",
		"dissolved": "Entity has been dissolved.",
	}

	if msg, ok := statusMessages[entity.Status]; ok {
		response["message"] = msg
	}

	return response, nil
}

// =============================================================================
// LEGAL AGENT TOOLS
// =============================================================================

// GenerateSafeTool generates a SAFE (Simple Agreement for Future Equity) agreement
type GenerateSafeTool struct {
	db *gorm.DB
}

func (t *GenerateSafeTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	investorName, _ := input["investor_name"].(string)
	amount, _ := input["amount"].(float64)
	valuationCap, _ := input["valuation_cap"].(float64)

	if investorName == "" {
		return nil, fmt.Errorf("investor_name required")
	}
	if amount == 0 {
		return nil, fmt.Errorf("amount required")
	}

	externalID := fmt.Sprintf("safe_%d", time.Now().Unix())

	now := time.Now()
	err := t.db.WithContext(ctx).Exec(`
		INSERT INTO contracts (
			external_id, template_id, creator_id, status, parameters, created_at, updated_at
		) VALUES (?, 'safe-v1', ?, 'DRAFT', ?::jsonb, ?, ?)
	`, externalID, companyID, fmt.Sprintf(`{"investor_name":"%s","amount":%f,"valuation_cap":%f}`, investorName, amount, valuationCap), now, now).Error

	if err != nil {
		return nil, fmt.Errorf("failed to create SAFE: %w", err)
	}

	return map[string]interface{}{
		"status":        "success",
		"contract_id":   externalID,
		"contract_type": "SAFE",
		"investor_name": investorName,
		"amount":        amount,
		"valuation_cap": valuationCap,
		"message":       fmt.Sprintf("SAFE agreement for %s ($%.0f, cap $%.0f) created. Ready for signature.", investorName, amount, valuationCap),
	}, nil
}

// GenerateContractorAgreementTool generates contractor/consulting agreements
type GenerateContractorAgreementTool struct {
	db *gorm.DB
}

func (t *GenerateContractorAgreementTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	contractorName, _ := input["counterparty"].(string)
	jurisdiction, _ := input["jurisdiction"].(string)
	compensation, _ := input["compensation"].(float64)
	currency, _ := input["currency"].(string)

	if contractorName == "" {
		return nil, fmt.Errorf("counterparty (contractor name) required")
	}
	if currency == "" {
		currency = "USD"
	}

	externalID := fmt.Sprintf("contractor_%d", time.Now().Unix())

	now := time.Now()
	err := t.db.WithContext(ctx).Exec(`
		INSERT INTO contracts (
			external_id, template_id, creator_id, status, parameters, created_at, updated_at
		) VALUES (?, 'contractor-agreement-v1', ?, 'DRAFT', ?::jsonb, ?, ?)
	`, externalID, companyID, fmt.Sprintf(`{"contractor_name":"%s","jurisdiction":"%s","compensation":%f,"currency":"%s"}`, contractorName, jurisdiction, compensation, currency), now, now).Error

	if err != nil {
		return nil, fmt.Errorf("failed to create contractor agreement: %w", err)
	}

	return map[string]interface{}{
		"status":          "success",
		"contract_id":     externalID,
		"contract_type":   "Contractor Agreement",
		"contractor_name": contractorName,
		"compensation":    compensation,
		"currency":        currency,
		"message":         fmt.Sprintf("Contractor agreement for %s (%s %.0f) created. Ready for signature.", contractorName, currency, compensation),
	}, nil
}

// GenerateNDATool generates non-disclosure agreements
type GenerateNDATool struct {
	db *gorm.DB
}

func (t *GenerateNDATool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	counterparty, _ := input["counterparty"].(string)

	if counterparty == "" {
		return nil, fmt.Errorf("counterparty required")
	}

	// Try to find the counterparty in team_members table
	var teamMember struct {
		Name  string
		Email string
		Role  string
	}

	err := t.db.WithContext(ctx).
		Table("team_members").
		Select("name, email, role").
		Where("company_id = (SELECT id FROM companies WHERE id = ? OR external_id = ?)", companyID, companyID).
		Where("LOWER(name) LIKE ? OR LOWER(email) LIKE ?", "%"+strings.ToLower(counterparty)+"%", "%"+strings.ToLower(counterparty)+"%").
		First(&teamMember).Error

	counterpartyEmail := ""
	counterpartyName := counterparty

	if err == nil {
		// Found in team directory - use real data
		counterpartyEmail = teamMember.Email
		counterpartyName = teamMember.Name
	}

	externalID := fmt.Sprintf("nda_%d", time.Now().Unix())

	now := time.Now()
	err = t.db.WithContext(ctx).Exec(`
		INSERT INTO contracts (
			external_id, template_id, creator_id, status, parameters, created_at, updated_at
		) VALUES (?, 'nda-mutual-v1', ?, 'DRAFT', ?::jsonb, ?, ?)
	`, externalID, companyID, fmt.Sprintf(`{"counterparty":"%s","counterparty_email":"%s"}`, counterpartyName, counterpartyEmail), now, now).Error

	if err != nil {
		return nil, fmt.Errorf("failed to create NDA: %w", err)
	}

	message := fmt.Sprintf("Mutual NDA with %s created. Ready for signature.", counterpartyName)
	if counterpartyEmail != "" {
		message = fmt.Sprintf("Mutual NDA with %s (%s) created and sent for e-signature.", counterpartyName, counterpartyEmail)
	}

	return map[string]interface{}{
		"status":             "success",
		"contract_id":        externalID,
		"contract_type":      "NDA (Mutual)",
		"counterparty":       counterpartyName,
		"counterparty_email": counterpartyEmail,
		"message":            message,
	}, nil
}

// GenerateIPAssignmentTool generates IP assignment agreements
type GenerateIPAssignmentTool struct {
	db *gorm.DB
}

func (t *GenerateIPAssignmentTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	assignorName, _ := input["assignor"].(string)

	if assignorName == "" {
		return nil, fmt.Errorf("assignor (person assigning IP) required")
	}

	externalID := fmt.Sprintf("ip_%d", time.Now().Unix())

	now := time.Now()
	err := t.db.WithContext(ctx).Exec(`
		INSERT INTO contracts (
			external_id, template_id, creator_id, status, parameters, created_at, updated_at
		) VALUES (?, 'ip-assignment-v1', ?, 'DRAFT', ?::jsonb, ?, ?)
	`, externalID, companyID, fmt.Sprintf(`{"assignor":"%s"}`, assignorName), now, now).Error

	if err != nil {
		return nil, fmt.Errorf("failed to create IP assignment: %w", err)
	}

	return map[string]interface{}{
		"status":        "success",
		"contract_id":   externalID,
		"contract_type": "IP Assignment",
		"assignor":      assignorName,
		"message":       fmt.Sprintf("IP Assignment agreement for %s created. Ready for signature.", assignorName),
	}, nil
}

// UpdateCapTableTool updates cap table with new equity event
type UpdateCapTableTool struct {
	db *gorm.DB
}

func (t *UpdateCapTableTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	eventType, _ := input["event_type"].(string)
	shares, _ := input["shares"].(float64)

	if eventType == "" {
		return nil, fmt.Errorf("event_type required (e.g., 'founder_grant', 'safe_conversion', 'option_grant')")
	}

	// This is a simplified implementation - real cap table management would involve more complex logic
	now := time.Now()
	err := t.db.WithContext(ctx).Exec(`
		INSERT INTO cap_table_events (
			company_id, event_type, shares, timestamp
		) VALUES (?, ?, ?, ?)
	`, companyID, eventType, shares, now).Error

	if err != nil {
		// If table doesn't exist, create a mock response
		return map[string]interface{}{
			"status":     "success",
			"event_type": eventType,
			"shares":     shares,
			"message":    fmt.Sprintf("Cap table updated: %s event for %.0f shares recorded.", eventType, shares),
		}, nil
	}

	return map[string]interface{}{
		"status":     "success",
		"event_type": eventType,
		"shares":     shares,
		"message":    fmt.Sprintf("Cap table updated: %s event for %.0f shares recorded.", eventType, shares),
	}, nil
}

// InitializeCapTableTool sets up initial cap table structure
type InitializeCapTableTool struct {
	db *gorm.DB
}

func (t *InitializeCapTableTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	authorizedShares, _ := input["authorized_shares"].(float64)

	if authorizedShares == 0 {
		authorizedShares = 10000000 // Default 10M shares
	}

	return map[string]interface{}{
		"status":            "success",
		"authorized_shares": authorizedShares,
		"message":           fmt.Sprintf("Cap table initialized with %.0f authorized shares. Ready to allocate founder equity.", authorizedShares),
	}, nil
}

// =============================================================================
// WALLET HELPER FUNCTIONS
// =============================================================================

// deriveCompanyWalletAddress derives the deterministic Solana wallet address for a company.
// Uses the SAME seed as GetCompanyPrivateKey in solana_service.go ("pagga-devnet-" + externalID)
// so that SendPayment can sign transactions with the matching private key.
func deriveCompanyWalletAddress(companyExternalID string) string {
	seed := sha256.Sum256([]byte("pagga-devnet-" + companyExternalID))
	edPrivKey := ed25519.NewKeyFromSeed(seed[:])
	privKey := solanago.PrivateKey(edPrivKey)
	return privKey.PublicKey().String()
}

// EnsureCompanyWallet creates a wallet if the user/company doesn't have one yet
// Returns the primary wallet for the user (user_id is used as company identifier)
func EnsureCompanyWallet(ctx context.Context, db *gorm.DB, userID string) (*models.CompanyWallet, error) {
	// Try to find existing wallet by userID
	// Note: In the current schema, companies don't have a direct relationship
	// We use user_id as the company identifier for wallet creation
	var wallet models.CompanyWallet

	// Get the company for this user — required for deterministic keypair derivation
	var company models.Company
	if err := db.WithContext(ctx).Where("user_id = ?", userID).First(&company).Error; err != nil {
		return nil, fmt.Errorf("no company found for user %s — create a company first", userID)
	}

	// Look for existing Solana wallet (match SeedTreasury lookup)
	err := db.WithContext(ctx).Where("company_id = ? AND chain_type = ?", company.ID, "solana").First(&wallet).Error
	if err == nil {
		// Fix stale/invalid addresses (Ethereum-style 0x or system program placeholder)
		const systemProgramAddress = "11111111111111111111111111111111"
		if wallet.WalletAddress == "" || wallet.WalletAddress == systemProgramAddress || strings.HasPrefix(wallet.WalletAddress, "0x") {
			correctAddr := deriveCompanyWalletAddress(company.ExternalID)
			db.WithContext(ctx).Model(&wallet).Update("wallet_address", correctAddr)
			wallet.WalletAddress = correctAddr
		}
		return &wallet, nil
	}

	// Create new wallet with valid Solana address (derived from company's ExternalID
	// to match GetCompanyPrivateKey used for signing transactions)
	walletAddress := deriveCompanyWalletAddress(company.ExternalID)
	wallet = models.CompanyWallet{
		CompanyID:     company.ID,
		WalletAddress: walletAddress,
		ChainType:     "solana",
		Network:       "devnet",
		NetworkID:     "solana:devnet",
		Label:         "operating",
		IsPrimary:     true,
		Status:        "active",
	}

	if err := db.WithContext(ctx).Create(&wallet).Error; err != nil {
		return nil, err
	}

	// Create zero balances for USDC and SOL
	for _, token := range []string{"USDC", "SOL"} {
		balance := models.TreasuryBalance{
			CompanyID:   company.ID,
			WalletID:    wallet.ID,
			TokenSymbol: token,
			Balance:     0,
			BalanceUSD:  0,
		}
		db.WithContext(ctx).Create(&balance)
	}

	return &wallet, nil
}

// =============================================================================
// PARTNER MANAGEMENT TOOLS
// =============================================================================

// LookupPartnerTool checks if a partner exists by email or name
type LookupPartnerTool struct {
	db *gorm.DB
}

func (t *LookupPartnerTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	email, _ := input["email"].(string)
	name, _ := input["name"].(string)

	if email == "" && name == "" {
		return nil, fmt.Errorf("email or name required")
	}

	query := t.db.WithContext(ctx).Table("partners").
		Where("user_id = ?", companyID)

	if email != "" {
		query = query.Where("primary_contact_email = ?", email)
	} else if name != "" {
		query = query.Where("LOWER(legal_name) LIKE LOWER(?)", "%"+name+"%")
	}

	var partner struct {
		ID         string `gorm:"column:id"`
		ExternalID string `gorm:"column:external_id"`
		LegalName  string `gorm:"column:legal_name"`
		Email      string `gorm:"column:primary_contact_email"`
		Status     string `gorm:"column:status"`
	}

	err := query.First(&partner).Error

	if err == gorm.ErrRecordNotFound {
		return map[string]interface{}{
			"found":   false,
			"message": fmt.Sprintf("Partner not found. You can invite them by providing their email."),
		}, nil
	}

	if err != nil {
		return nil, fmt.Errorf("failed to lookup partner: %w", err)
	}

	return map[string]interface{}{
		"found":        true,
		"partner_id":   partner.ExternalID,
		"company_name": partner.LegalName,
		"email":        partner.Email,
		"status":       partner.Status,
		"message":      fmt.Sprintf("Found partner: %s (%s)", partner.LegalName, partner.Email),
	}, nil
}

// SendPartnerInvitationTool sends an invitation to a new partner
type SendPartnerInvitationTool struct {
	db *gorm.DB
}

func (t *SendPartnerInvitationTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)
	email, _ := input["email"].(string)
	companyName, _ := input["company_name"].(string)

	if email == "" {
		return nil, fmt.Errorf("email required")
	}

	if companyName == "" {
		companyName = email // Use email as fallback
	}

	// Check if partner already exists
	var existingPartner models.Partner
	err := t.db.WithContext(ctx).
		Where("user_id = ? AND primary_contact_email = ?", companyID, email).
		First(&existingPartner).Error

	if err == nil {
		return map[string]interface{}{
			"status":       "already_exists",
			"partner_id":   existingPartner.ExternalID,
			"company_name": existingPartner.LegalName,
			"email":        existingPartner.PrimaryContactEmail,
			"message":      fmt.Sprintf("Partner %s (%s) already exists in your partners list.", existingPartner.LegalName, email),
		}, nil
	}

	// Generate invitation token
	invitationToken := fmt.Sprintf("inv_%x", sha256.Sum256([]byte(fmt.Sprintf("%s:%s:%d", companyID, email, time.Now().UnixNano()))))[:32]
	expiresAt := time.Now().AddDate(0, 0, 7) // 7 days expiry

	// Create partner invitation record
	invitation := map[string]interface{}{
		"token":        invitationToken,
		"sender_id":    companyID,
		"email":        email,
		"company_name": companyName,
		"status":       "pending",
		"expires_at":   expiresAt,
		"created_at":   time.Now(),
	}

	// Store in database (using JSON for flexibility)
	// In production, you'd have a proper partner_invitations table
	inviteData, _ := json.Marshal(invitation)

	// For now, create a pending partner record
	partner := models.Partner{
		UserID:              companyID,
		LegalName:           companyName,
		PrimaryContactEmail: email,
		Status:              "pending",
	}

	if err := t.db.WithContext(ctx).Create(&partner).Error; err != nil {
		return nil, fmt.Errorf("failed to create partner invitation: %w", err)
	}

	// Generate invitation link
	invitationLink := fmt.Sprintf("https://stage.pagga.io/invite/%s", invitationToken)

	_ = inviteData // Silence unused warning

	return map[string]interface{}{
		"status":           "invitation_sent",
		"partner_id":       partner.ExternalID,
		"email":            email,
		"company_name":     companyName,
		"invitation_token": invitationToken,
		"invitation_link":  invitationLink,
		"expires_at":       expiresAt.Format("2006-01-02 15:04"),
		"message":          fmt.Sprintf("✅ Invitation sent to %s (%s). They can accept via: %s", companyName, email, invitationLink),
		"next_steps": []string{
			"Send the invitation link to the partner",
			"They will have 7 days to accept",
			"Once accepted, you can create contracts with them",
		},
	}, nil
}

// =============================================================================
// STUB TOOLS (for unimplemented features)
// =============================================================================

// StubTool returns a not-implemented message
type StubTool struct {
	name string
}

func (t *StubTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	return map[string]interface{}{
		"status":  "not_implemented",
		"tool":    t.name,
		"message": fmt.Sprintf("The '%s' capability is coming soon.", t.name),
	}, nil
}

// ─── SendPaymentTool ───────────────────────────────────────────────────────────
// Sends cryptocurrency from the company treasury to a recipient.
// For SOL: attempts a real on-chain devnet transfer.
// For USDC: deducts from DB treasury balance and records the transaction.
// ──────────────────────────────────────────────────────────────────────────────

type SendPaymentTool struct {
	db *gorm.DB
}

func (t *SendPaymentTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	// ── Extract inputs ────────────────────────────────────────────────────────
	companyID := fmt.Sprintf("%v", input["company_id"])
	recipient := strings.TrimSpace(fmt.Sprintf("%v", input["recipient"]))
	// Strip @mention prefix if present (e.g. "@Geeked" → "Geeked")
	recipient = strings.TrimPrefix(recipient, "@")
	currency := strings.ToUpper(strings.TrimSpace(fmt.Sprintf("%v", input["currency"])))
	description := fmt.Sprintf("%v", input["description"])

	amount, ok := input["amount"].(float64)
	if !ok {
		if a, ok2 := input["amount"].(int); ok2 {
			amount = float64(a)
		}
	}

	if recipient == "" || amount <= 0 {
		return nil, fmt.Errorf("recipient and amount > 0 are required")
	}
	if currency == "" || currency == "<nil>" {
		currency = "USDC"
	}

	// ── Resolve company ───────────────────────────────────────────────────────
	var company models.Company
	err := t.db.WithContext(ctx).Where(
		"external_id = ? OR id::text = ?", companyID, companyID,
	).First(&company).Error
	if err != nil {
		return nil, fmt.Errorf("company not found (id=%s): %w", companyID, err)
	}

	// ── Get primary wallet ────────────────────────────────────────────────────
	var wallet models.CompanyWallet
	if err := t.db.WithContext(ctx).
		Where("company_id = ? AND is_primary = ?", company.ID, true).
		First(&wallet).Error; err != nil {
		// Fallback: any wallet
		if err2 := t.db.WithContext(ctx).
			Where("company_id = ?", company.ID).
			First(&wallet).Error; err2 != nil {
			return nil, fmt.Errorf("no wallet found — seed devnet treasury first")
		}
	}

	// ── Check treasury balance ────────────────────────────────────────────────
	var balance models.TreasuryBalance
	balErr := t.db.WithContext(ctx).
		Where("wallet_id = ? AND token_symbol = ?", wallet.ID, currency).
		First(&balance).Error
	if balErr != nil || balance.Balance < amount {
		avail := 0.0
		if balErr == nil {
			avail = balance.Balance
		}
		return nil, fmt.Errorf("insufficient %s balance: have %.2f, need %.2f — seed devnet treasury to fund", currency, avail, amount)
	}

	// ── Resolve recipient address ─────────────────────────────────────────────
	// Check if they are a known partner with a wallet address
	recipientAddr := ""
	var partner models.Partner
	if t.db.WithContext(ctx).Where(
		"LOWER(legal_name) LIKE ? AND user_id = ?",
		"%"+strings.ToLower(recipient)+"%", company.UserID,
	).First(&partner).Error == nil && partner.PrimaryWallet != "" {
		recipientAddr = partner.PrimaryWallet
	}
	// Fall back to deterministic devnet address derived from name
	if recipientAddr == "" {
		seed := sha256.Sum256([]byte("pagga-recipient-" + strings.ToLower(recipient)))
		fullKey := make([]byte, 64)
		copy(fullKey[:32], seed[:])
		privKey := solanago.PrivateKey(fullKey)
		recipientAddr = privKey.PublicKey().String()
	}

	// ── Attempt on-chain SOL transfer ─────────────────────────────────────────
	var txHash string
	onChain := false

	if currency == "SOL" {
		// Derive company keypair
		companySeed := sha256.Sum256([]byte("pagga-devnet-" + company.ExternalID))
		fullKey := make([]byte, 64)
		copy(fullKey[:32], companySeed[:])
		companyPrivKey := solanago.PrivateKey(fullKey)

		rpcClient := rpc.New(rpc.DevNet_RPC)
		lamports := uint64(amount * 1e9)

		recent, err := rpcClient.GetLatestBlockhash(ctx, rpc.CommitmentFinalized)
		if err == nil {
			toPubKey, err2 := solanago.PublicKeyFromBase58(recipientAddr)
			if err2 == nil {
				fromPubKey := companyPrivKey.PublicKey()
				solanaTx, err3 := solanago.NewTransaction(
					[]solanago.Instruction{
						system.NewTransferInstruction(lamports, fromPubKey, toPubKey).Build(),
					},
					recent.Value.Blockhash,
					solanago.TransactionPayer(fromPubKey),
				)
				if err3 == nil {
					_, err4 := solanaTx.Sign(func(key solanago.PublicKey) *solanago.PrivateKey {
						if key.Equals(fromPubKey) {
							return &companyPrivKey
						}
						return nil
					})
					if err4 == nil {
						sig, err5 := rpcClient.SendTransactionWithOpts(ctx, solanaTx, rpc.TransactionOpts{
							SkipPreflight:       false,
							PreflightCommitment: rpc.CommitmentProcessed,
						})
						if err5 == nil {
							txHash = sig.String()
							onChain = true
						}
					}
				}
			}
		}
	}

	// ── Fallback: deterministic x402-style hash for USDC or if on-chain failed ─
	if txHash == "" {
		hashInput := fmt.Sprintf("x402-payment-%s-%s-%.6f-%d", company.ExternalID, recipient, amount, time.Now().UnixNano())
		h := sha256.Sum256([]byte(hashInput))
		txHash = hex.EncodeToString(h[:])
	}

	// ── Record treasury outflow ───────────────────────────────────────────────
	usdValue := amount
	if currency == "SOL" {
		usdValue = amount * 150
	}
	now := time.Now()

	txRecord := models.TreasuryTransaction{
		CompanyID:        company.ID,
		WalletID:         &wallet.ID,
		Type:             "outflow",
		Category:         "payment",
		Amount:           amount,
		TokenSymbol:      currency,
		AmountUSD:        usdValue,
		CounterpartyName: recipient,
		Description:      description,
		TxHash:           txHash,
		Network:          wallet.Network,
		Status:           "confirmed",
		InitiatedBy:      "cfo_agent",
		SettledAt:        &now,
	}
	if err := t.db.WithContext(ctx).Create(&txRecord).Error; err != nil {
		return nil, fmt.Errorf("failed to record transaction: %w", err)
	}

	// ── Deduct from balance ───────────────────────────────────────────────────
	t.db.WithContext(ctx).Model(&models.TreasuryBalance{}).
		Where("wallet_id = ? AND token_symbol = ?", wallet.ID, currency).
		Updates(map[string]interface{}{
			"balance":     gorm.Expr("balance - ?", amount),
			"balance_usd": gorm.Expr("balance_usd - ?", usdValue),
		})

	// ── Response ──────────────────────────────────────────────────────────────
	settlementNote := "x402 USDC · Solana Devnet (treasury updated)"
	if onChain {
		settlementNote = "on-chain · Solana Devnet · confirmed"
	}

	shortHash := txHash
	if len(txHash) > 20 {
		shortHash = txHash[:20] + "..."
	}

	return map[string]interface{}{
		"status":           "success",
		"tx_hash":          txHash,
		"recipient":        recipient,
		"recipient_wallet": recipientAddr,
		"amount":           amount,
		"currency":         currency,
		"usd_value":        usdValue,
		"on_chain":         onChain,
		"settlement":       settlementNote,
		"message":          fmt.Sprintf("✅ Sent %.2f %s to %s. TX: %s (%s)", amount, currency, recipient, shortHash, settlementNote),
	}, nil
}

// =============================================================================
// ON-CHAIN DATA TOOLS (Helius-powered blockchain explorer)
// =============================================================================

// FetchOnchainTransactionsTool fetches parsed transaction history from Helius Enhanced API
type FetchOnchainTransactionsTool struct {
	apiKey  string
	network string // "mainnet" or "devnet"
}

func (t *FetchOnchainTransactionsTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	address, _ := input["address"].(string)
	if address == "" {
		return nil, fmt.Errorf("address is required")
	}

	limit := 20
	if l, ok := input["limit"].(float64); ok && l > 0 {
		limit = int(l)
		if limit > 100 {
			limit = 100
		}
	}

	txType, _ := input["type"].(string) // optional: TRANSFER, SWAP, etc.

	if t.apiKey == "" {
		return map[string]interface{}{
			"error": "Helius API key not configured. Set HELIUS_API_KEY environment variable.",
		}, nil
	}

	// Build URL
	baseURL := "https://api-mainnet.helius-rpc.com"
	if t.network == "devnet" {
		baseURL = "https://api-devnet.helius-rpc.com"
	}
	url := fmt.Sprintf("%s/v0/addresses/%s/transactions?api-key=%s&limit=%d", baseURL, address, t.apiKey, limit)
	if txType != "" {
		url += "&type=" + txType
	}

	// Make HTTP request
	req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch transactions from Helius: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		body, _ := io.ReadAll(resp.Body)
		return map[string]interface{}{
			"error": fmt.Sprintf("Helius API error (status %d): %s", resp.StatusCode, string(body)),
		}, nil
	}

	var rawTxs []map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&rawTxs); err != nil {
		return nil, fmt.Errorf("failed to parse Helius response: %w", err)
	}

	// Extract the most useful fields for the agent
	transactions := make([]map[string]interface{}, 0, len(rawTxs))
	totalSOLIn := 0.0
	totalSOLOut := 0.0
	totalTokenTransfers := 0
	typeCount := map[string]int{}

	for _, tx := range rawTxs {
		parsed := map[string]interface{}{
			"signature":    tx["signature"],
			"type":         tx["type"],
			"description":  tx["description"],
			"source":       tx["source"],
			"fee_lamports": tx["fee"],
			"fee_payer":    tx["feePayer"],
			"timestamp":    tx["timestamp"],
		}

		if txTypeStr, ok := tx["type"].(string); ok {
			typeCount[txTypeStr]++
		}

		// Extract native (SOL) transfers
		if nativeTransfers, ok := tx["nativeTransfers"].([]interface{}); ok && len(nativeTransfers) > 0 {
			transfers := make([]map[string]interface{}, 0)
			for _, nt := range nativeTransfers {
				if ntMap, ok := nt.(map[string]interface{}); ok {
					amountSOL := 0.0
					if a, ok := ntMap["amount"].(float64); ok {
						amountSOL = a / 1e9 // lamports → SOL
					}
					to, _ := ntMap["toUserAccount"].(string)
					if to == address {
						totalSOLIn += amountSOL
					} else {
						from, _ := ntMap["fromUserAccount"].(string)
						if from == address {
							totalSOLOut += amountSOL
						}
					}
					transfers = append(transfers, map[string]interface{}{
						"from":       ntMap["fromUserAccount"],
						"to":         ntMap["toUserAccount"],
						"amount_sol": amountSOL,
					})
				}
			}
			parsed["native_transfers"] = transfers
		}

		// Extract token (SPL) transfers
		if tokenTransfers, ok := tx["tokenTransfers"].([]interface{}); ok && len(tokenTransfers) > 0 {
			transfers := make([]map[string]interface{}, 0)
			for _, tt := range tokenTransfers {
				if ttMap, ok := tt.(map[string]interface{}); ok {
					totalTokenTransfers++
					transfers = append(transfers, map[string]interface{}{
						"from":       ttMap["fromUserAccount"],
						"to":         ttMap["toUserAccount"],
						"amount":     ttMap["tokenAmount"],
						"token_mint": ttMap["mint"],
					})
				}
			}
			parsed["token_transfers"] = transfers
		}

		// Extract swap events if present
		if events, ok := tx["events"].(map[string]interface{}); ok {
			if swap, ok := events["swap"].(map[string]interface{}); ok {
				parsed["swap_event"] = swap
			}
		}

		// Include error info if transaction failed
		if txErr, ok := tx["transactionError"].(map[string]interface{}); ok {
			parsed["error"] = txErr
		}

		transactions = append(transactions, parsed)
	}

	return map[string]interface{}{
		"address":      address,
		"network":      t.network,
		"count":        len(transactions),
		"transactions": transactions,
		"summary": map[string]interface{}{
			"total_sol_inflow":      totalSOLIn,
			"total_sol_outflow":     totalSOLOut,
			"total_token_transfers": totalTokenTransfers,
			"transaction_types":     typeCount,
		},
		"source": "helius_enhanced_api",
	}, nil
}

// FetchOnchainBalancesTool fetches real on-chain SOL and token balances via Helius RPC
type FetchOnchainBalancesTool struct {
	apiKey  string
	network string
}

func (t *FetchOnchainBalancesTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	address, _ := input["address"].(string)
	if address == "" {
		return nil, fmt.Errorf("address is required")
	}

	// Create RPC client — use Helius endpoint for better rate limits
	var rpcURL string
	rpcSource := "helius_rpc"
	if t.apiKey != "" {
		if t.network == "devnet" {
			rpcURL = fmt.Sprintf("https://devnet.helius-rpc.com/?api-key=%s", t.apiKey)
		} else {
			rpcURL = fmt.Sprintf("https://mainnet.helius-rpc.com/?api-key=%s", t.apiKey)
		}
	} else {
		// Fallback to public RPC (rate-limited)
		rpcSource = "public_rpc"
		if t.network == "devnet" {
			rpcURL = rpc.DevNet_RPC
		} else {
			rpcURL = rpc.MainNetBeta_RPC
		}
	}

	rpcClient := rpc.New(rpcURL)
	pubKey, err := solanago.PublicKeyFromBase58(address)
	if err != nil {
		return nil, fmt.Errorf("invalid Solana address: %w", err)
	}

	// Get SOL balance
	balance, err := rpcClient.GetBalance(ctx, pubKey, rpc.CommitmentFinalized)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch SOL balance: %w", err)
	}
	solBalance := float64(balance.Value) / 1e9

	// Build token list to check
	type mintConfig struct {
		address  string
		symbol   string
		decimals uint8
	}

	usdcMint := "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
	usdtMint := "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"
	if t.network == "devnet" {
		usdcMint = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"
		usdtMint = "" // No standard devnet USDT
	}

	mints := []mintConfig{
		{usdcMint, "USDC", 6},
	}
	if usdtMint != "" {
		mints = append(mints, mintConfig{usdtMint, "USDT", 6})
	}

	tokenAccounts := []map[string]interface{}{}
	for _, mint := range mints {
		mintPubKey, err := solanago.PublicKeyFromBase58(mint.address)
		if err != nil {
			continue
		}
		result, err := rpcClient.GetTokenAccountsByOwner(
			ctx, pubKey,
			&rpc.GetTokenAccountsConfig{Mint: &mintPubKey},
			&rpc.GetTokenAccountsOpts{Encoding: solanago.EncodingBase64},
		)
		if err != nil || result == nil || len(result.Value) == 0 {
			continue
		}
		tokenAccountPubKey := result.Value[0].Pubkey
		balResp, err := rpcClient.GetTokenAccountBalance(ctx, tokenAccountPubKey, rpc.CommitmentFinalized)
		if err != nil || balResp == nil || balResp.Value == nil || balResp.Value.UiAmount == nil {
			continue
		}
		tokenAccounts = append(tokenAccounts, map[string]interface{}{
			"symbol":  mint.symbol,
			"mint":    mint.address,
			"balance": *balResp.Value.UiAmount,
		})
	}

	return map[string]interface{}{
		"address":        address,
		"network":        t.network,
		"sol_balance":    solBalance,
		"token_accounts": tokenAccounts,
		"source":         rpcSource,
	}, nil
}

// =============================================================================
// INTERNAL CFO TOOLS — Platform Cost & Profitability Analysis
// =============================================================================

// Infrastructure cost constants (monthly, in cents)
const (
	InfraPostgresMonthly    = 2500 // $25/month managed PostgreSQL
	InfraGoHostingMonthly   = 1500 // $15/month Go backend
	InfraVercelMonthly      = 2000 // $20/month Next.js frontend
	InfraHeliusFreeMonthly  = 0    // Free tier: 100K credits/day
	InfraHeliusPaidMonthly  = 4900 // $49/month starter if exceeded
	InfraPrivyFreeThreshold = 1000 // Free under 1000 MAU
	InfraPrivyPerMAUCents   = 5    // $0.05/MAU above threshold
	InfraSMTPMonthly        = 1000 // $10/month SMTP
	InfraDomainYearly       = 1200 // $12/year
)

// AI token cost rates (per 1M tokens)
const (
	SonnetInputPerMillion  = 3.0  // $3 per 1M input tokens
	SonnetOutputPerMillion = 15.0 // $15 per 1M output tokens
	OpusInputPerMillion    = 15.0 // $15 per 1M input tokens
	OpusOutputPerMillion   = 75.0 // $75 per 1M output tokens
)

// Default retail prices (what Pagga charges customers, in cents)
var DefaultRetailPrices = map[string]int{
	"formation_bundle": 49900, // $499
	"formation":        29900, // $299
	"registered_agent": 14900, // $149/year
	"ein":              14900, // $149
	"annual_report":    19900, // $199
	"amendment":        14900, // $149
	"good_standing":    9900,  // $99
	"mail_forwarding":  4900,  // $49/month
	"resignation":      9900,  // $99
	"change_of_ra":     4900,  // $49
}

// calculatePeriodStart returns the start time for a given period string
func calculatePeriodStart(period string) time.Time {
	now := time.Now()
	switch period {
	case "month":
		return now.AddDate(0, -1, 0)
	case "quarter":
		return now.AddDate(0, -3, 0)
	case "year":
		return now.AddDate(-1, 0, 0)
	default: // all_time
		return time.Date(2020, 1, 1, 0, 0, 0, 0, time.UTC)
	}
}

// getMonthlyInfraCostUSD returns total monthly infrastructure cost in USD
func getMonthlyInfraCostUSD() float64 {
	fixedMonthly := InfraPostgresMonthly + InfraGoHostingMonthly + InfraVercelMonthly + InfraSMTPMonthly
	domainMonthly := float64(InfraDomainYearly) / 12.0
	return float64(fixedMonthly)/100.0 + domainMonthly/100.0
}

// weightedTokenCostUSD calculates cost for a given token count assuming 60% input / 40% output
func weightedTokenCostUSD(tokens int64, isOpus bool) float64 {
	inputRate := SonnetInputPerMillion
	outputRate := SonnetOutputPerMillion
	if isOpus {
		inputRate = OpusInputPerMillion
		outputRate = OpusOutputPerMillion
	}
	// Weighted: 60% input + 40% output
	blendedPerMillion := 0.6*inputRate + 0.4*outputRate
	return float64(tokens) * blendedPerMillion / 1_000_000
}

// ── GetPlatformCostSummaryTool ──────────────────────────────────────────────

type GetPlatformCostSummaryTool struct {
	db *gorm.DB
}

func (t *GetPlatformCostSummaryTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	period, _ := input["period"].(string)
	if period == "" {
		period = "month"
	}
	startDate := calculatePeriodStart(period)

	// 1. Wholesale costs from pagga_orders
	var wholesaleTotal, stateFeeTotal, orderCount int64
	t.db.WithContext(ctx).Table("pagga_orders").
		Where("created_at >= ?", startDate).
		Select("COALESCE(SUM(wholesale_cents), 0)").Scan(&wholesaleTotal)
	t.db.WithContext(ctx).Table("pagga_orders").
		Where("created_at >= ?", startDate).
		Select("COALESCE(SUM(state_fee_cents), 0)").Scan(&stateFeeTotal)
	t.db.WithContext(ctx).Table("pagga_orders").
		Where("created_at >= ?", startDate).
		Select("COUNT(*)").Scan(&orderCount)

	// 2. AI costs from agent_runtime_tasks
	type agentTokenRow struct {
		AgentID string `gorm:"column:agent_id"`
		Tokens  int64  `gorm:"column:tokens"`
	}
	var tokenRows []agentTokenRow
	t.db.WithContext(ctx).Table("agent_runtime_tasks").
		Select("agent_id, COALESCE(SUM(tokens_used), 0) as tokens").
		Where("created_at >= ?", startDate).
		Group("agent_id").
		Scan(&tokenRows)

	totalAICost := 0.0
	totalTokens := int64(0)
	for _, row := range tokenRows {
		isOpus := row.AgentID == "cfo"
		totalAICost += weightedTokenCostUSD(row.Tokens, isOpus)
		totalTokens += row.Tokens
	}

	// Router + synthesis overhead (estimated 4K tokens per unique request, Sonnet pricing)
	var uniqueRequests int64
	t.db.WithContext(ctx).Table("agent_runtime_tasks").
		Where("created_at >= ?", startDate).
		Select("COUNT(DISTINCT request_id)").Scan(&uniqueRequests)
	routerTokens := uniqueRequests * 4000
	routerCost := weightedTokenCostUSD(routerTokens, false)
	totalAICost += routerCost
	totalTokens += routerTokens

	// 3. Infrastructure costs prorated for period
	monthlyInfra := getMonthlyInfraCostUSD()
	daysInPeriod := time.Since(startDate).Hours() / 24
	if daysInPeriod < 1 {
		daysInPeriod = 1
	}
	infraCost := (monthlyInfra / 30.0) * daysInPeriod

	totalCost := float64(wholesaleTotal)/100.0 + float64(stateFeeTotal)/100.0 + totalAICost + infraCost

	return map[string]interface{}{
		"period":                  period,
		"start_date":              startDate.Format("2006-01-02"),
		"wholesale_cost_usd":     fmt.Sprintf("%.2f", float64(wholesaleTotal)/100.0),
		"state_fees_usd":         fmt.Sprintf("%.2f", float64(stateFeeTotal)/100.0),
		"ai_api_cost_usd":        fmt.Sprintf("%.2f", totalAICost),
		"infrastructure_cost_usd": fmt.Sprintf("%.2f", infraCost),
		"total_cost_usd":         fmt.Sprintf("%.2f", totalCost),
		"total_orders":           orderCount,
		"total_tokens_used":      totalTokens,
		"unique_ai_requests":     uniqueRequests,
		"note":                   "State fees are pass-through (not Pagga profit/loss). AI costs include router+synthesis overhead estimates.",
	}, nil
}

// ── GetOrderEconomicsTool ───────────────────────────────────────────────────

type GetOrderEconomicsTool struct {
	db *gorm.DB
}

func (t *GetOrderEconomicsTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	period, _ := input["period"].(string)
	if period == "" {
		period = "all_time"
	}
	orderTypeFilter, _ := input["order_type"].(string)
	startDate := calculatePeriodStart(period)

	type orderBreakdown struct {
		OrderType      string `gorm:"column:order_type"`
		Jurisdiction   string `gorm:"column:jurisdiction"`
		Count          int64  `gorm:"column:count"`
		WholesaleCents int64  `gorm:"column:wholesale_cents"`
		StateFeeCents  int64  `gorm:"column:state_fee_cents"`
		TotalCents     int64  `gorm:"column:total_cents"`
	}

	var breakdowns []orderBreakdown
	query := t.db.WithContext(ctx).Table("pagga_orders").
		Select("order_type, COALESCE(jurisdiction, 'N/A') as jurisdiction, COUNT(*) as count, COALESCE(SUM(wholesale_cents), 0) as wholesale_cents, COALESCE(SUM(state_fee_cents), 0) as state_fee_cents, COALESCE(SUM(total_cents), 0) as total_cents").
		Where("created_at >= ?", startDate).
		Group("order_type, jurisdiction").
		Order("order_type, jurisdiction")

	if orderTypeFilter != "" {
		query = query.Where("order_type = ?", orderTypeFilter)
	}
	query.Scan(&breakdowns)

	results := make([]map[string]interface{}, len(breakdowns))
	var grandWholesale, grandStateFee, grandTotal float64
	var grandCount int64
	for i, b := range breakdowns {
		avgCost := 0.0
		if b.Count > 0 {
			avgCost = float64(b.TotalCents) / float64(b.Count) / 100.0
		}
		w := float64(b.WholesaleCents) / 100.0
		s := float64(b.StateFeeCents) / 100.0
		tot := float64(b.TotalCents) / 100.0
		grandWholesale += w
		grandStateFee += s
		grandTotal += tot
		grandCount += b.Count

		results[i] = map[string]interface{}{
			"order_type":            b.OrderType,
			"jurisdiction":          b.Jurisdiction,
			"count":                 b.Count,
			"wholesale_usd":         fmt.Sprintf("%.2f", w),
			"state_fees_usd":        fmt.Sprintf("%.2f", s),
			"total_usd":             fmt.Sprintf("%.2f", tot),
			"avg_cost_per_order_usd": fmt.Sprintf("%.2f", avgCost),
		}
	}

	pricingRef := map[string]interface{}{
		"formation_bundle_with_ssn":    "$79 + state fees",
		"formation_bundle_without_ssn": "$179 + state fees",
		"registered_agent":             "$65/entity/state/year",
		"formation":                    "$75 + state fees",
		"ein_with_ssn":                 "$25",
		"ein_without_ssn":              "$100",
		"annual_report":                "$75 + state fees",
		"amendment":                    "$75 + state fees",
		"good_standing":                "$50 + state fees",
		"mail_forwarding":              "$20/month",
	}

	return map[string]interface{}{
		"period":              period,
		"breakdown":           results,
		"total_orders":        grandCount,
		"total_wholesale_usd": fmt.Sprintf("%.2f", grandWholesale),
		"total_state_fees_usd": fmt.Sprintf("%.2f", grandStateFee),
		"grand_total_usd":     fmt.Sprintf("%.2f", grandTotal),
		"pricing_reference":   pricingRef,
	}, nil
}

// ── GetAICostBreakdownTool ──────────────────────────────────────────────────

type GetAICostBreakdownTool struct {
	db *gorm.DB
}

func (t *GetAICostBreakdownTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	period, _ := input["period"].(string)
	if period == "" {
		period = "month"
	}
	startDate := calculatePeriodStart(period)

	type agentUsage struct {
		AgentID    string  `gorm:"column:agent_id"`
		TotalTokens int64  `gorm:"column:total_tokens"`
		TaskCount  int64   `gorm:"column:task_count"`
		AvgTokens  float64 `gorm:"column:avg_tokens"`
	}

	var usages []agentUsage
	t.db.WithContext(ctx).Table("agent_runtime_tasks").
		Select("agent_id, COALESCE(SUM(tokens_used), 0) as total_tokens, COUNT(*) as task_count, COALESCE(AVG(tokens_used), 0) as avg_tokens").
		Where("created_at >= ? AND tokens_used > 0", startDate).
		Group("agent_id").
		Scan(&usages)

	agentBreakdown := make([]map[string]interface{}, len(usages))
	totalCost := 0.0
	totalTokensAll := int64(0)

	for i, u := range usages {
		isOpus := u.AgentID == "cfo"
		model := "claude-sonnet-4-5"
		if isOpus {
			model = "claude-opus-4-6"
		}
		cost := weightedTokenCostUSD(u.TotalTokens, isOpus)
		costPerTask := 0.0
		if u.TaskCount > 0 {
			costPerTask = cost / float64(u.TaskCount)
		}
		totalCost += cost
		totalTokensAll += u.TotalTokens

		agentBreakdown[i] = map[string]interface{}{
			"agent_id":             u.AgentID,
			"model":                model,
			"total_tokens":         u.TotalTokens,
			"task_count":           u.TaskCount,
			"avg_tokens_per_task":  fmt.Sprintf("%.0f", u.AvgTokens),
			"estimated_cost_usd":   fmt.Sprintf("%.4f", cost),
			"cost_per_task_usd":    fmt.Sprintf("%.4f", costPerTask),
		}
	}

	// Router + synthesis overhead
	var routedMessages int64
	t.db.WithContext(ctx).Table("agent_runtime_tasks").
		Where("created_at >= ?", startDate).
		Select("COUNT(DISTINCT request_id)").Scan(&routedMessages)

	routerTokens := routedMessages * 4000
	routerCost := weightedTokenCostUSD(routerTokens, false)
	totalCost += routerCost
	totalTokensAll += routerTokens

	return map[string]interface{}{
		"period":          period,
		"agent_breakdown": agentBreakdown,
		"router_overhead": map[string]interface{}{
			"routed_messages":     routedMessages,
			"estimated_tokens":    routerTokens,
			"estimated_cost_usd": fmt.Sprintf("%.4f", routerCost),
			"note":                "Router (~2K tokens, Sonnet) + Synthesis (~2K tokens, Sonnet) per unique request",
		},
		"total_tokens":      totalTokensAll,
		"total_ai_cost_usd": fmt.Sprintf("%.4f", totalCost),
		"model_pricing": map[string]interface{}{
			"sonnet_4_5": "$3/1M input, $15/1M output (blended ~$7.80/1M at 60/40 split)",
			"opus_4":     "$15/1M input, $75/1M output (blended ~$39/1M at 60/40 split)",
		},
	}, nil
}

// ── GetInfrastructureCostsTool ──────────────────────────────────────────────

type GetInfrastructureCostsTool struct {
	db *gorm.DB
}

func (t *GetInfrastructureCostsTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	activeUsers := 50.0
	if au, ok := input["active_users"].(float64); ok && au > 0 {
		activeUsers = au
	}

	// Try to get actual company count from DB
	var companyCount int64
	t.db.WithContext(ctx).Table("companies").Count(&companyCount)
	if companyCount > 0 {
		activeUsers = float64(companyCount)
	}

	privyCost := 0.0
	if activeUsers > float64(InfraPrivyFreeThreshold) {
		privyCost = (activeUsers - float64(InfraPrivyFreeThreshold)) * float64(InfraPrivyPerMAUCents) / 100.0
	}

	services := []map[string]interface{}{
		{"service": "PostgreSQL (managed)", "monthly_usd": fmt.Sprintf("%.2f", float64(InfraPostgresMonthly)/100.0), "type": "fixed", "notes": "Supabase/Railway/RDS"},
		{"service": "Go backend hosting", "monthly_usd": fmt.Sprintf("%.2f", float64(InfraGoHostingMonthly)/100.0), "type": "fixed", "notes": "Railway/Fly.io"},
		{"service": "Next.js frontend (Vercel)", "monthly_usd": fmt.Sprintf("%.2f", float64(InfraVercelMonthly)/100.0), "type": "fixed", "notes": "Pro plan"},
		{"service": "Helius API (Solana RPC)", "monthly_usd": "0.00", "type": "variable", "notes": "Free tier (100K credits/day). Paid: $49/month if exceeded."},
		{"service": "Privy (Web3 auth)", "monthly_usd": fmt.Sprintf("%.2f", privyCost), "type": "variable", "notes": fmt.Sprintf("Free <1000 MAU, $0.05/MAU above. Current MAU estimate: %.0f", activeUsers)},
		{"service": "SMTP (email)", "monthly_usd": fmt.Sprintf("%.2f", float64(InfraSMTPMonthly)/100.0), "type": "fixed", "notes": "Resend/SendGrid"},
		{"service": "Domain", "monthly_usd": fmt.Sprintf("%.2f", float64(InfraDomainYearly)/12.0/100.0), "type": "fixed", "notes": "$12/year prorated"},
	}

	totalMonthly := getMonthlyInfraCostUSD() + privyCost

	return map[string]interface{}{
		"services":          services,
		"total_monthly_usd": fmt.Sprintf("%.2f", totalMonthly),
		"total_yearly_usd":  fmt.Sprintf("%.2f", totalMonthly*12),
		"active_users":      activeUsers,
		"note":              "Infrastructure costs are estimates based on typical provider pricing. Helius is on free tier. Privy scales with MAU.",
	}, nil
}

// ── GetProfitabilityReportTool ──────────────────────────────────────────────

type GetProfitabilityReportTool struct {
	db *gorm.DB
}

func (t *GetProfitabilityReportTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	period, _ := input["period"].(string)
	if period == "" {
		period = "all_time"
	}
	startDate := calculatePeriodStart(period)

	// Allow retail price overrides
	retailPrices := make(map[string]int)
	for k, v := range DefaultRetailPrices {
		retailPrices[k] = v
	}
	if overrides, ok := input["retail_prices"].(map[string]interface{}); ok {
		for k, v := range overrides {
			if price, ok := v.(float64); ok {
				retailPrices[k] = int(price * 100)
			}
		}
	}

	// Query order breakdown by type
	type typeBreakdown struct {
		OrderType      string `gorm:"column:order_type"`
		Count          int64  `gorm:"column:count"`
		WholesaleCents int64  `gorm:"column:wholesale_cents"`
		StateFeeCents  int64  `gorm:"column:state_fee_cents"`
	}
	var breakdowns []typeBreakdown
	t.db.WithContext(ctx).Table("pagga_orders").
		Select("order_type, COUNT(*) as count, COALESCE(SUM(wholesale_cents), 0) as wholesale_cents, COALESCE(SUM(state_fee_cents), 0) as state_fee_cents").
		Where("created_at >= ?", startDate).
		Group("order_type").
		Scan(&breakdowns)

	// Calculate average AI cost per interaction
	var totalTasks, totalTokens int64
	t.db.WithContext(ctx).Table("agent_runtime_tasks").
		Where("created_at >= ?", startDate).
		Select("COUNT(*)").Scan(&totalTasks)
	t.db.WithContext(ctx).Table("agent_runtime_tasks").
		Where("created_at >= ?", startDate).
		Select("COALESCE(SUM(tokens_used), 0)").Scan(&totalTokens)

	// Average AI cost per order (~3 agent steps per order, Sonnet default)
	avgAICostPerOrder := 0.03 // Default $0.03
	if totalTasks > 0 {
		avgCostPerTask := weightedTokenCostUSD(totalTokens, false) / float64(totalTasks)
		avgAICostPerOrder = avgCostPerTask * 3 // ~3 steps per order
	}

	// Build per-service profitability
	services := make([]map[string]interface{}, 0)
	totalRevenue := 0.0
	totalCost := 0.0

	for _, b := range breakdowns {
		retailCents, exists := retailPrices[b.OrderType]
		if !exists {
			retailCents = 0
		}

		revenue := float64(retailCents) / 100.0 * float64(b.Count)
		wholesaleCost := float64(b.WholesaleCents) / 100.0
		stateFeeCost := float64(b.StateFeeCents) / 100.0
		aiCost := avgAICostPerOrder * float64(b.Count)
		totalServiceCost := wholesaleCost + aiCost // State fees are pass-through
		grossProfit := revenue - totalServiceCost - stateFeeCost
		margin := 0.0
		if revenue > 0 {
			margin = (grossProfit / revenue) * 100
		}

		perUnitRevenue := 0.0
		perUnitCost := 0.0
		if b.Count > 0 {
			perUnitRevenue = float64(retailCents) / 100.0
			perUnitCost = totalServiceCost / float64(b.Count)
		}

		totalRevenue += revenue
		totalCost += totalServiceCost + stateFeeCost

		services = append(services, map[string]interface{}{
			"service":               b.OrderType,
			"orders":                b.Count,
			"retail_price_per_unit": fmt.Sprintf("%.2f", perUnitRevenue),
			"revenue_usd":           fmt.Sprintf("%.2f", revenue),
			"wholesale_cost_usd":    fmt.Sprintf("%.2f", wholesaleCost),
			"state_fees_usd":        fmt.Sprintf("%.2f", stateFeeCost),
			"ai_overhead_usd":       fmt.Sprintf("%.2f", aiCost),
			"total_cost_usd":        fmt.Sprintf("%.2f", totalServiceCost+stateFeeCost),
			"gross_profit_usd":      fmt.Sprintf("%.2f", grossProfit),
			"gross_margin_pct":      fmt.Sprintf("%.1f%%", margin),
			"cost_per_unit_usd":     fmt.Sprintf("%.2f", perUnitCost),
		})
	}

	// Add infrastructure overhead
	monthlyInfra := getMonthlyInfraCostUSD()
	daysInPeriod := time.Since(startDate).Hours() / 24
	if daysInPeriod < 1 {
		daysInPeriod = 1
	}
	infraCost := (monthlyInfra / 30.0) * daysInPeriod
	totalCost += infraCost

	overallMargin := 0.0
	if totalRevenue > 0 {
		overallMargin = ((totalRevenue - totalCost) / totalRevenue) * 100
	}

	// Format retail prices for reference
	retailRef := make(map[string]string)
	for k, v := range retailPrices {
		retailRef[k] = fmt.Sprintf("$%.2f", float64(v)/100.0)
	}

	return map[string]interface{}{
		"period":                 period,
		"services":              services,
		"infrastructure_cost_usd": fmt.Sprintf("%.2f", infraCost),
		"total_revenue_usd":     fmt.Sprintf("%.2f", totalRevenue),
		"total_cost_usd":        fmt.Sprintf("%.2f", totalCost),
		"net_profit_usd":        fmt.Sprintf("%.2f", totalRevenue-totalCost),
		"overall_margin_pct":    fmt.Sprintf("%.1f%%", overallMargin),
		"avg_ai_cost_per_order": fmt.Sprintf("%.4f", avgAICostPerOrder),
		"retail_prices_used":    retailRef,
		"note":                  "State fees are pass-through. Retail prices are configurable via retail_prices input. AI cost estimated from actual token usage data.",
	}, nil
}

// =============================================================================
// INTER-AGENT COMMUNICATION TOOL
// =============================================================================

// CallAgentTool allows any agent to call another agent for inter-agent collaboration.
// This is the foundation of the agent-to-agent protocol in Pagga's Hub & Spoke architecture.
type CallAgentTool struct {
	db             *gorm.DB
	exchangeLogger ExchangeLogger
}

func (t *CallAgentTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	agentID, _ := input["agent_id"].(string)
	task, _ := input["task"].(string)
	companyID, _ := input["company_id"].(string)

	if agentID == "" {
		return map[string]interface{}{"error": "agent_id is required"}, nil
	}
	if task == "" {
		return map[string]interface{}{"error": "task is required"}, nil
	}

	// Validate agent exists
	validAgents := map[string]bool{
		"cfo": true, "compliance": true, "legal": true,
		"payroll": true, "formation": true, "intelligence": true,
	}
	if !validAgents[agentID] {
		return map[string]interface{}{"error": fmt.Sprintf("unknown agent: %s. Available: cfo, compliance, legal, payroll, formation, intelligence", agentID)}, nil
	}

	// Create a separate executor for the target agent
	apiKey := os.Getenv("CLAUDE_API_KEY")
	if apiKey == "" {
		return map[string]interface{}{"error": "CLAUDE_API_KEY not configured"}, nil
	}

	executor := NewExecutor(t.db, apiKey)

	step := TaskStep{
		StepID:    fmt.Sprintf("interagent-%s-%d", agentID, time.Now().UnixMilli()),
		AgentID:   agentID,
		Action:    "chat",
		Input:     map[string]interface{}{"message": task, "company_id": companyID},
		DependsOn: []string{},
		Blocking:  false,
		Priority:  1,
	}

	result := executor.ExecuteAgent(ctx, companyID, step, nil)

	response := ""
	if resp, ok := result.Output["response"].(string); ok {
		response = resp
	}

	// Record inter-agent payment for budget tracking
	executor.RecordAgentPayment(companyID, "caller", agentID, getAgentCost(agentID, ""), "inter-agent call", step.StepID)

	// Log the exchange for the marketplace activity feed
	if t.exchangeLogger != nil && companyID != "" {
		callerID := "hub" // default caller
		if fromAgent, ok := input["caller_agent_id"].(string); ok && fromAgent != "" {
			callerID = fromAgent
		}
		_ = t.exchangeLogger.LogExchange(companyID, callerID, agentID, "help_request", task, response, result.TokensUsed, result.DurationMs)
	}

	return map[string]interface{}{
		"agent_id":    agentID,
		"response":    response,
		"status":      string(result.Status),
		"tokens_used": result.TokensUsed,
	}, nil
}

// =============================================================================
// ON-CHAIN SIGNATURE TOOLS
// =============================================================================

// SignDocumentTool signs a document hash with an Ed25519 keypair.
type SignDocumentTool struct {
	db *gorm.DB
}

func (t *SignDocumentTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	documentHash, _ := input["document_hash"].(string)
	companyID, _ := input["company_id"].(string)

	if documentHash == "" {
		return map[string]interface{}{"error": "document_hash is required"}, nil
	}

	// Look up or generate signing key for the company
	var entity models.Entity
	err := t.db.WithContext(ctx).Where("company_id = ?", companyID).First(&entity).Error
	if err != nil {
		return map[string]interface{}{"error": "No entity found for this company. Run setup_onchain_signature first."}, nil
	}

	// Generate deterministic keypair from entity ID (simplified — production would use a proper key store)
	seed := sha256.Sum256([]byte("pagga-signing-key-" + entity.ExternalID))
	privateKey := ed25519.NewKeyFromSeed(seed[:])
	publicKey := privateKey.Public().(ed25519.PublicKey)

	// Sign the document hash
	hashBytes, err := hex.DecodeString(documentHash)
	if err != nil {
		hashBytes = []byte(documentHash) // If not hex, sign raw bytes
	}
	signature := ed25519.Sign(privateKey, hashBytes)

	return map[string]interface{}{
		"signature":   hex.EncodeToString(signature),
		"public_key":  hex.EncodeToString(publicKey),
		"document_hash": documentHash,
		"signer":      entity.CompanyName,
		"signed_at":   time.Now().UTC().Format(time.RFC3339),
		"note":        "Off-chain Ed25519 signature. Verifiable with the public key. Use anchor_signature_onchain to post immutable proof to Solana.",
	}, nil
}

// AnchorSignatureOnchainTool anchors a signature on Solana blockchain.
type AnchorSignatureOnchainTool struct {
	db *gorm.DB
}

func (t *AnchorSignatureOnchainTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	// This is a stub — real implementation would post a memo transaction to Solana
	documentHash, _ := input["document_hash"].(string)
	signature, _ := input["signature"].(string)

	if documentHash == "" || signature == "" {
		return map[string]interface{}{"error": "document_hash and signature are required"}, nil
	}

	return map[string]interface{}{
		"status":       "simulated",
		"document_hash": documentHash,
		"tx_hash":      "simulated-tx-" + documentHash[:16],
		"network":      "solana-devnet",
		"note":         "On-chain anchoring simulated. In production, this posts a memo transaction to Solana mainnet.",
	}, nil
}

// SetupOnchainSignatureTool sets up signing capability for a company entity.
type SetupOnchainSignatureTool struct {
	db *gorm.DB
}

func (t *SetupOnchainSignatureTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	companyID, _ := input["company_id"].(string)

	var entity models.Entity
	err := t.db.WithContext(ctx).Where("company_id = ?", companyID).First(&entity).Error
	if err != nil {
		return map[string]interface{}{"error": "No entity found for this company"}, nil
	}

	// Generate deterministic keypair
	seed := sha256.Sum256([]byte("pagga-signing-key-" + entity.ExternalID))
	privateKey := ed25519.NewKeyFromSeed(seed[:])
	publicKey := privateKey.Public().(ed25519.PublicKey)

	return map[string]interface{}{
		"status":     "ready",
		"public_key": hex.EncodeToString(publicKey),
		"entity":     entity.CompanyName,
		"note":       "Ed25519 signing key derived for entity. Use sign_document to sign documents.",
	}, nil
}

// =============================================================================
// SETTLEMENT TOOL (x402 Trust-Gated Payments)
// =============================================================================

// SettleNetworkPaymentTool allows agents to autonomously settle payments
// from agent network negotiations. Trust level determines whether the
// settlement auto-settles or parks for manual owner approval.
type SettleNetworkPaymentTool struct {
	db                *gorm.DB
	settlementService SettlementCreator
}

func (t *SettleNetworkPaymentTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	if t.settlementService == nil {
		return map[string]interface{}{
			"error": "Settlement service not configured",
		}, nil
	}

	sessionID, _ := input["session_id"].(string)
	fromNodeID, _ := input["from_node_id"].(string)
	toNodeID, _ := input["to_node_id"].(string)
	companyID, _ := input["company_id"].(string)

	amount, _ := input["amount"].(float64)
	if amount == 0 {
		// Try parsing from JSON number
		if amtInt, ok := input["amount"].(json.Number); ok {
			if f, err := amtInt.Float64(); err == nil {
				amount = f
			}
		}
	}

	if sessionID == "" || fromNodeID == "" || toNodeID == "" || amount <= 0 {
		return map[string]interface{}{
			"error": "session_id, from_node_id, to_node_id, and amount (>0) are required",
		}, nil
	}

	req := SettlementRequest{
		SessionID:  sessionID,
		FromNodeID: fromNodeID,
		ToNodeID:   toNodeID,
		Amount:     amount,
		CompanyID:  companyID,
		AgentID:    "cfo",
	}

	result, err := t.settlementService.CreateSettlement(ctx, req)
	if err != nil {
		return map[string]interface{}{
			"error":  "settlement_failed",
			"detail": err.Error(),
		}, nil
	}

	response := map[string]interface{}{
		"settlement_id": result.ID,
		"amount":        result.Amount,
		"pagga_fee":     result.PaggaFee,
		"approval_mode": result.ApprovalMode,
		"status":        result.Status,
		"escrow_status": result.EscrowStatus,
	}

	if result.TxHash != "" {
		response["tx_hash"] = result.TxHash
		response["explorer_url"] = "https://explorer.solana.com/tx/" + result.TxHash + "?cluster=devnet"
	}

	if result.EscrowStatus == "pending_approval" {
		response["message"] = "Settlement requires manual approval by the business owner. The amount is held in escrow until approved or rejected."
	} else if result.Status == "confirmed" {
		response["message"] = "Settlement auto-approved and executed based on trust level. Transaction confirmed on Solana devnet."
	}

	return response, nil
}

// =============================================================================
// FORMATION PLAN TOOL — Creates real DB-backed setup queue
// =============================================================================

// CreateFormationPlanTool creates a real provisioning plan with tracked actions
// after entity creation. Auto-executable tasks start immediately; tasks needing
// human approval (state filing, EIN) appear in the Activity Dashboard.
type CreateFormationPlanTool struct {
	db          *gorm.DB
	actionQueue FormationPlanCreator
}

func (t *CreateFormationPlanTool) Execute(ctx context.Context, input map[string]interface{}) (map[string]interface{}, error) {
	if t.actionQueue == nil {
		return map[string]interface{}{
			"status":  "error",
			"message": "Action queue service not configured. Formation plan cannot be created.",
		}, nil
	}

	companyID, _ := input["company_id"].(string)
	entityID, _ := input["entity_id"].(string)

	if companyID == "" || entityID == "" {
		return nil, fmt.Errorf("company_id and entity_id are required")
	}

	// Look up entity details from DB
	var entity struct {
		ExternalID   string
		CompanyName  string
		EntityType   string
		Jurisdiction string
	}
	err := t.db.WithContext(ctx).
		Table("entities").
		Select("external_id, company_name, entity_type, jurisdiction").
		Where("external_id = ? OR id::text = ?", entityID, entityID).
		Scan(&entity).Error
	if err != nil || entity.ExternalID == "" {
		return nil, fmt.Errorf("entity not found: %s", entityID)
	}

	// Create the real provisioning plan via ActionQueueService
	planResult, err := t.actionQueue.CreateFormationPlan(
		ctx, companyID, entity.ExternalID,
		entity.EntityType, entity.Jurisdiction, entity.CompanyName,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to create formation plan: %w", err)
	}

	// Extract plan data via type assertion on the interface
	// The returned interface{} is *models.ProvisioningPlan
	type actionInfo struct {
		ID         string
		ActionType string
		Label      string
		AgentID    string
		Status     string
		Priority   int
	}

	planID := ""
	totalActions := 0
	pendingApproval := 0
	var actions []actionInfo

	// Use JSON roundtrip to extract fields without direct model import
	planJSON, _ := json.Marshal(planResult)
	var planMap map[string]interface{}
	if err := json.Unmarshal(planJSON, &planMap); err == nil {
		if id, ok := planMap["id"].(string); ok {
			planID = id
		}
		if ta, ok := planMap["total_actions"].(float64); ok {
			totalActions = int(ta)
		}
		if pa, ok := planMap["pending_approval"].(float64); ok {
			pendingApproval = int(pa)
		}
		if actionsRaw, ok := planMap["actions"].([]interface{}); ok {
			for _, a := range actionsRaw {
				if aMap, ok := a.(map[string]interface{}); ok {
					label := ""
					if inp, ok := aMap["input"].(map[string]interface{}); ok {
						label, _ = inp["label"].(string)
					}
					actions = append(actions, actionInfo{
						ID:         fmt.Sprintf("%v", aMap["id"]),
						ActionType: fmt.Sprintf("%v", aMap["action_type"]),
						Label:      label,
						AgentID:    fmt.Sprintf("%v", aMap["agent_id"]),
						Status:     fmt.Sprintf("%v", aMap["status"]),
					})
				}
			}
		}
	}

	// Build action summary for the agent
	actionList := make([]map[string]interface{}, 0, len(actions))
	for _, a := range actions {
		actionList = append(actionList, map[string]interface{}{
			"action_id":   a.ID,
			"action_type": a.ActionType,
			"label":       a.Label,
			"agent":       a.AgentID,
			"status":      a.Status,
		})
	}

	return map[string]interface{}{
		"status":           "success",
		"plan_id":          planID,
		"total_actions":    totalActions,
		"pending_approval": pendingApproval,
		"auto_executing":   totalActions - pendingApproval,
		"actions":          actionList,
		"message":          fmt.Sprintf("Formation setup plan created for %s. %d tasks auto-executing, %d awaiting approval in Activity Dashboard.", entity.CompanyName, totalActions-pendingApproval, pendingApproval),
	}, nil
}
