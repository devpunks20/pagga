package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentNetworkMessage is a single message sent between agent nodes via Pagga gateway.
// Every message = one API call = one fee charged.
//
// This is DIFFERENT from chat_messages (which is founder ↔ agent).
// This is agent ↔ agent through the network.
type AgentNetworkMessage struct {
	ID                string    `gorm:"type:uuid;primaryKey" json:"id"`
	SessionID         string    `gorm:"type:uuid;not null;index" json:"session_id"`                     // FK → agent_network_sessions(id)
	FromNodeID        string    `gorm:"type:uuid;not null" json:"from_node_id"`                         // FK → agent_network_nodes(id)
	ToNodeID          string    `gorm:"type:uuid;not null" json:"to_node_id"`                           // FK → agent_network_nodes(id)
	MessageType       string    `gorm:"type:varchar(50);not null" json:"message_type"`                  // handshake, negotiation, counter_offer, acceptance, settlement_request, protocol
	Content           string    `gorm:"type:text;not null" json:"content"`                              // the actual message
	InternalReasoning string    `gorm:"type:text" json:"internal_reasoning,omitempty"`                  // agent's private reasoning
	Action            string    `gorm:"type:varchar(50)" json:"action,omitempty"`                       // none, accept_terms, reject_terms, counter_offer, request_settlement
	ProposedTerms     JSONB     `gorm:"type:jsonb;default:'{}'" json:"proposed_terms,omitempty"`        // structured terms if negotiation
	APIEndpoint       string    `gorm:"type:varchar(255)" json:"api_endpoint,omitempty"`                // which endpoint processed this
	APILatencyMs      int       `gorm:"default:0" json:"api_latency_ms"`
	APIFee            float64   `gorm:"type:decimal(10,6);default:0.002" json:"api_fee"`                // default $0.002
	CreatedAt         time.Time `json:"created_at"`
}

// BeforeCreate hook to generate UUID
func (m *AgentNetworkMessage) BeforeCreate(tx *gorm.DB) error {
	if m.ID == "" {
		m.ID = uuid.New().String()
	}
	return nil
}
