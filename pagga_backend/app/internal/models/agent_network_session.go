package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentNetworkSession represents a communication channel between two agent nodes.
// Every B2B agent interaction goes through a session.
type AgentNetworkSession struct {
	ID              string     `gorm:"type:uuid;primaryKey" json:"id"`
	SessionCode     string     `gorm:"type:varchar(50);uniqueIndex;not null" json:"session_code"` // e.g. "pgx_8f2a91"
	InitiatorNodeID string     `gorm:"type:uuid;not null;index" json:"initiator_node_id"`         // FK → agent_network_nodes(id)
	ReceiverNodeID  string     `gorm:"type:uuid;not null;index" json:"receiver_node_id"`          // FK → agent_network_nodes(id)
	Purpose         string     `gorm:"type:text" json:"purpose,omitempty"`                        // brief description
	Status          string     `gorm:"type:varchar(20);default:'active'" json:"status"`           // active, negotiating, settled, completed, failed, expired
	MessageCount    int        `gorm:"default:0" json:"message_count"`
	TotalAPIFees    float64    `gorm:"type:decimal(15,2);default:0" json:"total_api_fees"`        // running total of Pagga fees
	DealValue       *float64   `gorm:"type:decimal(15,2)" json:"deal_value,omitempty"`            // final agreed deal value
	CreatedAt       time.Time  `json:"created_at"`
	CompletedAt     *time.Time `json:"completed_at,omitempty"`
	ExpiresAt       *time.Time `json:"expires_at,omitempty"` // sessions auto-expire after 24h of inactivity
}

// BeforeCreate hook to generate UUID
func (s *AgentNetworkSession) BeforeCreate(tx *gorm.DB) error {
	if s.ID == "" {
		s.ID = uuid.New().String()
	}
	return nil
}
