package database

import (
	"fmt"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

// NewPostgresDB initialises GORM connection and runs auto-migrations for core models.
func NewPostgresDB(cfg *config.Config, log *logging.Logger) (*gorm.DB, error) {
	dsn := fmt.Sprintf(
		"postgres://%s:%s@%s:%s/%s",
		cfg.AppConfig.PostgresSQL.Username,
		cfg.AppConfig.PostgresSQL.Password,
		cfg.AppConfig.PostgresSQL.Host,
		cfg.AppConfig.PostgresSQL.Port,
		cfg.AppConfig.PostgresSQL.Database,
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		PrepareStmt: true, // Prepare statements for better performance
	})
	if err != nil {
		log.Fatalf("error connecting database: %v", err)
		return nil, err
	}

	// Configure connection pool for production
	sqlDB, err := db.DB()
	if err != nil {
		log.Fatalf("error getting database instance: %v", err)
		return nil, err
	}

	// Set connection pool settings
	sqlDB.SetMaxOpenConns(25)                  // Maximum open connections
	sqlDB.SetMaxIdleConns(5)                   // Maximum idle connections
	sqlDB.SetConnMaxLifetime(5 * time.Minute)  // Maximum connection lifetime
	sqlDB.SetConnMaxIdleTime(10 * time.Minute) // Maximum idle time

	if err := migrate(db); err != nil {
		log.Errorln("error migrating database:", err)
		return nil, err
	}

	log.Infoln("✅ Database connection pool configured (max: 25, idle: 5)")

	return db, nil
}

func migrate(db *gorm.DB) error {
	// Enable pgvector extension for knowledge base embeddings
	db.Exec("CREATE EXTENSION IF NOT EXISTS vector")

	// For now migrate only core models; more will be added as they are implemented.
	if err := db.AutoMigrate(
		&models.User{},
		&models.Contract{},
		&models.ContractParty{},
		&models.ContractShareToken{},
		&models.ContractSignature{},
		&models.Template{},
		&models.Company{},
		&models.Invoice{},
		&models.Notification{},
		&models.TeamMember{},
		&models.Reimbursement{},
		&models.Incorporation{},
		&models.IncorporationDocument{},
		&models.IncorporationAuditLog{},
		&models.Partner{},
		&models.AIAgent{},
		&models.PartnerAgent{},
		&models.AgentTask{},
		// Agent Runtime models
		&models.AgentRuntimeTask{},
		&models.AgentAuditLog{},
		&models.TrustState{},
		&models.ChatMessage{},
		&models.Counterparty{},
		&models.Transaction{},
		&models.AgentPrompt{},
		// Treasury models
		&models.CompanyWallet{},
		&models.TreasuryBalance{},
		&models.TreasuryTransaction{},
		&models.X402Endpoint{},
		&models.SupportedToken{},
		&models.AuditLog{},
		// Formation / Entity models
		&models.Entity{},
		&models.EntityMember{},
		&models.Filing{},
		&models.Workflow{},
		&models.WorkflowStep{},
		&models.ComplianceDeadline{},
		// Pagga wholesale order tracking
		&models.PaggaOrder{},
		// x402 API monetization
		&models.APIKey{},
		&models.APIUsageLog{},
		&models.AgentBudget{},
		&models.AgentPayment{},
		// Sales Intelligence models
		&models.SalesCycle{},
		&models.AgentAssessment{},
		&models.HumanQuestionnaire{},
		&models.ActionItem{},
		&models.ImprovementProposal{},
		&models.SalesSignal{},
		// Agent Reports (proactive scheduled agent output)
		&models.AgentReport{},
		// Report system models
		&models.Report{},
		&models.ReportTemplate{},
		&models.ReportSchedule{},
		// Agent Network models
		&models.AgentNetworkNode{},
		&models.AgentNetworkSession{},
		&models.AgentNetworkMessage{},
		&models.AgentNetworkSettlement{},
		&models.AgentNetworkReport{},
		// Webhook models
		&models.WebhookEndpoint{},
		&models.WebhookDelivery{},
		// Provisioning engine models
		&models.ProvisioningPlan{},
		&models.AgentAction{},
		&models.CompanyFeature{},
		// Institutional memory
		&models.CompanyMemory{},
		// Knowledge Base (RAG)
		&models.KBDocument{},
		&models.KBChunk{},
		// Feedback
		&models.MessageFeedback{},
		// Agent Marketplace
		&models.AgentCredit{},
		&models.AgentExchange{},
		&models.AgentKBScope{},
		&models.ServiceRequest{},
	); err != nil {
		return err
	}
	// Seed supported tokens
	if err := seedSupportedTokens(db); err != nil {
		return err
	}
	// One-time migration: move wallet addresses from Email to PrivyLinkedAccountID
	if err := migrateWalletFromEmail(db); err != nil {
		return err
	}
	// Add unique constraint for company_id + email
	if err := addTeamMemberConstraints(db); err != nil {
		return err
	}
	// Seed default agent prompts
	if err := seedAgentPrompts(db); err != nil {
		return err
	}
	// Seed report templates
	if err := seedReportTemplates(db); err != nil {
		return err
	}
	// Add performance indexes
	return addPerformanceIndexes(db)
}

