package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// SalesCycle represents a single bi-weekly Sales Intelligence cycle.
type SalesCycle struct {
	ID            string     `gorm:"type:uuid;primaryKey" json:"id"`
	CycleNumber   int        `gorm:"uniqueIndex;not null" json:"cycle_number"`
	Status        string     `gorm:"type:varchar(50);default:'pending'" json:"status"` // pending, collecting, compiling, completed
	PeriodStart   time.Time  `gorm:"not null" json:"period_start"`
	PeriodEnd     time.Time  `gorm:"not null" json:"period_end"`
	TriggerReason string     `gorm:"type:varchar(50);not null" json:"trigger_reason"` // scheduled, churn_spike, revenue_drop, manual
	Deadline      time.Time  `gorm:"not null" json:"deadline"`
	ReportJSON    JSONB      `gorm:"type:jsonb;default:'{}'" json:"report_json"`
	ReportHTML    string     `gorm:"type:text" json:"report_html,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
	CompletedAt   *time.Time `json:"completed_at,omitempty"`
}

func (SalesCycle) TableName() string { return "sales_cycles" }

func (s *SalesCycle) BeforeCreate(tx *gorm.DB) error {
	if s.ID == "" {
		s.ID = uuid.New().String()
	}
	return nil
}

// AgentAssessment stores an agent's self-assessment response for a cycle.
type AgentAssessment struct {
	ID          string     `gorm:"type:uuid;primaryKey" json:"id"`
	CycleID     string     `gorm:"type:uuid;not null;index" json:"cycle_id"`
	AgentID     string     `gorm:"type:varchar(50);not null" json:"agent_id"`
	Status      string     `gorm:"type:varchar(50);default:'pending'" json:"status"` // pending, completed, failed
	Prompt      string     `gorm:"type:text" json:"prompt,omitempty"`
	Response    JSONB      `gorm:"type:jsonb;default:'{}'" json:"response"`
	TokensUsed  int        `gorm:"default:0" json:"tokens_used"`
	DurationMs  int64      `gorm:"default:0" json:"duration_ms"`
	CreatedAt   time.Time  `json:"created_at"`
	CompletedAt *time.Time `json:"completed_at,omitempty"`
}

func (AgentAssessment) TableName() string { return "agent_assessments" }

func (a *AgentAssessment) BeforeCreate(tx *gorm.DB) error {
	if a.ID == "" {
		a.ID = uuid.New().String()
	}
	return nil
}

// HumanQuestionnaire stores a team member's questionnaire response for a cycle.
type HumanQuestionnaire struct {
	ID          string     `gorm:"type:uuid;primaryKey" json:"id"`
	CycleID     string     `gorm:"type:uuid;not null;index" json:"cycle_id"`
	UserID      string     `gorm:"type:uuid;not null;index" json:"user_id"`
	UserName    string     `gorm:"type:varchar(255)" json:"user_name"`
	UserEmail   string     `gorm:"type:varchar(255)" json:"user_email"`
	Status      string     `gorm:"type:varchar(50);default:'pending'" json:"status"` // pending, submitted
	Responses   JSONB      `gorm:"type:jsonb;default:'{}'" json:"responses"`
	SubmittedAt *time.Time `json:"submitted_at,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
}

func (HumanQuestionnaire) TableName() string { return "human_questionnaires" }

func (h *HumanQuestionnaire) BeforeCreate(tx *gorm.DB) error {
	if h.ID == "" {
		h.ID = uuid.New().String()
	}
	return nil
}

