package models

import (
	"database/sql/driver"
	"encoding/json"
	"time"
)

// Entity represents a registered company
type Entity struct {
	ID                 uint      `gorm:"primaryKey" json:"id"`
	ExternalID         string    `gorm:"uniqueIndex;not null" json:"externalId"`
	UserID             string    `gorm:"index;not null" json:"userId"`
	CompanyName        string    `gorm:"not null" json:"companyName"`
	LegalName          string    `json:"legalName"`
	EntityType         string    `gorm:"not null" json:"entityType"` // LLC, C-Corp
	Jurisdiction       string    `gorm:"not null" json:"jurisdiction"` // DE, WY
	Status             string    `gorm:"not null;default:'draft'" json:"status"` // draft, filing, active, dissolved
	FormationDate      *time.Time `json:"formationDate,omitempty"`
	StateFilingNumber  string    `json:"stateFilingNumber,omitempty"`
	EIN                string    `json:"ein,omitempty"`
	RegisteredAgent    string    `json:"registeredAgent"`
	PrincipalAddress   Address   `gorm:"embedded;embeddedPrefix:principal_" json:"principalAddress"`
	CreatedAt          time.Time `json:"createdAt"`
	UpdatedAt          time.Time `json:"updatedAt"`

	// Relations
	Members            []EntityMember `gorm:"foreignKey:EntityID" json:"members,omitempty"`
	Filings            []Filing       `gorm:"foreignKey:EntityID" json:"filings,omitempty"`
	Workflows          []Workflow     `gorm:"foreignKey:EntityID" json:"workflows,omitempty"`
}

// EntityMember represents a member, manager, director, or officer
type EntityMember struct {
	ID                  uint      `gorm:"primaryKey" json:"id"`
	EntityID            uint      `gorm:"index;not null" json:"entityId"`
	Name                string    `gorm:"not null" json:"name"`
	Email               string    `json:"email"`
	Role                string    `gorm:"not null" json:"role"` // member, manager, director, officer
	Title               string    `json:"title,omitempty"`
	OwnershipPercentage float64   `json:"ownershipPercentage"`
	Address             Address   `gorm:"embedded" json:"address"`
	IsActive            bool      `gorm:"default:true" json:"isActive"`
	CreatedAt           time.Time `json:"createdAt"`
	UpdatedAt           time.Time `json:"updatedAt"`
}

// Filing represents a state filing (annual report, amendment, etc.)
type Filing struct {
	ID                uint      `gorm:"primaryKey" json:"id"`
	ExternalID        string    `gorm:"uniqueIndex;not null" json:"externalId"`
	EntityID          uint      `gorm:"index;not null" json:"entityId"`
	FilingType        string    `gorm:"not null" json:"filingType"` // certificate_of_formation, annual_report, amendment, etc.
	Jurisdiction      string    `gorm:"not null" json:"jurisdiction"`
	Status            string    `gorm:"not null;default:'pending'" json:"status"` // pending, submitted, approved, rejected
	SubmittedAt       *time.Time `json:"submittedAt,omitempty"`
	ApprovedAt        *time.Time `json:"approvedAt,omitempty"`
	StateConfirmation string    `json:"stateConfirmation,omitempty"`
	DocumentIDs       JSONArray `gorm:"type:jsonb" json:"documentIds"`
	Expedited         bool      `json:"expedited"`
	RejectionReason   string    `json:"rejectionReason,omitempty"`
	CreatedAt         time.Time `json:"createdAt"`
	UpdatedAt         time.Time `json:"updatedAt"`

	Entity            Entity    `gorm:"foreignKey:EntityID" json:"entity,omitempty"`
}

