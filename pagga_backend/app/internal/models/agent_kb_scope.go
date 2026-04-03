package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentKBScope scopes a knowledge base document to a specific agent.
// Documents without any scope rows remain company-wide (backward compatible).
// A document can be shared with multiple agents via multiple rows.
type AgentKBScope struct {
	ID         string    `gorm:"type:uuid;primaryKey" json:"id"`
	DocumentID string    `gorm:"type:uuid;not null;uniqueIndex:idx_akb_doc_agent" json:"document_id"`
	AgentID    string    `gorm:"type:varchar(50);not null;uniqueIndex:idx_akb_doc_agent" json:"agent_id"`
	CompanyID  string    `gorm:"type:uuid;not null;index" json:"company_id"`
	SharedBy   string    `gorm:"type:varchar(50)" json:"shared_by,omitempty"` // agent ID or "user"
	CreatedAt  time.Time `json:"created_at"`
}

func (s *AgentKBScope) BeforeCreate(tx *gorm.DB) error {
	if s.ID == "" {
		s.ID = uuid.New().String()
	}
	return nil
}
