package controller

import (
	"pagga_backend/app/internal/middleware"
	"pagga_backend/app/internal/network"

	"github.com/gin-gonic/gin"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
)

// InitRoutes registers all HTTP routes and middlewares on provided Gin engine.
// Routes are without /api/v1 prefix; Nginx strips it when proxying.
func (c *Controller) InitRoutes(router *gin.Engine) *gin.Engine {
	// Healthcheck
	router.GET("/health", c.HealthCheck)

	// Swagger documentation (public)
	router.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler, ginSwagger.URL("/api/v1/swagger/doc.json")))

	// Public routes (without authorization)
	privyController := NewPrivyController(c.services.Auth, c.log, c.db)
	router.POST("/privy/authenticate", privyController.Authenticate)
	router.POST("/webhook/privy", HandlePrivyWebhook(c.services.Auth, c.cfg, c.log, c.db))

	authController := NewAuthController(c.services.Auth)
	router.POST("/auth/refresh", authController.HandleRefreshBearer)

	router.GET("/contracts/view/:token", c.ViewContractByToken)
	router.GET("/contracts/public/:token", c.ViewPublicContract)
	router.GET("/invite/:token", c.GetInvitationDetails)

	// Protected API routes (with JWT)
	api := router.Group("")
	api.Use(middleware.JWTAuthMiddleware(c.cfg, c.db))
	{
		// Users
		api.GET("/users/me", c.GetCurrentUser)
		api.GET("/users/me/status", c.GetCurrentUserStatus)

		// Contracts
		api.GET("/contracts", c.GetContracts)
		api.POST("/contracts", c.CreateContract)
		api.GET("/contracts/search", c.SearchContracts)
		api.GET("/contracts/by-status", c.GetContractsByStatus)
		api.GET("/contracts/by-category", c.GetContractsByCategory)
		api.GET("/contracts/pending", c.GetPendingContracts)
		api.GET("/contracts/template/:templateId", c.GetContractsByTemplate)
		api.GET("/contracts/:id", c.GetContractByID)
		api.PUT("/contracts/:id", c.UpdateContract)
		api.DELETE("/contracts/:id", c.DeleteContract)
		api.PUT("/contracts/:id/status", c.UpdateContractStatus)
		api.POST("/contracts/:id/share", c.ShareContract)
		api.POST("/contracts/:id/public-share", c.GeneratePublicShareLink)
		api.POST("/contracts/:id/upload", c.UploadContractFile)
		api.GET("/contracts/:id/signatures", c.GetContractSignatures)
		api.POST("/contracts/:id/sign", c.SignContract)
		api.POST("/contracts/:id/request-signatures", c.RequestSignatures)

		// Templates
		api.GET("/templates", c.GetTemplates)
		api.GET("/templates/:id", c.GetTemplate)
		api.POST("/templates", c.CreateTemplate)
		api.PUT("/templates/:id", c.UpdateTemplate)
		api.DELETE("/templates/:id", c.DeleteTemplate)

		// Companies
		api.GET("/companies", c.GetCompanies)
		api.POST("/companies", c.CreateCompany)
		api.GET("/companies/:id", c.GetCompanyByID)
		api.PUT("/companies/:id", c.UpdateCompany)
		api.DELETE("/companies/:id", c.DeleteCompany)

		// Team Management
		api.GET("/team/members", c.GetTeamMembers)
		api.POST("/team/members/invite", c.InviteTeamMember)
		api.GET("/team/members/:id", c.GetTeamMemberByID)
		api.PUT("/team/members/:id", c.UpdateTeamMember)
		api.PUT("/team/members/:id/role", c.UpdateTeamMemberRole)
		api.DELETE("/team/members/:id", c.DeleteTeamMember)
		api.POST("/team/members/:id/resend-invite", c.ResendTeamInvitation)
		api.POST("/team/invitations/:token/accept", c.AcceptTeamInvitation)
		api.GET("/team/me/permissions", c.GetMyPermissions)

		// Invoices
		api.GET("/invoices", c.GetInvoices)
		api.POST("/invoices", c.CreateInvoice)
		api.GET("/invoices/:id", c.GetInvoiceByID)
		api.PUT("/invoices/:id", c.UpdateInvoice)
		api.PUT("/invoices/:id/status", c.UpdateInvoiceStatus)
		api.DELETE("/invoices/:id", c.DeleteInvoice)

		// Reimbursements
		api.GET("/reimbursements", c.GetReimbursements)
		api.POST("/reimbursements", c.CreateReimbursement)
		api.GET("/reimbursements/:id", c.GetReimbursementByID)
		api.PUT("/reimbursements/:id", c.UpdateReimbursement)
		api.POST("/reimbursements/:id/approve", c.ApproveReimbursement)
		api.POST("/reimbursements/:id/reject", c.RejectReimbursement)
		api.POST("/reimbursements/:id/receipt/upload", c.UploadReceiptFile)

		// Chat
		api.POST("/chat/message", c.SendMessage)
		api.POST("/chat/questions", c.GenerateQuestions)

		// Agent Runtime Chat
		api.POST("/chat/agent/message", c.SendAgentMessage)
		api.POST("/chat/agent/message/stream", c.SendAgentMessageStream)
		api.GET("/chat/agent/history", c.GetChatHistory)
		api.GET("/chat/agent/audit", c.GetAgentAuditLog)

		// Agent Feedback (thumbs up/down on messages)
		feedbackCtrl := NewFeedbackController(c.db, c.services.AgentRuntime, c.services.CompanyMemory, c.log)
		api.POST("/chat/agent/feedback", feedbackCtrl.SubmitFeedback)
		api.GET("/chat/agent/feedback/stats", feedbackCtrl.GetFeedbackStats)

		// Agent Reports & Activity
		api.GET("/agent/reports", c.GetAgentReports)
		api.GET("/agent/activity", c.GetAgentActivity)
		api.GET("/agent/stats", c.GetAgentStats)
		api.GET("/agent/activity/unified", c.GetUnifiedActivityFeed)
		api.GET("/agent/dashboard-summary", c.GetDashboardSummary)

		// Agent Runtime — Direct Agent Access (Hub & Spoke)
		agentsAPICtrl := NewAgentsAPIController(c.services.AgentRuntime)
		api.GET("/agent-runtime/agents", agentsAPICtrl.ListRuntimeAgents)
		api.GET("/agent-runtime/agents/:agent_id", agentsAPICtrl.GetRuntimeAgent)
		api.POST("/agent-runtime/agents/:agent_id/message", agentsAPICtrl.DirectAgentMessage)

		// Notifications
		api.GET("/notifications", c.GetNotifications)
		api.GET("/notifications/unread", c.GetUnreadNotifications)
		api.GET("/notifications/summary", c.GetNotificationSummary)
		api.PUT("/notifications/:id/read", c.MarkNotificationAsRead)
		api.PUT("/notifications/read-all", c.MarkAllNotificationsAsRead)

		// Partners & Agents Marketplace
		partnersAgentsCtrl := NewPartnersAgentsController(
			c.services.PartnerService,
			c.services.AgentsMarketplace,
			c.services.AgentTaskExecutor,
			c.log,
			c.services.PrivyWallet,
		)

		// Agents Marketplace (no path params)
		api.GET("/agents", partnersAgentsCtrl.ListAgents)
		api.GET("/agents/:id", partnersAgentsCtrl.GetAgent)

		// Partner Management (list and create first, then specific paths, then wildcard)
		api.POST("/partners", partnersAgentsCtrl.CreatePartner)
		api.POST("/partners/import", partnersAgentsCtrl.ImportPartner)
		api.GET("/partners", partnersAgentsCtrl.ListPartners)
		api.GET("/partners/external/:externalId", partnersAgentsCtrl.GetPartnerByExternalID)

		// Partner-Agent Connections (use :id consistently)
		api.GET("/partners/:id/agents", partnersAgentsCtrl.ListPartnerAgents)
		api.POST("/partners/:id/agents", partnersAgentsCtrl.ConnectAgent)
		api.DELETE("/partners/:id/agents/:agentId", partnersAgentsCtrl.DisconnectAgent)
		api.PUT("/partners/:id/agents/:agentId/config", partnersAgentsCtrl.UpdateAgentConfig)

		// Agent Task Execution
		api.POST("/partners/:id/agents/:agentId/trigger", partnersAgentsCtrl.TriggerAgent)
		api.GET("/partners/:id/agents/:agentId/tasks", partnersAgentsCtrl.GetAgentTasks)

		// Partner wildcard routes LAST
		api.GET("/partners/:id", partnersAgentsCtrl.GetPartner)
		api.PUT("/partners/:id", partnersAgentsCtrl.UpdatePartner)
		api.PATCH("/partners/:id", partnersAgentsCtrl.UpdatePartner)
		api.DELETE("/partners/:id", partnersAgentsCtrl.DeletePartner)

		// Partner Invitations
		api.POST("/partners/invite", c.SendPartnerInvitation)
		api.POST("/partners/invitation/:token/accept", c.AcceptPartnerInvitation)
		api.POST("/partners/invitation/:token/decline", c.DeclinePartnerInvitation)

		// Incorporations
		api.POST("/partners/:id/incorporate", c.StartIncorporation)
		api.GET("/partners/:id/incorporate", c.GetIncorporation)
		api.PUT("/partners/:id/incorporate", c.UpdateIncorporation)
		api.POST("/partners/:id/incorporate/sign", c.SignIncorporation)
		api.GET("/partners/:id/incorporate/documents", c.GetIncorporationDocuments)
		api.GET("/partners/:id/incorporate/documents/:docId/download", c.DownloadIncorporationDocument)
		api.GET("/partners/:id/incorporate/documents/preview", c.PreviewIncorporationDocument)

		// x402 Payment Protocol & Solana Integration
		x402SolanaCtrl := NewX402SolanaController(c.services.X402, c.services.Solana)

		// x402 Invoice Management
		api.POST("/x402/invoices", x402SolanaCtrl.CreateInvoice)
		api.POST("/x402/invoices/:invoice_id/verify", x402SolanaCtrl.VerifyPayment)
		api.GET("/x402/invoices/:invoice_id/status", x402SolanaCtrl.GetInvoiceStatus)

		// Solana Wallet Integration
		api.GET("/solana/wallets/:address/balance", x402SolanaCtrl.GetWalletBalance)
		api.GET("/solana/wallets/:address/transactions", x402SolanaCtrl.GetTransactionHistory)
		api.POST("/solana/wallets/:address/analyze", x402SolanaCtrl.AnalyzeWallet)
		api.GET("/solana/wallets/mock", x402SolanaCtrl.GetMockWalletData)

		// Treasury Dashboard Endpoints (authenticated)
		treasuryCtrl := NewTreasuryController(c.db, c.services.Solana)
		api.GET("/treasury/overview", treasuryCtrl.GetTreasuryOverview)
		api.GET("/treasury/transactions", treasuryCtrl.GetTreasuryTransactions)
		api.GET("/treasury/wallets", treasuryCtrl.GetTreasuryWallets)
		api.POST("/treasury/seed", treasuryCtrl.SeedTreasury)
		api.POST("/treasury/send", treasuryCtrl.SendPayment)
		api.POST("/treasury/request", treasuryCtrl.RequestPayment)

		// Grid — Stablecoin Treasury via Squads
		gridCtrl := NewGridController(c.services.Grid, c.log)
		api.POST("/grid/accounts", gridCtrl.CreateAccount)
		api.GET("/grid/accounts/:address/balances", gridCtrl.GetBalances)
		api.GET("/grid/accounts/:address/transfers", gridCtrl.GetTransfers)
		api.POST("/grid/accounts/:address/payment-intent", gridCtrl.CreatePaymentIntent)
		api.POST("/grid/accounts/:address/spending-limits", gridCtrl.CreateSpendingLimit)
		api.GET("/grid/accounts/:address/spending-limits", gridCtrl.GetSpendingLimits)
		api.POST("/grid/accounts/:address/standing-orders", gridCtrl.CreateStandingOrder)
		api.GET("/grid/accounts/:address/standing-orders", gridCtrl.GetStandingOrders)
		api.DELETE("/grid/accounts/:address/standing-orders/:orderId", gridCtrl.CancelStandingOrder)

		// Formation
		RegisterFormationRoutes(api, c.db, c.services.PaggaService)

		// API Key Management (authenticated)
		apiKeyCtrl := NewAPIKeyController(c.db)
		api.POST("/api-keys", apiKeyCtrl.GenerateAPIKey)
		api.GET("/api-keys", apiKeyCtrl.ListAPIKeys)
		api.DELETE("/api-keys/:id", apiKeyCtrl.RevokeAPIKey)
		api.POST("/api-keys/:id/topup", apiKeyCtrl.TopUpAPIKey)
		api.GET("/api-keys/usage", apiKeyCtrl.GetUsageSummary)
		api.GET("/agent-budgets", apiKeyCtrl.GetAgentBudgets)
		api.GET("/agent-payments", apiKeyCtrl.GetAgentPayments)

		// Sales Intelligence
		siCtrl := NewSalesIntelligenceController(c.services.SalesIntelligence, c.log)
		api.POST("/sales-intelligence/cycles", siCtrl.TriggerCycle)
		api.GET("/sales-intelligence/cycles", siCtrl.ListCycles)
		api.GET("/sales-intelligence/cycles/:id", siCtrl.GetCycle)
		api.GET("/sales-intelligence/cycles/:id/assessments", siCtrl.GetAssessments)
		api.GET("/sales-intelligence/cycles/:id/questionnaires", siCtrl.GetQuestionnaires)
		api.POST("/sales-intelligence/cycles/:id/questionnaires", siCtrl.SubmitQuestionnaire)
		api.POST("/sales-intelligence/cycles/:id/compile", siCtrl.CompileReport)
		api.GET("/sales-intelligence/cycles/:id/action-items", siCtrl.GetActionItems)
		api.PUT("/sales-intelligence/action-items/:id", siCtrl.UpdateActionItem)
		api.GET("/sales-intelligence/cycles/:id/proposals", siCtrl.GetProposals)
		api.PUT("/sales-intelligence/proposals/:id", siCtrl.UpdateProposal)
		api.GET("/sales-intelligence/signals", siCtrl.GetSignals)
		api.PUT("/sales-intelligence/signals/:id", siCtrl.UpdateSignal)

		// Agent Actions & Provisioning
		api.GET("/agent-actions", c.GetAgentActions)
		api.GET("/agent-actions/:id", c.GetAgentAction)
		api.POST("/agent-actions/:id/approve", c.ApproveAgentAction)
		api.POST("/agent-actions/:id/reject", c.RejectAgentAction)
		api.GET("/provisioning-plans", c.GetProvisioningPlans)
		api.GET("/provisioning-plans/:id", c.GetProvisioningPlan)
		api.GET("/company-features", c.GetCompanyFeatures)
		api.GET("/activity-feed", c.GetActivityFeed)
		api.POST("/agent-events/trigger", c.TriggerAgentEvent)

		// Formation feature selection (post-formation provisioning)
		api.GET("/formation/workflow/:workflowId/features", c.GetDefaultFeatures)
		api.POST("/formation/workflow/:workflowId/features", c.ConfirmFeatures)

		// Admin — Wallet Provisioning
		api.POST("/admin/wallets/provision", c.ProvisionWallets)

		// Reports
		RegisterReportRoutes(api, c.services.ReportService, c.log)

		// Company Memory (institutional memory)
		RegisterMemoryRoutes(api, c.services.CompanyMemory, c.log)

		// Knowledge Base (RAG)
		RegisterKBRoutes(api, c.services.KBService, c.log)

		// Agent Marketplace
		RegisterMarketplaceRoutes(api, c.services.Marketplace, c.log)

		// x402 Settlements (trust-gated agent payments)
		RegisterSettlementRoutes(api, c.services.SettlementService, c.log)

		// Admin — Pagga Wholesale Orders
		RegisterPaggaOrderRoutes(api, c.services.PaggaService, c.log)

		// ── Pagga Agent Network (authenticated) ──────────────────────
		networkCtrl := NewNetworkController(c.db, c.cfg.AppConfig.Claude.APIKey, c.log)

		// Network node management
		api.POST("/network/node/register", networkCtrl.RegisterNode)
		api.GET("/network/node/discover", networkCtrl.DiscoverNodes)
		api.GET("/network/node/:id/card", networkCtrl.GetNodeCard)

		// Agent-to-agent communication
		api.POST("/network/session/create", networkCtrl.CreateSession)
		api.POST("/network/message/send", networkCtrl.SendNetworkMessage)
		api.GET("/network/session/:id/messages", networkCtrl.GetSessionMessages)

		// Settlement
		api.POST("/network/settle", networkCtrl.InitiateSettlement)
		api.GET("/network/settlement/:id", networkCtrl.GetSettlement)

		// Network stats (authenticated)
		api.GET("/network/stats", networkCtrl.GetNetworkStats)

		// Reports
		api.GET("/network/report/:session_id", networkCtrl.GetReport)

		// Demo
		api.POST("/network/demo/start", networkCtrl.StartDemo)
		api.GET("/network/demo/status/:id", networkCtrl.GetDemoStatus)

		// WebSocket (public but tied to session)
		router.GET("/network/ws/:session_code", networkCtrl.HandleWebSocket)
	}

	// x402 Payment Protocol (public — no auth, payment IS the auth)
	treasuryCtrl := NewTreasuryController(c.db, c.services.Solana)
	router.GET("/x402/pay/:resource_type/:resource_id", treasuryCtrl.HandleX402PaymentRequest)

	// ── Public x402 API (payment-gated, no JWT) ──────────────────────
	// External developers and agents pay per-request via x402 (USDC on Solana)
	// or use a prepaid API key. No JWT authentication needed.
	x402Gateway := middleware.NewX402Gateway(c.services.Pricing, c.services.Pricing.Network, c.db)
	x402ApiCtrl := NewX402APIController(c.services.AgentRuntime, c.services.Solana, c.services.Pricing, c.db)

	// Public pricing endpoint (free, no payment needed)
	router.GET("/x402/api/pricing", x402ApiCtrl.HandleGetPricing)

	// Public API key creation (free, no payment or JWT needed)
	apiKeyCtrlPublic := NewAPIKeyController(c.db)
	router.POST("/x402/api/keys/create", apiKeyCtrlPublic.GeneratePublicAPIKey)

	// x402 network controller (reuses NetworkService + webhooks)
	x402NetworkSvc := network.NewNetworkService(c.db, c.cfg.AppConfig.Claude.APIKey, c.log)
	x402NetworkSvc.WebhookService = c.services.WebhookService
	x402NetworkCtrl := NewX402NetworkController(x402NetworkSvc, c.db, c.services.WebhookService)

	// Payment-gated public API endpoints
	x402Api := router.Group("/x402/api")
	x402Api.Use(x402Gateway.Middleware())
	{
		x402Api.POST("/chat/message", x402ApiCtrl.HandlePublicChat)
		x402Api.POST("/wallets/:address/analyze", x402ApiCtrl.HandlePublicWalletAnalysis)

		// Agent Network (payment-gated, no JWT)
		x402Api.POST("/network/node/register", x402NetworkCtrl.RegisterExternalNode)
		x402Api.GET("/network/node/discover", x402NetworkCtrl.DiscoverNodes)
		x402Api.GET("/network/node/mine", x402NetworkCtrl.GetMyNodes)
		x402Api.GET("/network/node/:id/card", x402NetworkCtrl.GetNodeCard)
		x402Api.POST("/network/session/create", x402NetworkCtrl.CreateSession)
		x402Api.POST("/network/message/send", x402NetworkCtrl.SendNetworkMessage)
		x402Api.GET("/network/session/:id/messages", x402NetworkCtrl.GetSessionMessages)
		x402Api.POST("/network/settle", x402NetworkCtrl.InitiateSettlement)

		// Formation (payment-gated for API key users)
		formationCtrl := NewFormationController(c.db, c.services.PaggaService)
		x402Api.POST("/formation/incorporate", formationCtrl.StartIncorporation)
		x402Api.GET("/formation/workflow/:workflowId", formationCtrl.GetWorkflowStatus)

		// Webhooks (payment-gated)
		x402Api.POST("/network/webhooks", x402NetworkCtrl.RegisterWebhook)
		x402Api.GET("/network/webhooks", x402NetworkCtrl.ListWebhooks)
		x402Api.DELETE("/network/webhooks/:id", x402NetworkCtrl.DeleteWebhook)
		x402Api.GET("/network/webhooks/:id/deliveries", x402NetworkCtrl.GetWebhookDeliveries)

		// Network stats (payment-gated)
		x402Api.GET("/network/stats", x402NetworkCtrl.GetNetworkStats)
	}

	return router
}
