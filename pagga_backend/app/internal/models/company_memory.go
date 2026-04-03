package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// CompanyMemory stores extracted institutional knowledge from agent conversations.
// Memories are extracted automatically after each substantial chat and injected
// into future agent context, making agents progressively smarter per-company.
type CompanyMemory struct {
	ID              string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID       string     `gorm:"type:uuid;not null;uniqueIndex:idx_memory_upsert" json:"company_id"`
	AgentID         string     `gorm:"type:varchar(50);not null;uniqueIndex:idx_memory_upsert" json:"agent_id"` // "cfo", "legal", "shared", etc.
	Category        string     `gorm:"type:varchar(20);not null" json:"category"`                               // preference, decision, pattern, correction, fact
	Topic           string     `gorm:"type:varchar(255);not null;uniqueIndex:idx_memory_upsert" json:"topic"`   // snake_case key
	Content         string     `gorm:"type:text;not null" json:"content"`
	Confidence      float64    `gorm:"type:decimal(3,2);not null;default:0.80" json:"confidence"`
	Shared          bool       `gorm:"default:false" json:"shared"`
	Source          string     `gorm:"type:varchar(20);default:'chat'" json:"source"`
	SourceMessageID  string     `gorm:"type:uuid" json:"source_message_id,omitempty"`
	OriginalResponse string     `gorm:"type:text" json:"original_response,omitempty"` // For corrections: what the agent said wrong
	LastUsedAt       *time.Time `gorm:"index:idx_memory_last_used" json:"last_used_at,omitempty"`
	UseCount        int        `gorm:"default:0" json:"use_count"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

func (m *CompanyMemory) BeforeCreate(tx *gorm.DB) error {
	if m.ID == "" {
		m.ID = uuid.New().String()
	}
	return nil
}
