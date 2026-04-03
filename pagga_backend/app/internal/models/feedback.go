package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// MessageFeedback stores user feedback (thumbs up/down) on agent responses.
type MessageFeedback struct {
	ID         string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID  string    `gorm:"type:uuid;not null;index:idx_feedback_company" json:"company_id"`
	MessageID  string    `gorm:"type:uuid;not null;uniqueIndex" json:"message_id"`
	AgentID    string    `gorm:"type:varchar(50);not null" json:"agent_id"`
	Rating     string    `gorm:"type:varchar(10);not null" json:"rating"` // "positive" or "negative"
	Correction string    `gorm:"type:text" json:"correction,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
}

func (f *MessageFeedback) BeforeCreate(tx *gorm.DB) error {
	if f.ID == "" {
		f.ID = uuid.New().String()
	}
	return nil
}
