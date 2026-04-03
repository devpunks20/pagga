package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentRuntimeTask represents a task in the agent execution queue
type AgentRuntimeTask struct {
	ID          string         `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID   string         `gorm:"type:uuid;not null;index" json:"company_id"`
	RequestID   string         `gorm:"type:uuid;not null;index" json:"request_id"`
	AgentID     string         `gorm:"type:varchar(50);not null" json:"agent_id"`
	Action      string         `gorm:"type:varchar(100);not null" json:"action"`
	Input       JSONB          `gorm:"type:jsonb;not null;default:'{}'" json:"input"`
	DependsOn   JSONArray      `gorm:"type:jsonb;default:'[]'" json:"depends_on"`
	Blocking    bool           `gorm:"default:false" json:"blocking"`
	Priority    int            `gorm:"default:1" json:"priority"`
	Status      string         `gorm:"type:varchar(50);default:'pending'" json:"status"` // pending, running, completed, failed, needs_approval, blocked
	Output      JSONB          `gorm:"type:jsonb;default:'{}'" json:"output"`
	Error       string         `gorm:"type:text" json:"error,omitempty"`
	TokensUsed  int            `gorm:"default:0" json:"tokens_used"`
	DurationMs  int64          `gorm:"default:0" json:"duration_ms"`
	CreatedAt   time.Time      `json:"created_at"`
	CompletedAt *time.Time     `json:"completed_at,omitempty"`
}

// BeforeCreate hook to generate UUID
func (t *AgentRuntimeTask) BeforeCreate(tx *gorm.DB) error {
	if t.ID == "" {
		t.ID = uuid.New().String()
	}
	return nil
}

// AgentAuditLog represents immutable audit trail for all agent actions
type AgentAuditLog struct {
	ID             string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID      string    `gorm:"type:uuid;not null;index" json:"company_id"`
	TaskID         string    `gorm:"type:uuid;index" json:"task_id,omitempty"`
	AgentID        string    `gorm:"type:varchar(50);not null" json:"agent_id"`
	ToolName       string    `gorm:"type:varchar(100);not null" json:"tool_name"`
	Parameters     JSONB     `gorm:"type:jsonb;not null;default:'{}'" json:"parameters"`
	Result         JSONB     `gorm:"type:jsonb;default:'{}'" json:"result"`
	Approved       bool      `gorm:"not null" json:"approved"`
	ApprovalReason string    `gorm:"type:text" json:"approval_reason,omitempty"`
	TrustLevel     int       `json:"trust_level,omitempty"`
	CreatedAt      time.Time `json:"created_at"`
}

// BeforeCreate hook to generate UUID
func (a *AgentAuditLog) BeforeCreate(tx *gorm.DB) error {
	if a.ID == "" {
		a.ID = uuid.New().String()
	}
	return nil
}

// TrustState tracks per-agent trust level per company
type TrustState struct {
	ID              string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID       string    `gorm:"type:uuid;not null;uniqueIndex:idx_trust_company_agent" json:"company_id"`
	AgentID         string    `gorm:"type:varchar(50);not null;uniqueIndex:idx_trust_company_agent" json:"agent_id"`
	Level           int       `gorm:"default:1" json:"level"` // 1=Supervised, 2=Guided, 3=Trusted, 4=Autonomous
	SuccessCount    int       `gorm:"default:0" json:"success_count"`
	CorrectionCount int       `gorm:"default:0" json:"correction_count"`
	CorrectionRate  float64   `gorm:"default:0.0" json:"correction_rate"`
	ThresholdAmount float64   `gorm:"type:decimal(15,2);default:1000.00" json:"threshold_amount"`
	ManualOverride  bool      `gorm:"default:false" json:"manual_override"`
	PromotedAt      *time.Time `json:"promoted_at,omitempty"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// BeforeCreate hook to generate UUID
func (t *TrustState) BeforeCreate(tx *gorm.DB) error {
	if t.ID == "" {
		t.ID = uuid.New().String()
	}
	return nil
}

// ChatMessage stores founder ↔ agent conversation history
type ChatMessage struct {
	ID        string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID string    `gorm:"type:uuid;not null;index:idx_chat_company_created" json:"company_id"`
	UserID    string    `gorm:"type:uuid" json:"user_id,omitempty"`
	Role      string    `gorm:"type:varchar(20);not null" json:"role"` // user, assistant, system
	Content   string    `gorm:"type:text;not null" json:"content"`
	RequestID string    `gorm:"type:uuid;index" json:"request_id,omitempty"` // links to AgentRuntimeTask
	Metadata  JSONB     `gorm:"type:jsonb;default:'{}'" json:"metadata"`
	CreatedAt time.Time `gorm:"index:idx_chat_company_created" json:"created_at"`
}

// BeforeCreate hook to generate UUID
func (c *ChatMessage) BeforeCreate(tx *gorm.DB) error {
	if c.ID == "" {
		c.ID = uuid.New().String()
	}
	return nil
}

// AgentPrompt stores editable system prompt templates for each agent type.
// Prompts are loaded from the DB at runtime so they can be changed without redeploying.
type AgentPrompt struct {
	ID          string    `gorm:"type:uuid;primaryKey" json:"id"`
	AgentID     string    `gorm:"type:varchar(50);not null;uniqueIndex:idx_agent_prompt_agent_active" json:"agent_id"` // "cfo", "legal", "default", etc.
	IsActive    bool      `gorm:"not null;default:true;uniqueIndex:idx_agent_prompt_agent_active" json:"is_active"`
	Name        string    `gorm:"type:varchar(100);not null" json:"name"`
	Prompt      string    `gorm:"type:text;not null" json:"prompt"`                                                   // The system prompt template
	ContextHint string    `gorm:"type:text" json:"context_hint,omitempty"`                                            // Instructions for injecting context (wallets, partners, etc.)
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// BeforeCreate hook to generate UUID
func (p *AgentPrompt) BeforeCreate(tx *gorm.DB) error {
	if p.ID == "" {
		p.ID = uuid.New().String()
	}
	return nil
}

// Counterparty represents external entities (clients, vendors, contractors, investors)
type Counterparty struct {
	ID               string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID        string     `gorm:"type:uuid;not null;index" json:"company_id"`
	Name             string     `gorm:"type:varchar(255);not null" json:"name"`
	Type             string     `gorm:"type:varchar(50)" json:"type"` // client, vendor, contractor, investor
	Country          string     `gorm:"type:varchar(10)" json:"country,omitempty"`
	PaymentMethod    string     `gorm:"type:varchar(50)" json:"payment_method,omitempty"`
	WalletAddress    string     `gorm:"type:varchar(255)" json:"wallet_address,omitempty"`
	RiskScore        float64    `gorm:"default:0.0" json:"risk_score"`
	LastScreenedAt   *time.Time `json:"last_screened_at,omitempty"`
	ScreeningResult  string     `gorm:"type:varchar(50);default:'pending'" json:"screening_result"` // pending, clear, flagged, blocked
	CreatedAt        time.Time  `json:"created_at"`
}

// BeforeCreate hook to generate UUID
func (c *Counterparty) BeforeCreate(tx *gorm.DB) error {
	if c.ID == "" {
		c.ID = uuid.New().String()
	}
	return nil
}

// Transaction represents financial transactions
type Transaction struct {
	ID             string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID      string    `gorm:"type:uuid;not null;index:idx_txn_company_created" json:"company_id"`
	Type           string    `gorm:"type:varchar(50);not null" json:"type"` // inflow, outflow, transfer
	Amount         float64   `gorm:"type:decimal(15,2);not null" json:"amount"`
	Currency       string    `gorm:"type:varchar(10);default:'USDC'" json:"currency"`
	Category       string    `gorm:"type:varchar(100)" json:"category,omitempty"`
	CounterpartyID string    `gorm:"type:uuid;index" json:"counterparty_id,omitempty"`
	Chain          string    `gorm:"type:varchar(50)" json:"chain,omitempty"`
	TxHash         string    `gorm:"type:varchar(255)" json:"tx_hash,omitempty"`
	Description    string    `gorm:"type:text" json:"description,omitempty"`
	CreatedAt      time.Time `gorm:"index:idx_txn_company_created" json:"created_at"`

	// Relations
	Counterparty *Counterparty `gorm:"foreignKey:CounterpartyID" json:"counterparty,omitempty"`
}

// BeforeCreate hook to generate UUID
func (t *Transaction) BeforeCreate(tx *gorm.DB) error {
	if t.ID == "" {
		t.ID = uuid.New().String()
	}
	return nil
}
