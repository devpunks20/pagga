package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AuditLog represents an immutable record of every sensitive action
type AuditLog struct {
	ID         uint      `gorm:"primaryKey" json:"id"`
	ExternalID string    `gorm:"uniqueIndex;not null" json:"externalId"`
	CompanyID  uint      `gorm:"index;not null" json:"companyId"`
	UserID     string    `gorm:"index;not null" json:"userId"`
	Action     string    `gorm:"not null;index" json:"action"` // tool_call, login, data_access, financial_operation, document_created
	Resource   string    `gorm:"not null;index" json:"resource"` // entity, contract, invoice, transaction, team_member
	ResourceID *string   `gorm:"index" json:"resourceId,omitempty"`
	AgentID    *string   `json:"agentId,omitempty"` // which agent performed the action
	Details    string    `gorm:"type:jsonb" json:"details"` // JSONB (parameters, result summary)
	IP         string    `gorm:"not null" json:"ip"` // client IP
	Status     string    `gorm:"not null;index" json:"status"` // success, denied, error
	CreatedAt  time.Time `gorm:"index" json:"createdAt"`
}

// TableName overrides the table name
func (AuditLog) TableName() string {
	return "audit_logs"
}

// BeforeCreate hook to set external_id
func (a *AuditLog) BeforeCreate(tx *gorm.DB) error {
	if a.ExternalID == "" {
		a.ExternalID = uuid.New().String()
	}
	return nil
}