// ActionItem represents a scored action from a Sales Intelligence cycle.
type ActionItem struct {
	ID                 string     `gorm:"type:uuid;primaryKey" json:"id"`
	CycleID            string     `gorm:"type:uuid;not null;index" json:"cycle_id"`
	Title              string     `gorm:"type:varchar(255);not null" json:"title"`
	Description        string     `gorm:"type:text" json:"description"`
	Source             string     `gorm:"type:varchar(50)" json:"source"` // agent_assessment, human_questionnaire, signal
	SourceID           string     `gorm:"type:uuid" json:"source_id,omitempty"`
	RevenueImpactScore int        `gorm:"default:0" json:"revenue_impact_score"` // 1-10
	EffortInverseScore int        `gorm:"default:0" json:"effort_inverse_score"` // 1-10
	ConfidenceScore    int        `gorm:"default:0" json:"confidence_score"`     // 1-10
	TotalScore         float64    `gorm:"type:decimal(5,2);default:0" json:"total_score"`
	Owner              string     `gorm:"type:varchar(100)" json:"owner,omitempty"`
	Deadline           *time.Time `json:"deadline,omitempty"`
	Status             string     `gorm:"type:varchar(50);default:'pending'" json:"status"` // pending, in_progress, completed, deferred
	Outcome            string     `gorm:"type:text" json:"outcome,omitempty"`
	CreatedAt          time.Time  `json:"created_at"`
	UpdatedAt          time.Time  `json:"updated_at"`
}

func (ActionItem) TableName() string { return "action_items" }

func (a *ActionItem) BeforeCreate(tx *gorm.DB) error {
	if a.ID == "" {
		a.ID = uuid.New().String()
	}
	a.TotalScore = float64(a.RevenueImpactScore)*0.5 + float64(a.EffortInverseScore)*0.3 + float64(a.ConfidenceScore)*0.2
	return nil
}

// ImprovementProposal stores an agent's proposed SKILL.md change.
type ImprovementProposal struct {
	ID               string     `gorm:"type:uuid;primaryKey" json:"id"`
	CycleID          string     `gorm:"type:uuid;not null;index" json:"cycle_id"`
	AgentID          string     `gorm:"type:varchar(50);not null" json:"agent_id"`
	Category         string     `gorm:"type:varchar(50)" json:"category"` // auto_apply, human_review
	CurrentBehavior  string     `gorm:"type:text" json:"current_behavior"`
	ProposedBehavior string     `gorm:"type:text" json:"proposed_behavior"`
	ExpectedImpact   string     `gorm:"type:text" json:"expected_impact"`
	MetricName       string     `gorm:"type:varchar(100)" json:"metric_name,omitempty"`
	Status           string     `gorm:"type:varchar(50);default:'proposed'" json:"status"` // proposed, approved, applied, rejected, reverted
	AppliedAt        *time.Time `json:"applied_at,omitempty"`
	MeasuredBefore   *float64   `json:"measured_before,omitempty"`
	MeasuredAfter    *float64   `json:"measured_after,omitempty"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
}

func (ImprovementProposal) TableName() string { return "improvement_proposals" }

func (p *ImprovementProposal) BeforeCreate(tx *gorm.DB) error {
	if p.ID == "" {
		p.ID = uuid.New().String()
	}
	return nil
}

// SalesSignal represents a detected churn or upsell signal for a company.
type SalesSignal struct {
	ID                string     `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID         string     `gorm:"type:uuid;not null;index" json:"company_id"`
	SignalType        string     `gorm:"type:varchar(50);not null" json:"signal_type"` // churn, upsell
	SignalName        string     `gorm:"type:varchar(100);not null" json:"signal_name"`
	Threshold         string     `gorm:"type:text" json:"threshold"`
	ActualValue       string     `gorm:"type:text" json:"actual_value"`
	Severity          string     `gorm:"type:varchar(50);default:'medium'" json:"severity"` // low, medium, high, critical
	RecommendedAction string     `gorm:"type:text" json:"recommended_action"`
	Status            string     `gorm:"type:varchar(50);default:'detected'" json:"status"` // detected, acknowledged, actioned, dismissed
	DetectedAt        time.Time  `gorm:"not null" json:"detected_at"`
	AcknowledgedAt    *time.Time `json:"acknowledged_at,omitempty"`
	CreatedAt         time.Time  `json:"created_at"`
}

func (SalesSignal) TableName() string { return "sales_signals" }

func (s *SalesSignal) BeforeCreate(tx *gorm.DB) error {
	if s.ID == "" {
		s.ID = uuid.New().String()
	}
	return nil
}