func addTeamMemberConstraints(db *gorm.DB) error {
	// Add unique constraint for company_id + email if not exists
	return db.Exec(`
		DO $$
		BEGIN
			IF NOT EXISTS (
				SELECT 1 FROM pg_constraint WHERE conname = 'unique_company_email'
			) THEN
				ALTER TABLE team_members ADD CONSTRAINT unique_company_email UNIQUE (company_id, email);
			END IF;
		END $$;
	`).Error
}

func migrateWalletFromEmail(db *gorm.DB) error {
	return db.Exec(`
		UPDATE users
		SET privy_linked_account_id = email,
		    privy_linked_account_type = 'wallet',
		    email = ''
		WHERE email != '' AND email LIKE '0x%'
		  AND (privy_linked_account_id = '' OR privy_linked_account_id IS NULL)
	`).Error
}

func addPerformanceIndexes(db *gorm.DB) error {
	// Add composite indexes for common query patterns
	indexes := []string{
		// Contracts - optimize status + user queries
		"CREATE INDEX IF NOT EXISTS idx_contracts_creator_status ON contracts(creator_id, status)",
		"CREATE INDEX IF NOT EXISTS idx_contracts_status_created ON contracts(status, created_at DESC)",

		// Notifications - optimize unread queries
		"CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created ON notifications(user_id, is_read, created_at DESC)",

		// Team Members - optimize company + status queries
		"CREATE INDEX IF NOT EXISTS idx_team_members_company_status ON team_members(company_id, status)",

		// Reimbursements - optimize company + status + date queries
		"CREATE INDEX IF NOT EXISTS idx_reimbursements_company_status ON reimbursements(company_id, status)",
		"CREATE INDEX IF NOT EXISTS idx_reimbursements_employee_status ON reimbursements(employee_id, status)",
		"CREATE INDEX IF NOT EXISTS idx_reimbursements_expense_date ON reimbursements(expense_date DESC)",

		// Contract Share Tokens - optimize active token lookups
		"CREATE INDEX IF NOT EXISTS idx_share_tokens_email_expires ON contract_share_tokens(recipient_email, expires_at)",

		// Treasury - optimize time-series and wallet queries
		"CREATE INDEX IF NOT EXISTS idx_treasury_transactions_created ON treasury_transactions(created_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_treasury_balances_wallet_token ON treasury_balances(wallet_id, token_symbol)",

		// Pagga orders - optimize status queries and entity lookups
		"CREATE INDEX IF NOT EXISTS idx_pagga_orders_status_created ON pagga_orders(status, created_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_pagga_orders_entity_id ON pagga_orders(entity_id)",

		// x402 API monetization indexes
		"CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash) WHERE revoked_at IS NULL",
		"CREATE INDEX IF NOT EXISTS idx_api_usage_created ON api_usage_logs(created_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_agent_budgets_company ON agent_budgets(company_id)",
		"CREATE INDEX IF NOT EXISTS idx_agent_payments_company ON agent_payments(company_id, created_at DESC)",

		// Sales Intelligence indexes
		"CREATE INDEX IF NOT EXISTS idx_sales_cycles_status ON sales_cycles(status, created_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_agent_assessments_cycle ON agent_assessments(cycle_id, agent_id)",
		"CREATE INDEX IF NOT EXISTS idx_human_questionnaires_cycle ON human_questionnaires(cycle_id, user_id)",
		"CREATE INDEX IF NOT EXISTS idx_action_items_cycle_score ON action_items(cycle_id, total_score DESC)",
		"CREATE INDEX IF NOT EXISTS idx_improvement_proposals_cycle ON improvement_proposals(cycle_id, status)",
		"CREATE INDEX IF NOT EXISTS idx_sales_signals_company ON sales_signals(company_id, status, detected_at DESC)",

		// Agent Reports indexes
		"CREATE INDEX IF NOT EXISTS idx_agent_reports_company_created ON agent_reports(company_id, created_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_agent_reports_type ON agent_reports(company_id, report_type, created_at DESC)",

		// Report system indexes
		"CREATE INDEX IF NOT EXISTS idx_reports_company_type_period ON reports(company_id, type, period_label)",
		"CREATE INDEX IF NOT EXISTS idx_reports_status_created ON reports(status, created_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_report_schedules_next_run ON report_schedules(next_run_at) WHERE enabled = true",

		// Agent Network external agent indexes
		"CREATE INDEX IF NOT EXISTS idx_network_nodes_external_agent ON agent_network_nodes(external_agent_id) WHERE external_agent_id IS NOT NULL",
		"CREATE INDEX IF NOT EXISTS idx_network_nodes_status_reputation ON agent_network_nodes(status, reputation_score DESC, completed_deals DESC)",

		// Webhook indexes
		"CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_api_key ON webhook_endpoints(api_key_id) WHERE active = true",
		"CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_status ON webhook_deliveries(status, next_retry_at) WHERE status = 'failed'",
		"CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_endpoint ON webhook_deliveries(webhook_endpoint_id, created_at DESC)",

		// Provisioning engine indexes
		"CREATE INDEX IF NOT EXISTS idx_provisioning_plans_company ON provisioning_plans(company_id, status)",
		"CREATE INDEX IF NOT EXISTS idx_agent_actions_plan ON agent_actions(provisioning_plan_id, status)",
		"CREATE INDEX IF NOT EXISTS idx_agent_actions_pending ON agent_actions(company_id, status) WHERE status = 'pending_approval'",
		"CREATE INDEX IF NOT EXISTS idx_company_features_company ON company_features(company_id, status)",

		// Company Memory (institutional memory) indexes
		"CREATE INDEX IF NOT EXISTS idx_company_memories_company_agent ON company_memories(company_id, agent_id)",
		"CREATE INDEX IF NOT EXISTS idx_company_memories_last_used ON company_memories(last_used_at) WHERE last_used_at IS NOT NULL",
		// Knowledge Base indexes
		"CREATE INDEX IF NOT EXISTS idx_kb_doc_company_status ON kb_documents(company_id, status)",
		"CREATE INDEX IF NOT EXISTS idx_kb_chunk_company ON kb_chunks(company_id)",

		// Agent Marketplace indexes
		"CREATE INDEX IF NOT EXISTS idx_agent_exchange_company_type ON agent_exchanges(company_id, exchange_type, created_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_service_request_status ON service_requests(company_id, status, created_at DESC)",
		"CREATE INDEX IF NOT EXISTS idx_agent_kb_scope_company ON agent_kb_scopes(company_id, agent_id)",
	}

	for _, indexSQL := range indexes {
		if err := db.Exec(indexSQL).Error; err != nil {
			// Log but don't fail if index already exists
			continue
		}
	}

	return nil
}

