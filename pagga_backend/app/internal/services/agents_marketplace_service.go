package services

import (
	"fmt"
	"time"

	"pagga_backend/app/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentsMarketplaceService handles AI agents marketplace operations
type AgentsMarketplaceService struct {
	db *gorm.DB
}

// NewAgentsMarketplaceService creates a new agents marketplace service
func NewAgentsMarketplaceService(db *gorm.DB) *AgentsMarketplaceService {
	return &AgentsMarketplaceService{db: db}
}

// ListAgents returns available agents with filters
func (ams *AgentsMarketplaceService) ListAgents(filters map[string]interface{}) ([]models.AIAgent, error) {
	var agents []models.AIAgent

	query := ams.db.Model(&models.AIAgent{})

	// Apply filters
	if category, ok := filters["category"].(string); ok && category != "" {
		query = query.Where("category = ?", category)
	}
	if status, ok := filters["status"].(string); ok && status != "" {
		query = query.Where("status = ?", status)
	}
	if pricingModel, ok := filters["pricingModel"].(string); ok && pricingModel != "" {
		query = query.Where("pricing_model = ?", pricingModel)
	}

	// Order: featured first, then by total partners
	query = query.Order("is_featured DESC, total_partners DESC")

	if err := query.Find(&agents).Error; err != nil {
		return nil, err
	}

	return agents, nil
}

// GetAgent retrieves agent details by ID
func (ams *AgentsMarketplaceService) GetAgent(agentID uint) (*models.AIAgent, error) {
	var agent models.AIAgent

	if err := ams.db.First(&agent, agentID).Error; err != nil {
		return nil, err
	}

	return &agent, nil
}

// GetAgentBySlug retrieves agent by slug
func (ams *AgentsMarketplaceService) GetAgentBySlug(slug string) (*models.AIAgent, error) {
	var agent models.AIAgent

	if err := ams.db.Where("slug = ?", slug).First(&agent).Error; err != nil {
		return nil, err
	}

	return &agent, nil
}

// ConnectAgentRequest represents agent connection data
type ConnectAgentRequest struct {
	AgentID     uint                   `json:"agentId"`
	Config      map[string]interface{} `json:"config,omitempty"`
	Triggers    map[string]interface{} `json:"triggers,omitempty"`
	Constraints map[string]interface{} `json:"constraints,omitempty"`
}

// ConnectAgent connects an agent to a partner
func (ams *AgentsMarketplaceService) ConnectAgent(partnerID uint, req ConnectAgentRequest) (*models.PartnerAgent, error) {
	// Check if already connected
	var existing models.PartnerAgent
	err := ams.db.Where("partner_id = ? AND agent_id = ?", partnerID, req.AgentID).First(&existing).Error
	if err == nil {
		return nil, fmt.Errorf("agent already connected to this partner")
	}

	// Create connection
	partnerAgent := &models.PartnerAgent{
		ExternalID:   uuid.New().String(),
		PartnerID:    partnerID,
		AgentID:      req.AgentID,
		Config:       req.Config,
		Triggers:     req.Triggers,
		Constraints:  req.Constraints,
		Status:       "active",
		ConnectedAt:  time.Now(),
	}

	if err := ams.db.Create(partnerAgent).Error; err != nil {
		return nil, fmt.Errorf("failed to connect agent: %w", err)
	}

	// Increment agent's total partners count
	ams.db.Model(&models.AIAgent{}).Where("id = ?", req.AgentID).UpdateColumn("total_partners", gorm.Expr("total_partners + 1"))

	// Load relationships
	ams.db.Preload("Agent").Preload("Partner").First(partnerAgent, partnerAgent.ID)

	return partnerAgent, nil
}

// DisconnectAgent disconnects an agent from a partner
func (ams *AgentsMarketplaceService) DisconnectAgent(partnerID uint, agentID uint) error {
	var partnerAgent models.PartnerAgent

	// Find connection
	if err := ams.db.Where("partner_id = ? AND agent_id = ?", partnerID, agentID).First(&partnerAgent).Error; err != nil {
		return fmt.Errorf("agent connection not found")
	}

	// Update status and disconnection time
	now := time.Now()
	partnerAgent.Status = "disconnected"
	partnerAgent.DisconnectedAt = &now

	if err := ams.db.Save(&partnerAgent).Error; err != nil {
		return fmt.Errorf("failed to disconnect agent: %w", err)
	}

	// Decrement agent's total partners count
	ams.db.Model(&models.AIAgent{}).Where("id = ?", agentID).UpdateColumn("total_partners", gorm.Expr("total_partners - 1"))

	return nil
}

// UpdateAgentConfig updates agent configuration for a partner
func (ams *AgentsMarketplaceService) UpdateAgentConfig(partnerID uint, agentID uint, updates map[string]interface{}) (*models.PartnerAgent, error) {
	var partnerAgent models.PartnerAgent

	// Find connection
	if err := ams.db.Where("partner_id = ? AND agent_id = ?", partnerID, agentID).First(&partnerAgent).Error; err != nil {
		return nil, fmt.Errorf("agent connection not found")
	}

	// Update fields
	if err := ams.db.Model(&partnerAgent).Updates(updates).Error; err != nil {
		return nil, fmt.Errorf("failed to update agent config: %w", err)
	}

	return &partnerAgent, nil
}

// ListPartnerAgents returns all connected agents for a partner
func (ams *AgentsMarketplaceService) ListPartnerAgents(partnerID uint) ([]models.PartnerAgent, error) {
	var partnerAgents []models.PartnerAgent

	if err := ams.db.Preload("Agent").
		Where("partner_id = ? AND status != 'disconnected'", partnerID).
		Find(&partnerAgents).Error; err != nil {
		return nil, err
	}

	return partnerAgents, nil
}

// GetPartnerAgent retrieves a specific partner-agent connection
func (ams *AgentsMarketplaceService) GetPartnerAgent(partnerID uint, agentID uint) (*models.PartnerAgent, error) {
	var partnerAgent models.PartnerAgent

	if err := ams.db.Preload("Agent").Preload("Partner").
		Where("partner_id = ? AND agent_id = ?", partnerID, agentID).
		First(&partnerAgent).Error; err != nil {
		return nil, err
	}

	return &partnerAgent, nil
}

// InitializeMarketplace seeds the database with default agents
func (ams *AgentsMarketplaceService) InitializeMarketplace() error {
	// Check if agents already exist
	var count int64
	ams.db.Model(&models.AIAgent{}).Count(&count)
	if count > 0 {
		return nil // Already initialized
	}

	// Default agents
	agents := []models.AIAgent{
		{
			ExternalID:   uuid.New().String(),
			Name:         "Contract Generator",
			Slug:         "contract-generator",
			Description:  "Automatically generates legal contracts using AI. Supports NDAs, service agreements, employment contracts, and custom templates.",
			Category:     "Legal",
			Icon:         "FileText",
			Capabilities: []string{"Generate contracts from templates", "Custom clause suggestions", "Multi-party contract support"},
			SupportedTasks: []string{"generate_contract", "fill_template"},
			PricingModel:  "usage",
			PriceAmount:   5.00,
			PriceCurrency: "USD",
			PriceUnit:     "per contract",
			ConfigSchema: map[string]interface{}{
				"type": "object",
				"properties": map[string]interface{}{
					"autoGenerate": map[string]interface{}{
						"type":        "boolean",
						"description": "Auto-generate contracts when triggered",
					},
					"defaultTemplate": map[string]interface{}{
						"type":        "string",
						"description": "Default contract template ID",
					},
				},
			},
			DefaultConfig: map[string]interface{}{
				"autoGenerate":    false,
				"defaultTemplate": "template-nda-001",
			},
			TotalPartners:       1243,
			TotalTasksCompleted: 15678,
			AvgSavingsAmount:    8,
			AvgSavingsUnit:      "hours/week",
			UptimePercentage:    99.9,
			Status:              "active",
			IsFeatured:          true,
			ProviderName:        "Pagga AI",
		},
		{
			ExternalID:   uuid.New().String(),
			Name:         "Invoice Automation",
			Slug:         "invoice-automation",
			Description:  "Automates invoice processing, payment tracking, and collections. Integrates with accounting systems.",
			Category:     "Financial",
			Icon:         "Receipt",
			Capabilities: []string{"Auto-generate invoices", "Payment reminders", "Expense tracking"},
			SupportedTasks: []string{"generate_invoice", "track_payment", "send_reminder"},
			PricingModel:  "subscription",
			PriceAmount:   29.00,
			PriceCurrency: "USD",
			PriceUnit:     "per month",
			ConfigSchema: map[string]interface{}{
				"type": "object",
				"properties": map[string]interface{}{
					"autoSend": map[string]interface{}{
						"type":        "boolean",
						"description": "Automatically send invoices to clients",
					},
					"reminderDays": map[string]interface{}{
						"type":        "number",
						"description": "Days before due date to send reminders",
					},
				},
			},
			DefaultConfig: map[string]interface{}{
				"autoSend":     true,
				"reminderDays": 7,
			},
			TotalPartners:       987,
			TotalTasksCompleted: 23456,
			AvgSavingsAmount:    12,
			AvgSavingsUnit:      "hours/week",
			UptimePercentage:    99.5,
			Status:              "active",
			IsFeatured:          true,
			ProviderName:        "Pagga AI",
		},
		{
			ExternalID:   uuid.New().String(),
			Name:         "Compliance Monitor",
			Slug:         "compliance-monitor",
			Description:  "Monitors regulatory compliance, tracks deadlines, and generates compliance reports.",
			Category:     "Legal",
			Icon:         "Shield",
			Capabilities: []string{"Compliance tracking", "Deadline monitoring", "BOI reporting"},
			SupportedTasks: []string{"check_compliance", "generate_report"},
			PricingModel:  "subscription",
			PriceAmount:   49.00,
			PriceCurrency: "USD",
			PriceUnit:     "per month",
			ConfigSchema: map[string]interface{}{
				"type": "object",
				"properties": map[string]interface{}{
					"jurisdictions": map[string]interface{}{
						"type":        "array",
						"description": "Jurisdictions to monitor",
					},
				},
			},
			DefaultConfig: map[string]interface{}{
				"jurisdictions": []string{"DE", "CA"},
			},
			TotalPartners:       456,
			TotalTasksCompleted: 8934,
			AvgSavingsAmount:    15,
			AvgSavingsUnit:      "hours/month",
			UptimePercentage:    99.8,
			Status:              "active",
			IsFeatured:          false,
			ProviderName:        "Pagga AI",
		},
		{
			ExternalID:   uuid.New().String(),
			Name:         "CFO Assistant",
			Slug:         "cfo-assistant",
			Description:  "AI-powered financial operations assistant for bookkeeping, forecasting, and financial reports.",
			Category:     "Financial",
			Icon:         "TrendingUp",
			Capabilities: []string{"Financial forecasting", "Budget management", "Cash flow analysis"},
			SupportedTasks: []string{"generate_forecast", "analyze_cashflow"},
			PricingModel:  "subscription",
			PriceAmount:   99.00,
			PriceCurrency: "USD",
			PriceUnit:     "per month",
			ConfigSchema: map[string]interface{}{},
			DefaultConfig: map[string]interface{}{},
			TotalPartners:       234,
			TotalTasksCompleted: 4521,
			AvgSavingsAmount:    2000,
			AvgSavingsUnit:      "$/month",
			UptimePercentage:    99.7,
			Status:              "beta",
			IsFeatured:          false,
			ProviderName:        "Pagga AI",
		},
		{
			ExternalID:   uuid.New().String(),
			Name:         "Payroll Processor",
			Slug:         "payroll-processor",
			Description:  "Automates payroll processing for employees and contractors with multi-currency support.",
			Category:     "Operations",
			Icon:         "DollarSign",
			Capabilities: []string{"Payroll processing", "Contractor payments", "Tax calculations"},
			SupportedTasks: []string{"process_payroll", "pay_contractor"},
			PricingModel:  "usage",
			PriceAmount:   2.00,
			PriceCurrency: "USD",
			PriceUnit:     "per payment",
			ConfigSchema: map[string]interface{}{},
			DefaultConfig: map[string]interface{}{},
			TotalPartners:       678,
			TotalTasksCompleted: 12345,
			AvgSavingsAmount:    20,
			AvgSavingsUnit:      "hours/month",
			UptimePercentage:    99.6,
			Status:              "active",
			IsFeatured:          false,
			ProviderName:        "Pagga AI",
		},
		{
			ExternalID:   uuid.New().String(),
			Name:         "Intelligence Dashboard",
			Slug:         "intelligence-dashboard",
			Description:  "Generates business intelligence reports, analytics, and insights from your data.",
			Category:     "Operations",
			Icon:         "BarChart",
			Capabilities: []string{"Data analytics", "Custom reports", "Trend analysis"},
			SupportedTasks: []string{"generate_report", "analyze_data"},
			PricingModel:  "free",
			PriceAmount:   0,
			PriceCurrency: "USD",
			PriceUnit:     "",
			ConfigSchema: map[string]interface{}{},
			DefaultConfig: map[string]interface{}{},
			TotalPartners:       1890,
			TotalTasksCompleted: 34567,
			AvgSavingsAmount:    10,
			AvgSavingsUnit:      "hours/week",
			UptimePercentage:    99.9,
			Status:              "active",
			IsFeatured:          true,
			ProviderName:        "Pagga AI",
		},
	}

	// Create all agents
	for _, agent := range agents {
		if err := ams.db.Create(&agent).Error; err != nil {
			return fmt.Errorf("failed to create agent %s: %w", agent.Name, err)
		}
	}

	return nil
}
