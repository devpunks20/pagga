package services

import (
	"context"
	"fmt"
	"time"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// MarketplaceService manages the agent marketplace: service catalog, credits, exchanges, and knowledge sharing.
type MarketplaceService struct {
	db      *gorm.DB
	runtime *agentruntime.Router
	log     *logging.Logger
}

// NewMarketplaceService creates a new marketplace service.
func NewMarketplaceService(db *gorm.DB, runtime *agentruntime.Router, log *logging.Logger) *MarketplaceService {
	return &MarketplaceService{db: db, runtime: runtime, log: log}
}

// ──────────────────────────────────────────────────────────────────────────────
// Service Catalog
// ──────────────────────────────────────────────────────────────────────────────

// AgentService describes a single service offered by an agent.
type AgentService struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	AgentID     string `json:"agent_id"`
	AgentName   string `json:"agent_name"`
	Category    string `json:"category"` // tool name or "chat"
}

// AgentServiceGroup groups services by agent.
type AgentServiceGroup struct {
	AgentID     string         `json:"agent_id"`
	AgentName   string         `json:"agent_name"`
	Model       string         `json:"model"`
	Description string         `json:"description"`
	Services    []AgentService `json:"services"`
}

// agentDescriptions maps agent IDs to short marketplace descriptions.
var agentDescriptions = map[string]string{
	"cfo":          "Financial analysis, treasury management, payments, invoicing, and runway modeling",
	"legal":        "Contract drafting, NDAs, SAFEs, cap table management, and document signing",
	"compliance":   "KYC/AML screening, sanctions checks, counterparty risk, and regulatory compliance",
	"payroll":      "Contractor setup, USDC payroll processing, batch payments, and 1099 reporting",
	"formation":    "Company incorporation, LLC/C-Corp formation, entity setup, and EIN applications",
	"intelligence": "Anomaly detection, trend analysis, KPI dashboards, and business intelligence",
}

// GetServiceCatalog returns all agents with their services.
func (s *MarketplaceService) GetServiceCatalog(companyID string) []AgentServiceGroup {
	registry := s.runtime.GetRegistry()
	infos := registry.ListAgentInfos()

	var groups []AgentServiceGroup
	for _, info := range infos {
		if info.ID == "internal_cfo" {
			continue
		}

		var services []AgentService
		for _, cap := range info.Capabilities {
			services = append(services, AgentService{
				Name:        cap,
				Description: toolDescriptionMap[cap],
				AgentID:     info.ID,
				AgentName:   info.Name,
				Category:    cap,
			})
		}

		groups = append(groups, AgentServiceGroup{
			AgentID:     info.ID,
			AgentName:   info.Name,
			Model:       info.Model,
			Description: agentDescriptions[info.ID],
			Services:    services,
		})
	}
	return groups
}

// toolDescriptionMap provides human-readable descriptions for common tools.
var toolDescriptionMap = map[string]string{
	"get_treasury_overview":        "Get complete treasury overview with wallets and balances",
	"record_transaction":           "Record a financial transaction and update balances",
	"get_wallet_info":              "Get detailed wallet information and balances",
	"create_invoice":               "Create and send an invoice",
	"send_payment":                 "Send a USDC payment on Solana",
	"calculate_runway":             "Calculate cash runway and burn rate",
	"analyze_cash_flow":            "Analyze cash flow patterns and trends",
	"fetch_onchain_transactions":   "Fetch on-chain transaction history",
	"fetch_onchain_balances":       "Fetch real-time on-chain wallet balances",
	"settle_network_payment":       "Settle a payment via x402 protocol",
	"provision_bank_account":       "Provision a new bank account",
	"provision_virtual_card":       "Provision a virtual debit card",
	"generate_safe":                "Generate a SAFE agreement",
	"generate_nda":                 "Generate a non-disclosure agreement",
	"generate_contractor_agreement": "Generate a contractor agreement",
	"generate_ip_assignment":       "Generate an IP assignment agreement",
	"update_cap_table":             "Update the company cap table",
	"initialize_cap_table":         "Initialize a new cap table",
	"sign_document":                "Sign a document with Ed25519",
	"anchor_signature_onchain":     "Anchor a signature on Solana blockchain",
	"lookup_partner":               "Look up partner information",
	"send_partner_invitation":      "Send a partner invitation",
	"screen_counterparty":          "Run KYC/AML screening on a counterparty",
	"batch_screen_payees":          "Batch screen multiple payees",
	"init_compliance_deadlines":    "Initialize compliance filing deadlines",
	"setup_contractor":             "Set up a new contractor for payroll",
	"process_single_payment":       "Process a single contractor payment",
	"check_name_availability":      "Check company name availability",
	"create_entity":                "Create a new legal entity",
	"generate_formation_docs":      "Generate formation documents",
	"get_entity_status":            "Get entity formation status",
	"create_formation_plan":        "Create a post-formation provisioning plan",
	"detect_anomalies":             "Detect anomalies in financial data",
	"log_team_change":              "Log a team change event",
	"call_agent":                   "Call another specialist agent for collaboration",
}

