package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// APIKey represents a developer API key for prepaid access to x402 API endpoints.
// The raw key is returned once on creation; only the SHA-256 hash is stored.
type APIKey struct {
	ID          string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID   *uint      `gorm:"index" json:"company_id,omitempty"`
	KeyHash     string     `gorm:"uniqueIndex;not null" json:"-"`
	KeyPrefix   string     `gorm:"not null" json:"key_prefix"` // "pgk_abc1..." for display
	Name        string     `gorm:"not null" json:"name"`
	BalanceUSDC float64    `gorm:"not null;default:0" json:"balance_usdc"`
	TotalSpent  float64    `gorm:"not null;default:0" json:"total_spent_usdc"`
	Tier        string     `gorm:"type:varchar(20);default:'free'" json:"tier"` // free, pro, enterprise
	RateLimit   int        `gorm:"not null;default:60" json:"rate_limit"`
	CreatedAt   time.Time  `json:"created_at"`
	LastUsedAt  *time.Time `json:"last_used_at,omitempty"`
	RevokedAt   *time.Time `json:"revoked_at,omitempty"`
}

func (k *APIKey) BeforeCreate(tx *gorm.DB) error {
	if k.ID == "" {
		k.ID = uuid.New().String()
	}
	return nil
}

func (APIKey) TableName() string { return "api_keys" }

// APIUsageLog records every billable API call for billing and analytics.
type APIUsageLog struct {
	ID          string    `gorm:"type:uuid;primaryKey" json:"id"`
	Source      string    `gorm:"type:varchar(20);not null;index" json:"source"` // "x402", "api_key", "internal"
	APIKeyID    *string   `gorm:"type:uuid;index" json:"api_key_id,omitempty"`
	CompanyID   *string   `gorm:"type:uuid;index" json:"company_id,omitempty"`
	Endpoint    string    `gorm:"type:varchar(255);not null;index" json:"endpoint"`
	AgentID     string    `gorm:"type:varchar(50)" json:"agent_id,omitempty"`
	CostUSDC    float64   `gorm:"not null" json:"cost_usdc"`
	TokensUsed  int       `json:"tokens_used,omitempty"`
	TxReference string    `gorm:"type:varchar(255)" json:"tx_reference,omitempty"`
	IPAddress   string    `gorm:"type:varchar(45)" json:"ip_address,omitempty"`
	CreatedAt   time.Time `gorm:"index" json:"created_at"`
}

func (u *APIUsageLog) BeforeCreate(tx *gorm.DB) error {
	if u.ID == "" {
		u.ID = uuid.New().String()
	}
	return nil
}

func (APIUsageLog) TableName() string { return "api_usage_logs" }

// AgentBudget tracks spending limits per agent per company.
// Each agent gets a monthly budget; execution is blocked when spent >= budget.
type AgentBudget struct {
	ID          string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID   string    `gorm:"type:uuid;not null;uniqueIndex:idx_budget_company_agent" json:"company_id"`
	AgentID     string    `gorm:"type:varchar(50);not null;uniqueIndex:idx_budget_company_agent" json:"agent_id"`
	BudgetUSDC  float64   `gorm:"not null;default:100.00" json:"budget_usdc"`
	SpentUSDC   float64   `gorm:"not null;default:0" json:"spent_usdc"`
	Period      string    `gorm:"type:varchar(20);not null;default:'monthly'" json:"period"`
	PeriodStart time.Time `json:"period_start"`
	UpdatedAt   time.Time `json:"updated_at"`
}

func (b *AgentBudget) BeforeCreate(tx *gorm.DB) error {
	if b.ID == "" {
		b.ID = uuid.New().String()
	}
	return nil
}

func (AgentBudget) TableName() string { return "agent_budgets" }

// AgentPayment records inter-agent payment events when one agent delegates to another.
type AgentPayment struct {
	ID         string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID  string    `gorm:"type:uuid;not null;index" json:"company_id"`
	FromAgent  string    `gorm:"type:varchar(50);not null" json:"from_agent"`
	ToAgent    string    `gorm:"type:varchar(50);not null" json:"to_agent"`
	AmountUSDC float64   `gorm:"not null" json:"amount_usdc"`
	Reason     string    `gorm:"type:text" json:"reason,omitempty"`
	TaskID     string    `gorm:"type:uuid" json:"task_id,omitempty"`
	RequestID  string    `gorm:"type:uuid" json:"request_id,omitempty"`
	CreatedAt  time.Time `gorm:"index" json:"created_at"`
}

func (p *AgentPayment) BeforeCreate(tx *gorm.DB) error {
	if p.ID == "" {
		p.ID = uuid.New().String()
	}
	return nil
}

func (AgentPayment) TableName() string { return "agent_payments" }
