package models

import (
	"time"

	"gorm.io/datatypes"
)

// IncorporationStatus represents the state of an incorporation
type IncorporationStatus string

const (
	IncorporationStatusDraft     IncorporationStatus = "draft"
	IncorporationStatusReview    IncorporationStatus = "review"
	IncorporationStatusSigned    IncorporationStatus = "signed"
	IncorporationStatusFiled     IncorporationStatus = "filed"
	IncorporationStatusCompleted IncorporationStatus = "completed"
	IncorporationStatusRejected  IncorporationStatus = "rejected"
)

// EntityType represents the type of entity being incorporated
type EntityType string

const (
	EntityTypeCCorp   EntityType = "c_corp"
	EntityTypeSCorp   EntityType = "s_corp"
	EntityTypeLLC     EntityType = "llc"
	EntityTypeDAOLLC  EntityType = "dao_llc"
)

// StateOfFormation represents the state where the company is incorporated
type StateOfFormation string

const (
	StateDelaware StateOfFormation = "delaware"
	StateWyoming  StateOfFormation = "wyoming"
)

// PaymentStatus represents the payment state
type PaymentStatus string

const (
	PaymentStatusPending   PaymentStatus = "pending"
	PaymentStatusCompleted PaymentStatus = "completed"
	PaymentStatusFailed    PaymentStatus = "failed"
)

// Incorporation tracks the incorporation process for a partner
type Incorporation struct {
	ID        string              `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	PartnerID string              `gorm:"type:uuid;not null" json:"partner_id"`

	// Status tracking
	Status      IncorporationStatus `gorm:"type:varchar(20);not null;default:'draft'" json:"status"`
	CurrentStep int                 `gorm:"not null;default:1" json:"current_step"`

	// Step 1: Company Details
	CompanyName       string           `gorm:"type:varchar(255)" json:"company_name"`
	EntityType        EntityType       `gorm:"type:varchar(20)" json:"entity_type"`
	StateOfFormation  StateOfFormation `gorm:"type:varchar(20)" json:"state_of_formation"`
	FiscalYearEnd     string           `gorm:"type:varchar(20);default:'December 31'" json:"fiscal_year_end"`
	AuthorizedShares  string           `gorm:"type:varchar(20);default:'10,000,000'" json:"authorized_shares"`
	ParValue          string           `gorm:"type:varchar(20);default:'$0.00001'" json:"par_value"`
	ManagementType    string           `gorm:"type:varchar(20)" json:"management_type"` // LLC only

	// Step 2: Founders
	IncorporatorName    string         `gorm:"type:varchar(255)" json:"incorporator_name"`
	IncorporatorEmail   string         `gorm:"type:varchar(255)" json:"incorporator_email"`
	IncorporatorAddress string         `gorm:"type:text" json:"incorporator_address"`
	Directors           datatypes.JSON `gorm:"type:jsonb;default:'[]'" json:"directors"` // Array of Director objects
	CEOName             string         `gorm:"type:varchar(255)" json:"ceo_name"`
	SecretaryName       string         `gorm:"type:varchar(255)" json:"secretary_name"`
	TreasurerName       string         `gorm:"type:varchar(255)" json:"treasurer_name"`

	// Step 3: Signature
	SignatureName     string     `gorm:"type:varchar(255)" json:"signature_name"`
	SignatureImageURL string     `gorm:"type:varchar(500)" json:"signature_image_url"`
	SignedAt          *time.Time `json:"signed_at"`
	SignerIP          string     `gorm:"type:varchar(45)" json:"signer_ip"`

	// Filing
	FiledAt          *time.Time `json:"filed_at"`
	FilingReference  string     `gorm:"type:varchar(100)" json:"filing_reference"`
	CompletedAt      *time.Time `json:"completed_at"`
	RejectionReason  string     `gorm:"type:text" json:"rejection_reason"`

	// Payment
	AmountCents   int           `gorm:"not null;default:39900" json:"amount_cents"` // $399.00
	PaymentStatus PaymentStatus `gorm:"type:varchar(20);default:'pending'" json:"payment_status"`
	PaymentID     string        `gorm:"type:varchar(255)" json:"payment_id"`

	// Metadata
	CreatedAt time.Time `gorm:"not null;default:now()" json:"created_at"`
	UpdatedAt time.Time `gorm:"not null;default:now()" json:"updated_at"`
}

// Director represents a company director
type Director struct {
	Name    string `json:"name"`
	Email   string `json:"email"`
	Address string `json:"address"`
}

// IncorporationDocument represents a generated legal document
type IncorporationDocument struct {
	ID              string     `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	IncorporationID string     `gorm:"type:uuid;not null" json:"incorporation_id"`

	Name        string `gorm:"type:varchar(100);not null" json:"name"`
	Filename    string `gorm:"type:varchar(255);not null" json:"filename"`
	StoragePath string `gorm:"type:varchar(500);not null" json:"storage_path"`
	FileSize    int    `json:"file_size"`
	PageCount   int    `json:"page_count"`

	// Signature
	Signed   bool       `gorm:"default:false" json:"signed"`
	SignedAt *time.Time `json:"signed_at"`

	CreatedAt time.Time `gorm:"not null;default:now()" json:"created_at"`
}

// IncorporationAuditLog tracks all actions for compliance
type IncorporationAuditLog struct {
	ID              string         `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	IncorporationID string         `gorm:"type:uuid;not null" json:"incorporation_id"`

	Action     string         `gorm:"type:varchar(50);not null" json:"action"`
	Details    datatypes.JSON `gorm:"type:jsonb" json:"details"`
	IPAddress  string         `gorm:"type:varchar(45)" json:"ip_address"`
	UserAgent  string         `gorm:"type:text" json:"user_agent"`

	CreatedAt time.Time `gorm:"not null;default:now()" json:"created_at"`
}

// TableName overrides the table name
func (Incorporation) TableName() string {
	return "incorporations"
}

func (IncorporationDocument) TableName() string {
	return "incorporation_documents"
}

func (IncorporationAuditLog) TableName() string {
	return "incorporation_audit_log"
}
