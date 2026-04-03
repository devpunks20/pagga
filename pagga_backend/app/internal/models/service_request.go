package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// ServiceRequest tracks service requests initiated from the marketplace UI.
type ServiceRequest struct {
	ID          string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID   string     `gorm:"type:uuid;not null;index:idx_svcreq_company_created" json:"company_id"`
	AgentID     string     `gorm:"type:varchar(50);not null" json:"agent_id"`
	ServiceName string     `gorm:"type:varchar(100);not null" json:"service_name"`
	UserMessage string     `gorm:"type:text;not null" json:"user_message"`
	Status      string     `gorm:"type:varchar(20);default:'pending'" json:"status"` // pending, running, completed, failed
	Response    string     `gorm:"type:text" json:"response,omitempty"`
	MessageID   string     `gorm:"type:uuid" json:"message_id,omitempty"`
	TokensUsed  int        `gorm:"default:0" json:"tokens_used"`
	DurationMs  int64      `gorm:"default:0" json:"duration_ms"`
	CreatedAt   time.Time  `gorm:"index:idx_svcreq_company_created" json:"created_at"`
	CompletedAt *time.Time `json:"completed_at,omitempty"`
}

func (r *ServiceRequest) BeforeCreate(tx *gorm.DB) error {
	if r.ID == "" {
		r.ID = uuid.New().String()
	}
	return nil
}
