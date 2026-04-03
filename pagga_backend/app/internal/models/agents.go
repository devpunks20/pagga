package models

import (
	"time"
)

// AIAgent represents an AI agent in the marketplace
type AIAgent struct {
	ID                  uint      `gorm:"primaryKey" json:"id"`
	ExternalID          string    `gorm:"uniqueIndex;not null" json:"externalId"`
	Name                string    `gorm:"not null" json:"name"`
	Slug                string    `gorm:"uniqueIndex;not null" json:"slug"`
	AgentType           string    `gorm:"not null" json:"agentType"` // formation_agent, legal_agent, cfo_agent, etc.
	Category            string    `json:"category"` // Legal, Financial, Operations
	Description         string    `json:"description"`
	Capabilities        JSONArray `gorm:"type:jsonb" json:"capabilities"`
	PricingModel        string    `json:"pricingModel"` // free, usage, subscription
	PricePerTask        float64   `json:"pricePerTask,omitempty"`
	SubscriptionPrice   float64   `json:"subscriptionPrice,omitempty"`
	ConfigSchema        JSONB     `gorm:"type:jsonb" json:"configSchema,omitempty"`
	DefaultConfig       JSONB     `gorm:"type:jsonb" json:"defaultConfig,omitempty"`
	Status              string    `gorm:"default:'active'" json:"status"` // active, beta, coming-soon, deprecated
	Version             string    `json:"version"`
	RequiresApproval    bool      `gorm:"default:false" json:"requiresApproval"`
	AutomationLevel     string    `json:"automationLevel"` // manual, semi-auto, fully-auto
	AverageDuration     int       `json:"averageDuration"` // seconds
	SuccessRate         float64   `json:"successRate"` // percentage
	TotalExecutions     int       `gorm:"default:0" json:"totalExecutions"`
	Icon                string    `json:"icon,omitempty"`
	Documentation       string    `json:"documentation,omitempty"`
	SupportedTasks      JSONArray `gorm:"type:jsonb" json:"supportedTasks,omitempty"`
	ProviderName        string    `json:"providerName,omitempty"`
	PriceAmount         float64   `json:"priceAmount,omitempty"`
	PriceCurrency       string    `json:"priceCurrency,omitempty"`
	PriceUnit           string    `json:"priceUnit,omitempty"`
	TotalPartners       int       `gorm:"default:0" json:"totalPartners"`
	TotalTasksCompleted int       `gorm:"default:0" json:"totalTasksCompleted"`
	AvgSavingsAmount    float64   `json:"avgSavingsAmount,omitempty"`
	AvgSavingsUnit      string    `json:"avgSavingsUnit,omitempty"`
	UptimePercentage    float64   `json:"uptimePercentage,omitempty"`
	IsFeatured          bool      `gorm:"default:false" json:"isFeatured"`
	CreatedAt           time.Time `json:"createdAt"`
	UpdatedAt           time.Time `json:"updatedAt"`
}

// PartnerAgent represents a connection between a Partner and an AI Agent
type PartnerAgent struct {
	ID              uint       `gorm:"primaryKey" json:"id"`
	ExternalID      string     `gorm:"uniqueIndex;not null" json:"externalId"`
	PartnerID       uint       `gorm:"index;not null" json:"partnerId"`
	AgentID         uint       `gorm:"index;not null" json:"agentId"`
	Status          string     `gorm:"default:'active'" json:"status"` // active, paused, disconnected
	Config          JSONB      `gorm:"type:jsonb" json:"config,omitempty"`
	Triggers        JSONB      `gorm:"type:jsonb" json:"triggers,omitempty"` // When to auto-run
	Constraints     JSONB      `gorm:"type:jsonb" json:"constraints,omitempty"` // Spending limits, approval requirements
	LastTriggeredAt *time.Time `json:"lastTriggeredAt,omitempty"`
	TotalExecutions int        `gorm:"default:0" json:"totalExecutions"`
	TotalSpent      float64    `gorm:"default:0" json:"totalSpent"`
	ConnectedAt     time.Time  `json:"connectedAt"`
	DisconnectedAt  *time.Time `json:"disconnectedAt,omitempty"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`

	// Relations
	Agent   AIAgent `gorm:"foreignKey:AgentID" json:"agent,omitempty"`
}

// AgentTask represents an execution of an agent task
type AgentTask struct {
	ID              uint       `gorm:"primaryKey" json:"id"`
	ExternalID      string     `gorm:"uniqueIndex;not null" json:"externalId"`
	PartnerID       uint       `gorm:"index;not null" json:"partnerId"`
	AgentID         uint       `gorm:"index;not null" json:"agentId"`
	PartnerAgentID  uint       `gorm:"index" json:"partnerAgentId,omitempty"`
	TaskType        string     `gorm:"not null" json:"taskType"` // generate_contract, check_compliance, etc.
	Status          string     `gorm:"default:'pending';index" json:"status"` // pending, running, completed, failed, requires_approval
	Priority        string     `gorm:"default:'normal'" json:"priority"` // low, normal, high, urgent
	TriggerType     string     `json:"triggerType"` // manual, automatic, scheduled, webhook
	TriggeredBy     string     `json:"triggeredBy"` // user_id or system
	TaskInput       JSONB      `gorm:"type:jsonb" json:"taskInput,omitempty"`
	TaskOutput      JSONB      `gorm:"type:jsonb" json:"taskOutput,omitempty"`
	ErrorMessage    string     `json:"errorMessage,omitempty"`
	StartedAt       *time.Time `json:"startedAt,omitempty"`
	CompletedAt     *time.Time `json:"completedAt,omitempty"`
	Duration        int        `json:"duration,omitempty"` // seconds
	DurationMs      int        `json:"durationMs,omitempty"` // milliseconds
	RetryCount      int        `gorm:"default:0" json:"retryCount"`
	Cost            float64    `gorm:"default:0" json:"cost"`
	CostAmount      float64    `gorm:"default:0" json:"costAmount"`
	RequiresApproval bool      `gorm:"default:false" json:"requiresApproval"`
	ApprovedBy      string     `json:"approvedBy,omitempty"`
	ApprovedAt      *time.Time `json:"approvedAt,omitempty"`
	Metadata        JSONB      `gorm:"type:jsonb" json:"metadata,omitempty"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`

	// Relations
	Agent        AIAgent      `gorm:"foreignKey:AgentID" json:"agent,omitempty"`
	PartnerAgent *PartnerAgent `gorm:"foreignKey:PartnerAgentID" json:"partnerAgent,omitempty"`
}

func (AIAgent) TableName() string {
	return "ai_agents"
}

func (PartnerAgent) TableName() string {
	return "partner_agents"
}

func (AgentTask) TableName() string {
	return "agent_tasks"
}