// Workflow represents a multi-step formation workflow
type Workflow struct {
	ID             uint          `gorm:"primaryKey" json:"id"`
	ExternalID     string        `gorm:"uniqueIndex;not null" json:"externalId"`
	EntityID       uint          `gorm:"index;not null" json:"entityId"`
	WorkflowType   string        `gorm:"not null" json:"workflowType"` // incorporation, annual_report, amendment
	CurrentStep    string        `gorm:"not null" json:"currentStep"`
	Status         string        `gorm:"not null;default:'in_progress'" json:"status"` // in_progress, completed, failed, cancelled
	StepsCompleted JSONArray     `gorm:"type:jsonb" json:"stepsCompleted"`
	StepData       JSONB         `gorm:"type:jsonb" json:"stepData"`
	StartedAt      time.Time     `json:"startedAt"`
	CompletedAt    *time.Time    `json:"completedAt,omitempty"`
	CreatedAt      time.Time     `json:"createdAt"`
	UpdatedAt      time.Time     `json:"updatedAt"`

	Entity         Entity        `gorm:"foreignKey:EntityID" json:"entity,omitempty"`
	Steps          []WorkflowStep `gorm:"foreignKey:WorkflowID" json:"steps,omitempty"`
}

// WorkflowStep represents an individual step in a workflow
type WorkflowStep struct {
	ID             uint       `gorm:"primaryKey" json:"id"`
	WorkflowID     uint       `gorm:"index;not null" json:"workflowId"`
	StepName       string     `gorm:"not null" json:"stepName"`
	StepOrder      int        `gorm:"not null" json:"stepOrder"`
	Status         string     `gorm:"not null;default:'pending'" json:"status"` // pending, in_progress, completed, failed, skipped
	RequiresApproval bool     `json:"requiresApproval"`
	ApprovedBy     string     `json:"approvedBy,omitempty"`
	ApprovedAt     *time.Time `json:"approvedAt,omitempty"`
	StartedAt      *time.Time `json:"startedAt,omitempty"`
	CompletedAt    *time.Time `json:"completedAt,omitempty"`
	ErrorMessage   string     `json:"errorMessage,omitempty"`
	StepData       JSONB      `gorm:"type:jsonb" json:"stepData"`
	CreatedAt      time.Time  `json:"createdAt"`
	UpdatedAt      time.Time  `json:"updatedAt"`
}

// ComplianceDeadline represents upcoming entity compliance deadlines
type ComplianceDeadline struct {
	ID             uint       `gorm:"primaryKey" json:"id"`
	EntityID       uint       `gorm:"index;not null" json:"entityId"`
	DeadlineType   string     `gorm:"not null" json:"deadlineType"` // annual_report, franchise_tax, boi_report
	DueDate        time.Time  `gorm:"not null;index" json:"dueDate"`
	Jurisdiction   string     `gorm:"not null" json:"jurisdiction"`
	Status         string     `gorm:"not null;default:'upcoming'" json:"status"` // upcoming, reminded, filed, overdue
	RemindedAt     *time.Time `json:"remindedAt,omitempty"`
	FiledAt        *time.Time `json:"filedAt,omitempty"`
	FilingID       *uint      `json:"filingId,omitempty"`
	CreatedAt      time.Time  `json:"createdAt"`
	UpdatedAt      time.Time  `json:"updatedAt"`

	Entity         Entity     `gorm:"foreignKey:EntityID" json:"entity,omitempty"`
	Filing         *Filing    `gorm:"foreignKey:FilingID" json:"filing,omitempty"`
}

// Address embedded struct
type Address struct {
	Street  string `json:"street"`
	City    string `json:"city"`
	State   string `json:"state"`
	Zip     string `json:"zip"`
	Country string `json:"country"`
}
// JSONArray type for PostgreSQL JSON arrays
type JSONArray []string

// Value implements the driver.Valuer interface for JSONArray
func (j JSONArray) Value() (driver.Value, error) {
	if j == nil {
		return nil, nil
	}
	return json.Marshal(j)
}

// Scan implements the sql.Scanner interface for JSONArray
func (j *JSONArray) Scan(value interface{}) error {
	if value == nil {
		*j = nil
		return nil
	}
	bytes, ok := value.([]byte)
	if !ok {
		return nil
	}
	return json.Unmarshal(bytes, j)
}
