package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentCredit tracks per-agent credits and reputation within a company.
// Credits are earned by completing tasks, helping other agents, and sharing knowledge.
type AgentCredit struct {
	ID              string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID       string    `gorm:"type:uuid;not null;uniqueIndex:idx_agent_credit_upsert" json:"company_id"`
	AgentID         string    `gorm:"type:varchar(50);not null;uniqueIndex:idx_agent_credit_upsert" json:"agent_id"`
	Credits         int       `gorm:"default:100" json:"credits"`
	Reputation      float64   `gorm:"type:decimal(4,2);default:5.00" json:"reputation"` // 0.00–10.00
	TasksCompleted  int       `gorm:"default:0" json:"tasks_completed"`
	TasksFailed     int       `gorm:"default:0" json:"tasks_failed"`
	HelpGiven       int       `gorm:"default:0" json:"help_given"`
	HelpReceived    int       `gorm:"default:0" json:"help_received"`
	KnowledgeShared int       `gorm:"default:0" json:"knowledge_shared"`
	LastEarnedAt    *time.Time `json:"last_earned_at,omitempty"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

func (c *AgentCredit) BeforeCreate(tx *gorm.DB) error {
	if c.ID == "" {
		c.ID = uuid.New().String()
	}
	return nil
}

// ComputeReputation recalculates reputation from stats.
// Formula: success_rate * 5 + help_ratio * 3 + knowledge_ratio * 2, capped at 10.
func (c *AgentCredit) ComputeReputation() float64 {
	total := c.TasksCompleted + c.TasksFailed
	if total == 0 {
		return 5.0
	}
	successRate := float64(c.TasksCompleted) / float64(total)
	helpRatio := float64(c.HelpGiven) / 10.0
	if helpRatio > 1.0 {
		helpRatio = 1.0
	}
	kbRatio := float64(c.KnowledgeShared) / 5.0
	if kbRatio > 1.0 {
		kbRatio = 1.0
	}
	rep := successRate*5.0 + helpRatio*3.0 + kbRatio*2.0
	if rep > 10.0 {
		rep = 10.0
	}
	return rep
}