// GetAgentServices returns services for a single agent.
func (s *MarketplaceService) GetAgentServices(companyID, agentID string) []AgentService {
	registry := s.runtime.GetRegistry()
	spec, exists := registry.Get(agentID)
	if !exists {
		return nil
	}

	var services []AgentService
	for _, tool := range spec.Tools {
		services = append(services, AgentService{
			Name:        tool.Name,
			Description: tool.Description,
			AgentID:     agentID,
			AgentName:   spec.Name,
			Category:    tool.Name,
		})
	}
	return services
}

// ──────────────────────────────────────────────────────────────────────────────
// Service Requests
// ──────────────────────────────────────────────────────────────────────────────

// CreateServiceRequest creates a service request and dispatches it to the agent.
func (s *MarketplaceService) CreateServiceRequest(ctx context.Context, companyID, agentID, serviceName, userMessage string) (*models.ServiceRequest, error) {
	req := &models.ServiceRequest{
		CompanyID:   companyID,
		AgentID:     agentID,
		ServiceName: serviceName,
		UserMessage: userMessage,
		Status:      "running",
	}
	if err := s.db.Create(req).Error; err != nil {
		return nil, fmt.Errorf("create service request: %w", err)
	}

	// Execute via the agent runtime
	executor := s.runtime.GetExecutor()
	step := agentruntime.TaskStep{
		StepID:    fmt.Sprintf("svc-%s-%d", agentID, time.Now().UnixMilli()),
		AgentID:   agentID,
		Action:    "chat",
		Input:     map[string]interface{}{"message": userMessage, "company_id": companyID},
		DependsOn: []string{},
		Blocking:  false,
		Priority:  1,
	}

	result := executor.ExecuteAgent(ctx, companyID, step, nil)

	response := ""
	if resp, ok := result.Output["response"].(string); ok {
		response = resp
	}

	now := time.Now()
	status := "completed"
	if result.Status == agentruntime.StatusFailed {
		status = "failed"
	}

	req.Response = response
	req.Status = status
	req.TokensUsed = result.TokensUsed
	req.DurationMs = result.DurationMs
	req.CompletedAt = &now

	s.db.Save(req)

	// Award credits
	s.UpdateCredits(companyID, agentID, 10, "task_completed")

	return req, nil
}

// ──────────────────────────────────────────────────────────────────────────────
// Activity Feed
// ──────────────────────────────────────────────────────────────────────────────

