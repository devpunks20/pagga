package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentNetworkReport is the partnership report generated for business owners
// after their agent completes a negotiation.
type AgentNetworkReport struct {
	ID               string    `gorm:"type:uuid;primaryKey" json:"id"`
	SessionID        string    `gorm:"type:uuid;not null;index" json:"session_id"`         // FK → agent_network_sessions(id)
	CompanyID        uint      `gorm:"not null;index" json:"company_id"`                   // FK → companies(id) — which company this report is for
	Title            string    `gorm:"type:varchar(255);not null" json:"title"`            // e.g. "NovaTech × BlockForge Partnership"
	Summary          string    `gorm:"type:text" json:"summary,omitempty"`                 // executive summary
	DealValue        float64   `gorm:"type:decimal(15,2)" json:"deal_value"`
	Terms            JSONB     `gorm:"type:jsonb;default:'{}'" json:"terms,omitempty"`     // structured deal terms
	Schedule         JSONB     `gorm:"type:jsonb;default:'{}'" json:"schedule,omitempty"`  // delivery schedule
	Recommendation   string    `gorm:"type:text" json:"recommendation,omitempty"`          // agent's recommendation
	CounterpartyName string    `gorm:"type:varchar(255)" json:"counterparty_name,omitempty"`
	Status           string    `gorm:"type:varchar(20);default:'delivered'" json:"status"` // draft, delivered, archived
	CreatedAt        time.Time `json:"created_at"`
}

// BeforeCreate hook to generate UUID
func (r *AgentNetworkReport) BeforeCreate(tx *gorm.DB) error {
	if r.ID == "" {
		r.ID = uuid.New().String()
	}
	return nil
}
