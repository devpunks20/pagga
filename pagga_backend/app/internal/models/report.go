package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// Report persists every generated financial report.
type Report struct {
	ID             string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID      string     `gorm:"type:varchar(255);not null;index:idx_report_company_type" json:"company_id"`
	Title          string     `gorm:"type:varchar(255);not null" json:"title"`
	Type           string     `gorm:"type:varchar(50);not null;index:idx_report_company_type" json:"type"` // income_statement, runway_model, treasury_dashboard, etc.
	Status         string     `gorm:"type:varchar(20);not null;default:'draft'" json:"status"`             // draft, published, archived
	RawMarkdown    string     `gorm:"type:text;not null" json:"raw_markdown"`
	ParsedData     JSONB      `gorm:"type:jsonb;default:'{}'" json:"parsed_data"`      // metrics, tables, sections, chartData
	GenerationMeta JSONB      `gorm:"type:jsonb;default:'{}'" json:"generation_meta"`   // tokens_used, duration_ms, agent_id, model
	PeriodStart    *time.Time `json:"period_start,omitempty"`
	PeriodEnd      *time.Time `json:"period_end,omitempty"`
	PeriodLabel    string     `gorm:"type:varchar(50)" json:"period_label,omitempty"` // "January 2026", "Q1 2026"
	Version        int        `gorm:"default:1" json:"version"`
	GeneratedBy    string     `gorm:"type:varchar(50);not null" json:"generated_by"`    // "cfo", "intelligence", "user"
	ChatMessageID  *string    `gorm:"type:uuid;index" json:"chat_message_id,omitempty"` // links to ChatMessage if via chat
	TemplateID     *string    `gorm:"type:uuid;index" json:"template_id,omitempty"`
	ScheduleID     *string    `gorm:"type:uuid;index" json:"schedule_id,omitempty"`
	CreatedAt      time.Time  `gorm:"index:idx_report_created" json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
}

func (r *Report) BeforeCreate(tx *gorm.DB) error {
	if r.ID == "" {
		r.ID = uuid.New().String()
	}
	return nil
}

// ReportTemplate stores report format definitions.
type ReportTemplate struct {
	ID             string    `gorm:"type:uuid;primaryKey" json:"id"`
	Name           string    `gorm:"type:varchar(100);not null" json:"name"`
	Slug           string    `gorm:"type:varchar(50);not null;uniqueIndex" json:"slug"` // e.g. "income_statement"
	Category       string    `gorm:"type:varchar(50);not null" json:"category"`          // financial, operational, investor
	Description    string    `gorm:"type:text" json:"description"`
	TriggerPhrases JSONB     `gorm:"type:jsonb;default:'{}'" json:"trigger_phrases"` // {"phrases":["P&L","profit and loss"]}
	RequiredTools  JSONB     `gorm:"type:jsonb;default:'{}'" json:"required_tools"`  // {"tools":["analyze_cash_flow"]}
	AgentID        string    `gorm:"type:varchar(50);not null;default:'cfo'" json:"agent_id"`
	IsActive       bool      `gorm:"default:true" json:"is_active"`
	SortOrder      int       `gorm:"default:0" json:"sort_order"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

func (rt *ReportTemplate) BeforeCreate(tx *gorm.DB) error {
	if rt.ID == "" {
		rt.ID = uuid.New().String()
	}
	return nil
}

// ReportSchedule defines recurring report generation.
type ReportSchedule struct {
	ID            string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID     string     `gorm:"type:varchar(255);not null;index" json:"company_id"`
	TemplateID    string     `gorm:"type:uuid;not null" json:"template_id"`
	Frequency     string     `gorm:"type:varchar(20);not null" json:"frequency"` // daily, weekly, monthly, quarterly
	NextRunAt     time.Time  `gorm:"not null;index:idx_schedule_next_run" json:"next_run_at"`
	LastRunAt     *time.Time `json:"last_run_at,omitempty"`
	Enabled       bool       `gorm:"default:true" json:"enabled"`
	EmailDelivery string     `gorm:"type:varchar(255)" json:"email_delivery,omitempty"` // future
	Config        JSONB      `gorm:"type:jsonb;default:'{}'" json:"config"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`

	// Relations
	Template *ReportTemplate `gorm:"foreignKey:TemplateID" json:"template,omitempty"`
}

func (rs *ReportSchedule) BeforeCreate(tx *gorm.DB) error {
	if rs.ID == "" {
		rs.ID = uuid.New().String()
	}
	return nil
}
