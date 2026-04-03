package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentNetworkSettlement tracks payments between companies via agent negotiation.
// Links to existing transactions and x402_endpoints tables where applicable.
type AgentNetworkSettlement struct {
	ID              string     `gorm:"type:uuid;primaryKey" json:"id"`
	SessionID       string     `gorm:"type:uuid;not null;index" json:"session_id"`                      // FK → agent_network_sessions(id)
	FromNodeID      string     `gorm:"type:uuid;not null" json:"from_node_id"`                          // FK → agent_network_nodes(id) — paying agent
	ToNodeID        string     `gorm:"type:uuid;not null" json:"to_node_id"`                            // FK → agent_network_nodes(id) — receiving agent
	Amount          float64    `gorm:"type:decimal(15,2);not null" json:"amount"`
	Currency        string     `gorm:"type:varchar(10);default:'USDC'" json:"currency"`
	Network         string     `gorm:"type:varchar(50);default:'solana-devnet'" json:"network"`
	TxHash          string     `gorm:"type:varchar(255)" json:"tx_hash,omitempty"`                      // Solana transaction hash
	PaggaFee        float64    `gorm:"type:decimal(15,2);default:0" json:"pagga_fee"`                   // Pagga's cut
	EscrowStatus    string     `gorm:"type:varchar(20);default:'pending'" json:"escrow_status"`         // pending, pending_approval, released, refunded
	Status          string     `gorm:"type:varchar(20);default:'pending'" json:"status"`                // pending, confirmed, failed
	CompanyID       string     `gorm:"type:varchar(100);index" json:"company_id,omitempty"`             // paying company ID
	ApprovalMode    string     `gorm:"type:varchar(20);default:'manual'" json:"approval_mode"`          // auto, manual
	ApprovedBy      string     `gorm:"type:varchar(100)" json:"approved_by,omitempty"`                  // "system" or user ID
	RejectedAt      *time.Time `json:"rejected_at,omitempty"`
	RejectionReason string     `gorm:"type:text" json:"rejection_reason,omitempty"`
	CreatedAt       time.Time  `json:"created_at"`
	ConfirmedAt     *time.Time `json:"confirmed_at,omitempty"`
}

// BeforeCreate hook to generate UUID
func (s *AgentNetworkSettlement) BeforeCreate(tx *gorm.DB) error {
	if s.ID == "" {
		s.ID = uuid.New().String()
	}
	return nil
}