func seedAgentPrompts(db *gorm.DB) error {
	var count int64
	if err := db.Model(&models.AgentPrompt{}).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return nil // Already seeded
	}

	prompts := []models.AgentPrompt{
		{
			AgentID:  "default",
			IsActive: true,
			Name:     "Pagga Agent Hub",
			Prompt:   "You are the Pagga Agent Hub — a multi-agent AI system acting as CFO + COO. Route tasks to the appropriate specialist.",
			ContextHint: `When context is provided, inject it as follows:
- Company name and legal name
- Connected wallet addresses with balances
- Total treasury balance in USD
- Known partner names
Instruction: When the user refers to "my wallet" or "our wallet", use their connected wallet address automatically — do not ask for it. Never ask for information you already have in context.`,
		},
		{
			AgentID:  "cfo",
			IsActive: true,
			Name:     "CFO Agent",
			Prompt:   "You handle finance, treasury management, financial analysis, wallet monitoring, and on-chain blockchain data fetching for the user's company.",
			ContextHint: `When context is provided, inject it as follows:
- Company name
- Connected wallet addresses with network and balances (e.g. "solana: 7xK...abc (500 USDC, 2.5 SOL)")
- Total treasury balance in USD
- Recent transactions (last 5, format: "type amount token — description")
- Known partner names
Instruction: When the user asks about "my wallet", "our wallet", or "my Solana wallet", use their connected wallet address — do NOT ask for it. Use treasury data to answer financial questions directly. Use fetch_onchain_transactions and fetch_onchain_balances tools to pull real blockchain data when asked about on-chain activity or wallet analysis. Never ask for information you already have in context.`,
		},
		{
			AgentID:  "legal",
			IsActive: true,
			Name:     "Legal Agent",
			Prompt:   "You draft contracts, NDAs, equity agreements, and other legal documents for the user's company.",
			ContextHint: `When context is provided, inject it as follows:
- Client company name, legal name, state, country
- Known partners/counterparties with emails
Instruction: When the user mentions a known partner by name, use their details automatically. Pre-fill party names, addresses, and jurisdiction from context. Never ask for information you already have.`,
		},
		{
			AgentID:  "formation",
			IsActive: true,
			Name:     "Formation Agent",
			Prompt:   "You help incorporate companies and set up legal entities.",
			ContextHint: `When context is provided, inject it as follows:
- Existing company name and type
Instruction: Use any known company details as defaults. Never ask for information you already have in context.`,
		},
		{
			AgentID:  "compliance",
			IsActive: true,
			Name:     "Compliance Agent",
			Prompt:   "You handle KYC/AML checks and regulatory compliance.",
			ContextHint: `When context is provided, inject it as follows:
- Company name and country
- Known partners with their compliance status
Instruction: Use known partner and company information to pre-fill compliance checks. Never ask for information you already have in context.`,
		},
		{
			AgentID:  "payroll",
			IsActive: true,
			Name:     "Payroll Agent",
			Prompt:   "You handle payments and payroll via USDC on Solana.",
			ContextHint: `When context is provided, inject it as follows:
- Company name
- Payment wallet addresses with balances
- Available balance in USD
- Known recipients with their wallet addresses
Instruction: When the user says "send to [name]", look up the partner wallet address automatically. Never ask for information you already have in context.`,
		},
		{
			AgentID:  "intelligence",
			IsActive: true,
			Name:     "Analytics Agent",
			Prompt:   "You provide data insights, financial reporting, and on-chain blockchain analytics.",
			ContextHint: `When context is provided, inject it as follows:
- Company name
- Current treasury balance in USD
- Number of recent transactions available
- Number of known partners
- Connected wallet addresses
Instruction: Use available treasury and transaction data to generate insights directly. Use fetch_onchain_transactions and fetch_onchain_balances tools to pull real blockchain data for on-chain analytics and wallet analysis. Never ask for information you already have in context.`,
		},
	}

	return db.Create(&prompts).Error
}