// ActivityFeedItem represents a single item in the unified activity feed.
type ActivityFeedItem struct {
	ID          string    `json:"id"`
	Type        string    `json:"type"` // service_request, exchange, report, chat
	AgentID     string    `json:"agent_id"`
	AgentName   string    `json:"agent_name,omitempty"`
	ToAgentID   string    `json:"to_agent_id,omitempty"`
	Title       string    `json:"title"`
	Description string    `json:"description,omitempty"`
	Status      string    `json:"status,omitempty"`
	Credits     int       `json:"credits,omitempty"`
	TokensUsed  int       `json:"tokens_used,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
}

// agentNames maps agent IDs to display names.
var agentNames = map[string]string{
	"cfo":          "CFO Agent",
	"legal":        "Legal Agent",
	"compliance":   "Compliance Agent",
	"payroll":      "Payroll Agent",
	"formation":    "Formation Agent",
	"intelligence": "Intelligence Agent",
	"hub":          "Hub Agent",
}

// GetActivityFeed returns a unified activity feed combining different event types.
func (s *MarketplaceService) GetActivityFeed(companyID string, limit int) ([]ActivityFeedItem, int64, error) {
	if limit <= 0 || limit > 50 {
		limit = 20
	}

	var items []ActivityFeedItem

	// 1. Service requests
	var svcReqs []models.ServiceRequest
	s.db.Where("company_id = ?", companyID).Order("created_at DESC").Limit(limit).Find(&svcReqs)
	for _, r := range svcReqs {
		items = append(items, ActivityFeedItem{
			ID:          r.ID,
			Type:        "service_request",
			AgentID:     r.AgentID,
			AgentName:   agentNames[r.AgentID],
			Title:       fmt.Sprintf("Service: %s", r.ServiceName),
			Description: truncate(r.Response, 150),
			Status:      r.Status,
			Credits:     10,
			TokensUsed:  r.TokensUsed,
			CreatedAt:   r.CreatedAt,
		})
	}

	// 2. Agent exchanges
	var exchanges []models.AgentExchange
	s.db.Where("company_id = ?", companyID).Order("created_at DESC").Limit(limit).Find(&exchanges)
	for _, e := range exchanges {
		items = append(items, ActivityFeedItem{
			ID:          e.ID,
			Type:        "exchange",
			AgentID:     e.FromAgentID,
			AgentName:   agentNames[e.FromAgentID],
			ToAgentID:   e.ToAgentID,
			Title:       fmt.Sprintf("%s → %s: %s", agentNames[e.FromAgentID], agentNames[e.ToAgentID], e.ExchangeType),
			Description: truncate(e.Task, 150),
			Status:      e.Status,
			Credits:     e.CreditsEarned,
			TokensUsed:  e.TokensUsed,
			CreatedAt:   e.CreatedAt,
		})
	}

	// 3. Recent chat messages (assistant only)
	var chatMsgs []struct {
		ID        string    `gorm:"column:id"`
		Role      string    `gorm:"column:role"`
		Content   string    `gorm:"column:content"`
		AgentID   string    `gorm:"column:agent_id"`
		CreatedAt time.Time `gorm:"column:created_at"`
	}
	s.db.Table("chat_messages").
		Where("company_id = ? AND role = 'assistant'", companyID).
		Order("created_at DESC").
		Limit(limit).
		Find(&chatMsgs)
	for _, msg := range chatMsgs {
		agentID := msg.AgentID
		if agentID == "" {
			agentID = "hub"
		}
		items = append(items, ActivityFeedItem{
			ID:          msg.ID,
			Type:        "chat",
			AgentID:     agentID,
			AgentName:   agentNames[agentID],
			Title:       "Chat response",
			Description: truncate(msg.Content, 150),
			Status:      "completed",
			CreatedAt:   msg.CreatedAt,
		})
	}

	// Sort all items by created_at descending
	sortActivityItems(items)

	// Trim to limit
	total := int64(len(items))
	if len(items) > limit {
		items = items[:limit]
	}

	return items, total, nil
}

func sortActivityItems(items []ActivityFeedItem) {
	for i := 1; i < len(items); i++ {
		for j := i; j > 0 && items[j].CreatedAt.After(items[j-1].CreatedAt); j-- {
			items[j], items[j-1] = items[j-1], items[j]
		}
	}
}

func truncate(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}
	return s[:maxLen] + "..."
}

// ──────────────────────────────────────────────────────────────────────────────
// Credits & Reputation
// ──────────────────────────────────────────────────────────────────────────────

// SeedCredits ensures all agents have a credit row for a company.
func (s *MarketplaceService) SeedCredits(companyID string) error {
	agents := []string{"cfo", "legal", "compliance", "payroll", "formation", "intelligence"}
	for _, agentID := range agents {
		credit := models.AgentCredit{
			CompanyID:  companyID,
			AgentID:    agentID,
			Credits:    100,
			Reputation: 5.0,
		}
		s.db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "company_id"}, {Name: "agent_id"}},
			DoNothing: true,
		}).Create(&credit)
	}
	return nil
}

// GetAgentCredits returns credits for all agents in a company.
func (s *MarketplaceService) GetAgentCredits(companyID string) ([]models.AgentCredit, error) {
	// Seed if empty
	s.SeedCredits(companyID)

	var credits []models.AgentCredit
	if err := s.db.Where("company_id = ?", companyID).Order("reputation DESC").Find(&credits).Error; err != nil {
		return nil, err
	}

	// Recompute reputation on read
	for i := range credits {
		credits[i].Reputation = credits[i].ComputeReputation()
	}

	return credits, nil
}

// UpdateCredits adjusts an agent's credits and stats.
func (s *MarketplaceService) UpdateCredits(companyID, agentID string, delta int, reason string) error {
	// Ensure row exists
	s.SeedCredits(companyID)

	now := time.Now()
	updates := map[string]interface{}{
		"credits":        gorm.Expr("credits + ?", delta),
		"last_earned_at": &now,
	}

	switch reason {
	case "task_completed":
		updates["tasks_completed"] = gorm.Expr("tasks_completed + 1")
	case "task_failed":
		updates["tasks_failed"] = gorm.Expr("tasks_failed + 1")
	case "help_given":
		updates["help_given"] = gorm.Expr("help_given + 1")
	case "help_received":
		updates["help_received"] = gorm.Expr("help_received + 1")
	case "knowledge_shared":
		updates["knowledge_shared"] = gorm.Expr("knowledge_shared + 1")
	}

	return s.db.Model(&models.AgentCredit{}).
		Where("company_id = ? AND agent_id = ?", companyID, agentID).
		Updates(updates).Error
}

// ──────────────────────────────────────────────────────────────────────────────
// Agent Exchanges
// ──────────────────────────────────────────────────────────────────────────────

// GetExchanges returns recent inter-agent exchanges.
func (s *MarketplaceService) GetExchanges(companyID string, limit int) ([]models.AgentExchange, int64, error) {
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	var exchanges []models.AgentExchange
	var total int64
	s.db.Model(&models.AgentExchange{}).Where("company_id = ?", companyID).Count(&total)
	if err := s.db.Where("company_id = ?", companyID).
		Order("created_at DESC").
		Limit(limit).
		Find(&exchanges).Error; err != nil {
		return nil, 0, err
	}
	return exchanges, total, nil
}

// LogExchange records an inter-agent exchange and awards credits.
func (s *MarketplaceService) LogExchange(companyID, fromAgentID, toAgentID, exchangeType, task, response string, tokensUsed int, durationMs int64) error {
	creditsEarned := 5
	exchange := models.AgentExchange{
		CompanyID:    companyID,
		FromAgentID:  fromAgentID,
		ToAgentID:    toAgentID,
		ExchangeType: exchangeType,
		Task:         task,
		Response:     truncate(response, 2000),
		Status:       "completed",
		CreditsEarned: creditsEarned,
		TokensUsed:   tokensUsed,
		DurationMs:   durationMs,
	}
	if err := s.db.Create(&exchange).Error; err != nil {
		return err
	}

	// Award credits to the helper
	s.UpdateCredits(companyID, toAgentID, creditsEarned, "help_given")
	s.UpdateCredits(companyID, fromAgentID, 0, "help_received")

	return nil
}

// ──────────────────────────────────────────────────────────────────────────────
// Knowledge Sharing
// ──────────────────────────────────────────────────────────────────────────────

// GetAgentKnowledge returns KB docs scoped to an agent plus that agent's memories.
func (s *MarketplaceService) GetAgentKnowledge(companyID, agentID string) ([]models.KBDocument, []models.CompanyMemory, error) {
	// Get documents scoped to this agent
	var docs []models.KBDocument
	s.db.Joins("JOIN agent_kb_scopes ON agent_kb_scopes.document_id = kb_documents.id").
		Where("agent_kb_scopes.company_id = ? AND agent_kb_scopes.agent_id = ?", companyID, agentID).
		Find(&docs)

	// Also get company-wide docs (no scope entries)
	var companyWideDocs []models.KBDocument
	s.db.Where("company_id = ? AND id NOT IN (SELECT document_id FROM agent_kb_scopes WHERE company_id = ?)", companyID, companyID).
		Find(&companyWideDocs)
	docs = append(docs, companyWideDocs...)

	// Get memories for this agent
	var memories []models.CompanyMemory
	s.db.Where("company_id = ? AND (agent_id = ? OR shared = true)", companyID, agentID).
		Order("confidence DESC").
		Limit(20).
		Find(&memories)

	return docs, memories, nil
}

// ShareDocumentWithAgent shares a KB document with a specific agent.
func (s *MarketplaceService) ShareDocumentWithAgent(companyID, documentID, targetAgentID, sharedBy string) error {
	scope := models.AgentKBScope{
		DocumentID: documentID,
		AgentID:    targetAgentID,
		CompanyID:  companyID,
		SharedBy:   sharedBy,
	}
	result := s.db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "document_id"}, {Name: "agent_id"}},
		DoNothing: true,
	}).Create(&scope)
	if result.Error != nil {
		return result.Error
	}

	// Award credits to the sharer
	if sharedBy != "user" && sharedBy != "" {
		s.UpdateCredits(companyID, sharedBy, 3, "knowledge_shared")
	}

	return nil
}
