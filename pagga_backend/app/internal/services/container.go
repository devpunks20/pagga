package services

import (
	"context"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// Container wires all high-level services used by controllers.
type Container struct {
	Auth              *AuthService
	JWT               *JWTService
	ContractShare     *ContractShareService
	ContractGenerator *ContractGeneratorService
	Email             EmailSender
	Chat              ChatService
	Notification      NotificationService
	Team              TeamService
	FileStorage       FileStorageService
	Reimbursement     ReimbursementService
	Incorporation     IncorporationService
	PaggaService      *PaggaService
	FormationAgent    *FormationAgent
	RouterAgent       *RouterAgent
	InvoiceAgent      *InvoiceAgent
	PartnerService    *PartnerService
	AgentsMarketplace *AgentsMarketplaceService
	AgentTaskExecutor *AgentTaskExecutor
	AgentRuntime      *agentruntime.Router
	X402              *X402Service
	Solana            *SolanaService
	Grid              *GridService
	PrivyWallet        *PrivyWalletService
	Pricing            *PricingConfig
	SalesIntelligence  *SalesIntelligenceService
	AgentScheduler     *AgentSchedulerService
	ReportService      *ReportService
	ActionQueue        *ActionQueueService
	WebhookService     *WebhookService
	CompanyMemory      *CompanyMemoryService
	EmbeddingService   *EmbeddingService
	KBService          *KBService
	SettlementService  *SettlementService
	Marketplace        *MarketplaceService
}

// NewContainer initialises all services required by HTTP layer.
func NewContainer(
	ctx context.Context,
	cfg *config.Config,
	log *logging.Logger,
	st *storage.Storage,
	db *gorm.DB,
) (*Container, error) {
	jwtService := NewJWTService(cfg)
	authService := NewAuthService(cfg, jwtService, st.User, log)
	contractShare := NewContractShareService(cfg, st, log)
	contractGenerator := NewContractGeneratorService(cfg, log) // Now with config and logger
	emailService := NewEmailSender(cfg, log)
	if cfg.AppConfig.SMTP.Host != "" {
		log.Infof("📧 SMTP configured: host=%s port=%s from=%s", cfg.AppConfig.SMTP.Host, cfg.AppConfig.SMTP.Port, cfg.AppConfig.SMTP.From)
	} else {
		log.Warnf("⚠️  SMTP not configured — emails will be logged only")
	}
	chatService := NewChatService(cfg, log)
	notificationService := NewNotificationService(st, log, emailService, cfg)
	teamService := NewTeamService(cfg, st, emailService, log)
	fileStorageService := NewFileStorageService(cfg, log)
	reimbursementService := NewReimbursementService(st, notificationService, log)
	incorporationService := NewIncorporationService(st, log, "./internal/templates/incorporation", "./storage")

	// Pagga wholesale order tracking
	paggaService := NewPaggaService(db, st.PaggaOrder, log)

	// Agent services
	formationAgent := NewFormationAgent(db, paggaService)
	routerAgent := NewRouterAgent(db, cfg.AppConfig.Claude.APIKey)

	// Partners & Agents Marketplace
	partnerService := NewPartnerService(db)
	agentsMarketplace := NewAgentsMarketplaceService(db)
	agentTaskExecutor := NewAgentTaskExecutor(db, contractGenerator)

	// Initialize marketplace with default agents
	agentsMarketplace.InitializeMarketplace()

	// Agent Runtime
	agentRuntime := agentruntime.NewRouter(db, cfg.AppConfig.Claude.APIKey)
	if cfg.AppConfig.HubAgent.Enabled {
		agentRuntime.SetUseHubAgent(true)
		log.Infof("🧠 Hub Agent mode ENABLED — routing through Opus orchestrator")
	} else {
		log.Infof("📡 Classic Router mode — using classify→execute→synthesize pipeline")
	}

	// x402, Solana, and Grid services
	x402Service := NewX402Service(db, cfg, log)
	solanaService := NewSolanaService(db, cfg, log, "devnet")
	gridService := NewGridService(db, cfg, log)
	if gridService.Configured() {
		log.Infof("🔲 Grid API configured: env=%s", cfg.AppConfig.Grid.Environment)
	} else {
		log.Warnf("⚠️  Grid API key not set — Grid features disabled")
	}

	// Invoice Agent with x402 integration
	invoiceAgent := NewInvoiceAgent(db, cfg, log, x402Service, solanaService)

	// Privy wallet provisioning
	privyWalletService := NewPrivyWalletService(cfg, st.User, db, log)

	// x402 API pricing
	pricingConfig := NewPricingConfig()
	log.Infof("💰 x402 API pricing configured: network=%s wallet=%s", pricingConfig.Network, pricingConfig.PlatformWallet)

	// Sales Intelligence
	salesIntelligence := NewSalesIntelligenceService(db, st.SalesIntelligence, cfg.AppConfig.Claude.APIKey, log)
	salesIntelligence.StartScheduler(ctx)

	// Agent Scheduler — proactive agent reports
	agentScheduler := NewAgentSchedulerService(db, agentRuntime, log)
	agentScheduler.StartScheduler(ctx)

	// Report Service — DB-backed reports with scheduling
	reportService := NewReportService(db, st.Report, agentRuntime, log)
	reportService.StartScheduler(ctx)
	agentRuntime.SetReportService(reportService)

	// Company Memory — institutional memory extraction and injection
	companyMemory := NewCompanyMemoryService(db, st.CompanyMemory, cfg.AppConfig.Claude.APIKey, log)
	companyMemory.StartPruner(ctx)
	agentRuntime.SetMemoryService(companyMemory)

	// Embedding Service (Voyage AI) & Knowledge Base (RAG)
	embeddingService := NewEmbeddingService(cfg.AppConfig.Voyage.APIKey, cfg.AppConfig.Voyage.Model)
	if embeddingService.Configured() {
		log.Infof("🧬 Voyage AI embedding service configured (model: %s)", cfg.AppConfig.Voyage.Model)
	} else {
		log.Warnf("⚠️  VOYAGE_API_KEY not set — Knowledge Base RAG disabled")
	}
	kbService := NewKBService(db, st.KnowledgeBase, embeddingService, log)
	agentRuntime.SetEmbeddingService(embeddingService)
	agentRuntime.SetKBRepository(st.KnowledgeBase)

	// Agent Marketplace
	marketplaceService := NewMarketplaceService(db, agentRuntime, log)
	agentRuntime.SetExchangeLogger(marketplaceService)
	log.Infof("🏪 Agent Marketplace service initialized")

	// Settlement Service — trust-gated x402 agent payments
	settlementService := NewSettlementService(db, agentRuntime.GetExecutor().GetGuardrails())
	agentRuntime.SetSettlementService(NewSettlementCreatorAdapter(settlementService))
	log.Infof("💸 Settlement service initialized (trust-gated x402 payments)")

	// Action Queue — provisioning pipeline with trust-gated approvals
	actionQueue := NewActionQueueService(db)
	paggaService.SetActionQueue(actionQueue)
	agentRuntime.SetActionQueueService(NewFormationPlanAdapter(actionQueue))
	log.Infof("🔧 Action queue service initialized (post-formation provisioning enabled)")

	// Webhook Service — event delivery for external agents
	webhookService := NewWebhookService(db, log)
	webhookService.StartRetryWorker()
	log.Infof("🔔 Webhook service initialized (retry worker running)")

	return &Container{
		Auth:              authService,
		JWT:               jwtService,
		ContractShare:     contractShare,
		ContractGenerator: contractGenerator,
		Email:             emailService,
		Chat:              chatService,
		Notification:      notificationService,
		Team:              teamService,
		FileStorage:       fileStorageService,
		Reimbursement:     reimbursementService,
		Incorporation:     incorporationService,
		PaggaService:      paggaService,
		FormationAgent:    formationAgent,
		RouterAgent:       routerAgent,
		InvoiceAgent:      invoiceAgent,
		PartnerService:    partnerService,
		AgentsMarketplace: agentsMarketplace,
		AgentTaskExecutor: agentTaskExecutor,
		AgentRuntime:      agentRuntime,
		X402:              x402Service,
		Solana:            solanaService,
		Grid:              gridService,
		PrivyWallet:        privyWalletService,
		Pricing:            pricingConfig,
		SalesIntelligence:  salesIntelligence,
		AgentScheduler:     agentScheduler,
		ReportService:      reportService,
		ActionQueue:        actionQueue,
		WebhookService:     webhookService,
		CompanyMemory:      companyMemory,
		EmbeddingService:   embeddingService,
		KBService:          kbService,
		SettlementService:  settlementService,
		Marketplace:        marketplaceService,
	}, nil
}