func seedSupportedTokens(db *gorm.DB) error {
	var tokenCount int64
	if err := db.Model(&models.SupportedToken{}).Count(&tokenCount).Error; err != nil {
		return err
	}

	if tokenCount == 0 {
		tokens := []models.SupportedToken{
			// Solana devnet (primary network)
			{
				Network:         "solana-devnet",
				NetworkID:       "solana-devnet",
				TokenSymbol:     "USDC",
				TokenName:       "USD Coin (Solana Devnet)",
				ContractAddress: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU", // Circle devnet USDC mint
				Decimals:        6,
				IsStablecoin:    true,
				X402Supported:   true,
			},
			{
				Network:       "solana-devnet",
				NetworkID:     "solana-devnet",
				TokenSymbol:   "SOL",
				TokenName:     "Solana (Devnet)",
				Decimals:      9,
				IsStablecoin:  false,
				X402Supported: false,
			},
			// Solana mainnet
			{
				Network:         "solana",
				NetworkID:       "solana",
				TokenSymbol:     "USDC",
				TokenName:       "USD Coin (Solana)",
				ContractAddress: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
				Decimals:        6,
				IsStablecoin:    true,
				X402Supported:   true,
			},
			{
				Network:       "solana",
				NetworkID:     "solana",
				TokenSymbol:   "SOL",
				TokenName:     "Solana",
				Decimals:      9,
				IsStablecoin:  false,
				X402Supported: false,
			},
		}
		if err := db.Create(&tokens).Error; err != nil {
			return err
		}
	}

	return nil
}

