package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentNetworkNode represents an agent registered as a node in the Pagga network.
// This is NOT the same as the internal agent runtime. This is the PUBLIC identity
// of an agent that other companies' agents can discover and communicate with.
//
// Existing company_id links to the companies table.
// Existing agent types (cfo, legal, compliance) map to agent_type.
type AgentNetworkNode struct {
	ID              string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID       *uint     `gorm:"index" json:"company_id,omitempty"`                          // FK → companies(id), nil for external agents
	ExternalAgentID *string   `gorm:"type:uuid;index" json:"external_agent_id,omitempty"`         // FK → api_keys(id) for external agents
	AgentType       string    `gorm:"type:varchar(50);not null" json:"agent_type"`                // cfo, legal, compliance, formation, payroll, custom
	NodeAddress     string    `gorm:"type:varchar(255);uniqueIndex;not null" json:"node_address"` // e.g. "agent:novatech:cfo:0x7a3f"
	DisplayName     string    `gorm:"type:varchar(255)" json:"display_name"`                      // e.g. "NovaTech CFO Agent"
	Capabilities    JSONB     `gorm:"type:jsonb;default:'{}'" json:"capabilities"`                // what this agent can do
	WalletAddress   string    `gorm:"type:varchar(255)" json:"wallet_address,omitempty"`          // Solana wallet for settlements
	IsValidator     bool      `gorm:"default:false" json:"is_validator"`                          // true for Pagga's own core agents
	ReputationScore float64   `gorm:"type:decimal(3,1);default:5.0" json:"reputation_score"`      // 0-10 scale
	CompletedDeals  int       `gorm:"default:0" json:"completed_deals"`
	Status          string    `gorm:"type:varchar(20);default:'active'" json:"status"` // active, suspended, deregistered
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// BeforeCreate hook to generate UUID
func (n *AgentNetworkNode) BeforeCreate(tx *gorm.DB) error {
	if n.ID == "" {
		n.ID = uuid.New().String()
	}
	return nil
}
