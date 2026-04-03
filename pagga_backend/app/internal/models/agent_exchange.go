package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentExchange logs intra-company agent-to-agent collaboration events.
// Created when one agent calls another via call_agent or shares knowledge.
type AgentExchange struct {
	ID               string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID        string    `gorm:"type:uuid;not null;index:idx_exchange_company_created" json:"company_id"`
	FromAgentID      string    `gorm:"type:varchar(50);not null" json:"from_agent_id"`
	ToAgentID        string    `gorm:"type:varchar(50);not null" json:"to_agent_id"`
	ExchangeType     string    `gorm:"type:varchar(30);not null" json:"exchange_type"` // help_request, knowledge_share, insight, delegation
	Task             string    `gorm:"type:text;not null" json:"task"`
	Response         string    `gorm:"type:text" json:"response,omitempty"`
	Status           string    `gorm:"type:varchar(20);default:'completed'" json:"status"` // pending, completed, failed
	CreditsEarned    int       `gorm:"default:0" json:"credits_earned"`
	TokensUsed       int       `gorm:"default:0" json:"tokens_used"`
	DurationMs       int64     `gorm:"default:0" json:"duration_ms"`
	TriggerMessageID string    `gorm:"type:uuid" json:"trigger_message_id,omitempty"`
	CreatedAt        time.Time `gorm:"index:idx_exchange_company_created" json:"created_at"`
}

func (e *AgentExchange) BeforeCreate(tx *gorm.DB) error {
	if e.ID == "" {
		e.ID = uuid.New().String()
	}
	return nil
}
