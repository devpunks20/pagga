package models

import (
	"time"

	"gorm.io/datatypes"
)

// PaggaOrderStatus represents the lifecycle of an order submitted to Pagga.
type PaggaOrderStatus string

const (
	PaggaOrderStatusPending    PaggaOrderStatus = "pending"    // Created, waiting to be submitted to Pagga portal
	PaggaOrderStatusSubmitted  PaggaOrderStatus = "submitted"  // Manually submitted to Pagga portal by admin
	PaggaOrderStatusProcessing PaggaOrderStatus = "processing" // Pagga confirmed receipt / in progress
	PaggaOrderStatusCompleted  PaggaOrderStatus = "completed"  // Pagga completed the order
	PaggaOrderStatusRejected   PaggaOrderStatus = "rejected"   // Pagga rejected the order
	PaggaOrderStatusCancelled  PaggaOrderStatus = "cancelled"  // Order cancelled before submission
)

// PaggaOrderType represents the type of wholesale service being ordered.
type PaggaOrderType string

const (
	PaggaOrderTypeFormation       PaggaOrderType = "formation"
	PaggaOrderTypeFormationBundle PaggaOrderType = "formation_bundle" // Formation + EIN + RA
	PaggaOrderTypeRegisteredAgent PaggaOrderType = "registered_agent"
	PaggaOrderTypeEIN             PaggaOrderType = "ein"
	PaggaOrderTypeAnnualReport    PaggaOrderType = "annual_report"
	PaggaOrderTypeAmendment       PaggaOrderType = "amendment"
	PaggaOrderTypeChangeOfRA      PaggaOrderType = "change_of_ra"
	PaggaOrderTypeResignation     PaggaOrderType = "resignation"
	PaggaOrderTypeGoodStanding    PaggaOrderType = "good_standing"
	PaggaOrderTypeMailForwarding  PaggaOrderType = "mail_forwarding"
)

// PaggaOrder tracks an order placed with Pagga wholesale services.
type PaggaOrder struct {
	ID string `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`

	// Links to existing entities (all optional)
	EntityID    *uint   `gorm:"index" json:"entity_id,omitempty"`
	WorkflowID  *uint   `gorm:"index" json:"workflow_id,omitempty"`
	FilingID    *uint   `gorm:"index" json:"filing_id,omitempty"`
	PartnerID   *string `gorm:"type:uuid;index" json:"partner_id,omitempty"`

	// Order details
	OrderType    PaggaOrderType   `gorm:"type:varchar(30);not null" json:"order_type"`
	Status       PaggaOrderStatus `gorm:"type:varchar(20);not null;default:'pending'" json:"status"`
	CompanyName  string           `gorm:"type:varchar(255);not null" json:"company_name"`
	EntityType   string           `gorm:"type:varchar(20)" json:"entity_type"`
	Jurisdiction string           `gorm:"type:varchar(10);not null" json:"jurisdiction"`
	HasSSN       bool             `gorm:"default:false" json:"has_ssn"`

	// Pricing (in cents)
	WholesaleCents int `gorm:"not null;default:0" json:"wholesale_cents"`
	StateFeeCents  int `gorm:"not null;default:0" json:"state_fee_cents"`
	TotalCents     int `gorm:"not null;default:0" json:"total_cents"`

	// Pagga portal tracking
	PaggaReference string     `gorm:"type:varchar(255)" json:"pagga_reference,omitempty"`
	SubmittedBy    string     `gorm:"type:varchar(255)" json:"submitted_by,omitempty"`
	SubmittedAt    *time.Time `json:"submitted_at,omitempty"`
	CompletedAt    *time.Time `json:"completed_at,omitempty"`
	RejectionReason string   `gorm:"type:text" json:"rejection_reason,omitempty"`

	// Results from Pagga (populated on completion)
	StateFilingNumber string `gorm:"type:varchar(100)" json:"state_filing_number,omitempty"`
	EINNumber         string `gorm:"type:varchar(20)" json:"ein_number,omitempty"`

	// Flexible metadata for order-specific data
	Metadata datatypes.JSON `gorm:"type:jsonb;default:'{}'" json:"metadata,omitempty"`

	// Admin notes
	Notes string `gorm:"type:text" json:"notes,omitempty"`

	CreatedAt time.Time `gorm:"not null;default:now()" json:"created_at"`
	UpdatedAt time.Time `gorm:"not null;default:now()" json:"updated_at"`
}

func (PaggaOrder) TableName() string {
	return "pagga_orders"
}