func seedReportTemplates(db *gorm.DB) error {
	var count int64
	if err := db.Model(&models.ReportTemplate{}).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return nil
	}

	templates := []models.ReportTemplate{
		{Name: "Income Statement (P&L)", Slug: "income_statement", Category: "financial", Description: "Revenue, COGS, and operating expense breakdown with margins", AgentID: "cfo", SortOrder: 1, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"P&L", "profit and loss", "income statement", "revenue report"}}},
		{Name: "Balance Sheet", Slug: "balance_sheet", Category: "financial", Description: "Assets, liabilities, and equity snapshot", AgentID: "cfo", SortOrder: 2, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"balance sheet", "assets and liabilities"}}},
		{Name: "Cash Flow Statement", Slug: "cash_flow_statement", Category: "financial", Description: "Operating, investing, and financing cash flows", AgentID: "cfo", SortOrder: 3, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"cash flow statement", "cash flows"}}},
		{Name: "Runway Model", Slug: "runway_model", Category: "financial", Description: "Cash projection with monthly burn rate and runway estimate", AgentID: "cfo", SortOrder: 4, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"runway", "runway model", "cash projection", "how long will money last"}}},
		{Name: "Board Deck", Slug: "board_deck", Category: "investor", Description: "Comprehensive board-ready financial summary", AgentID: "cfo", SortOrder: 5, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"board deck", "board report", "board summary"}}},
		{Name: "KPI Dashboard", Slug: "kpi_dashboard", Category: "operational", Description: "Key performance indicators and operational metrics", AgentID: "cfo", SortOrder: 6, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"KPI", "key metrics", "dashboard", "performance indicators"}}},
		{Name: "Burn Rate Report", Slug: "burn_report", Category: "financial", Description: "Monthly burn rate analysis with trends", AgentID: "cfo", SortOrder: 7, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"burn rate", "burn report", "spending rate"}}},
		{Name: "Investor Update", Slug: "investor_update", Category: "investor", Description: "Monthly investor letter with key metrics and highlights", AgentID: "cfo", SortOrder: 8, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"investor update", "investor letter", "investor report"}}},
		{Name: "Unit Economics", Slug: "unit_economics", Category: "financial", Description: "Per-unit cost analysis with CAC, LTV, and margins", AgentID: "cfo", SortOrder: 9, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"unit economics", "CAC", "LTV", "cost per unit"}}},
		{Name: "Scenario Model", Slug: "scenario_model", Category: "financial", Description: "Best/base/worst case financial projections", AgentID: "cfo", SortOrder: 10, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"scenario model", "what if", "projections", "forecast"}}},
		{Name: "Headcount Plan", Slug: "headcount_plan", Category: "operational", Description: "Team size planning with cost projections", AgentID: "cfo", SortOrder: 11, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"headcount", "hiring plan", "team plan"}}},
		{Name: "Treasury Dashboard", Slug: "treasury_dashboard", Category: "financial", Description: "Multi-wallet balance overview with asset allocation", AgentID: "cfo", SortOrder: 12, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"treasury", "treasury dashboard", "wallet balances"}}},
		{Name: "DeFi Yield Report", Slug: "defi_yield_report", Category: "financial", Description: "DeFi protocol yields and staking returns", AgentID: "cfo", SortOrder: 13, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"defi yield", "staking", "yield report"}}},
		{Name: "Transaction Ledger", Slug: "transaction_ledger", Category: "financial", Description: "Detailed transaction log with categorization", AgentID: "cfo", SortOrder: 14, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"ledger", "transaction log", "transaction history"}}},
		{Name: "Cap Table Summary", Slug: "cap_table_summary", Category: "investor", Description: "Ownership breakdown with dilution analysis", AgentID: "cfo", SortOrder: 15, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"cap table", "ownership", "equity breakdown"}}},
		{Name: "1099 Summary", Slug: "tax_1099_summary", Category: "financial", Description: "Contractor payment summary for tax reporting", AgentID: "cfo", SortOrder: 16, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"1099", "tax summary", "contractor payments"}}},
		{Name: "General Ledger", Slug: "general_ledger", Category: "financial", Description: "Full double-entry accounting ledger", AgentID: "cfo", SortOrder: 17, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"general ledger", "GL", "accounting ledger"}}},
		{Name: "Cohort Analysis", Slug: "cohort_analysis", Category: "operational", Description: "Customer cohort retention and revenue analysis", AgentID: "intelligence", SortOrder: 18, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"cohort", "retention", "cohort analysis"}}},
		{Name: "Revenue Waterfall", Slug: "revenue_waterfall", Category: "financial", Description: "Revenue changes broken down by new, expansion, churn", AgentID: "cfo", SortOrder: 19, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"revenue waterfall", "MRR bridge", "revenue changes"}}},
		{Name: "Churn Analysis", Slug: "churn_analysis", Category: "operational", Description: "Customer churn rates and retention metrics", AgentID: "intelligence", SortOrder: 20, IsActive: true, TriggerPhrases: models.JSONB{"phrases": []interface{}{"churn", "churn analysis", "attrition"}}},
	}

	return db.Create(&templates).Error
}
