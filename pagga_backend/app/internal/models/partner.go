package models

import (
	"time"

	"gorm.io/datatypes"
)

// Partner represents a business partner/client in the system
type Partner struct {
	ID                  string         `gorm:"primaryKey;type:uuid;default:gen_random_uuid()" json:"id"`
	ExternalID          string         `gorm:"unique;not null" json:"external_id"`
	UserID              string         `gorm:"type:varchar(255);index" json:"user_id"` // Creator/owner user
	LegalName           string         `gorm:"type:varchar(255);not null" json:"legal_name"`
	DBA                 string         `gorm:"type:varchar(255)" json:"dba,omitempty"`
	Industry            string         `gorm:"type:varchar(100)" json:"industry"`
	BusinessType        string         `gorm:"type:varchar(100)" json:"business_type"` // "C-Corp", "S-Corp", "LLC", "Not Yet Formed"
	IsWeb3Native        bool           `gorm:"default:false" json:"is_web3_native"`
	Blockchains         datatypes.JSON `gorm:"type:jsonb" json:"blockchains,omitempty"` // Array of blockchain names
	EmployeeCount       string         `gorm:"type:varchar(50);not null:false" json:"employee_count,omitempty"`
	AnnualRevenue       string         `gorm:"type:varchar(100)" json:"annual_revenue,omitempty"`
	PrimaryContactEmail string         `gorm:"type:varchar(255)" json:"primary_contact_email"`
	Website             string         `gorm:"type:varchar(255)" json:"website,omitempty"`
	Status              PartnerStatus  `gorm:"type:varchar(20);default:'pending'" json:"status"`
	HasEntity           bool           `gorm:"default:false" json:"has_entity"` // True if incorporated/formed
	Address             string         `gorm:"type:varchar(255)" json:"address,omitempty"`
	City                string         `gorm:"type:varchar(100)" json:"city,omitempty"`
	State               string         `gorm:"type:varchar(100)" json:"state,omitempty"`
	PostalCode          string         `gorm:"type:varchar(20)" json:"postal_code,omitempty"`
	Country             string         `gorm:"type:varchar(100);default:'United States'" json:"country,omitempty"`
	Timezone            string         `gorm:"type:varchar(50)" json:"timezone,omitempty"`
	FoundedYear         int            `json:"founded_year,omitempty"`
	CompanySize         string         `gorm:"type:varchar(50)" json:"company_size,omitempty"`
	RevenueRange        string         `gorm:"type:varchar(100)" json:"revenue_range,omitempty"`
	FundingStage        string         `gorm:"type:varchar(100)" json:"funding_stage,omitempty"`
	PrimaryWallet       string         `gorm:"type:varchar(255)" json:"primary_wallet,omitempty"`
	WalletAddresses     datatypes.JSON `gorm:"type:jsonb" json:"wallet_addresses,omitempty"` // map[chain]address e.g. {"solana":"Abc..."}
	AcceptsCrypto       bool           `gorm:"default:false" json:"accepts_crypto"`
	Departments         datatypes.JSON `gorm:"type:jsonb" json:"departments,omitempty"`
	PrimaryLanguage     string         `gorm:"type:varchar(50)" json:"primary_language,omitempty"`
	OperatingHours      string         `gorm:"type:varchar(255)" json:"operating_hours,omitempty"`
	PrimaryGoal         string         `gorm:"type:text" json:"primary_goal,omitempty"`
	Challenges          datatypes.JSON `gorm:"type:jsonb" json:"challenges,omitempty"`
	DesiredAgents       datatypes.JSON `gorm:"type:jsonb" json:"desired_agents,omitempty"`
	BudgetRange         string         `gorm:"type:varchar(100)" json:"budget_range,omitempty"`
	PrimaryContactName  string         `gorm:"type:varchar(255)" json:"primary_contact_name,omitempty"`
	PrimaryContactRole  string         `gorm:"type:varchar(100)" json:"primary_contact_role,omitempty"`
	SecondaryContact    JSONB          `gorm:"type:jsonb" json:"secondary_contact,omitempty"`
	TaxID               string         `gorm:"type:varchar(100)" json:"tax_id,omitempty"`
	RegistrationNumber  string         `gorm:"type:varchar(100)" json:"registration_number,omitempty"`
	Licenses            datatypes.JSON `gorm:"type:jsonb" json:"licenses,omitempty"`
	Certifications      datatypes.JSON `gorm:"type:jsonb" json:"certifications,omitempty"`
	ProfileCompletedAt  *time.Time     `json:"profile_completed_at,omitempty"`
	ProfileCompletionMethod string     `gorm:"type:varchar(50)" json:"profile_completion_method,omitempty"`
	ProfileData         JSONB          `gorm:"type:jsonb" json:"profile_data,omitempty"`
	IsVerified          bool           `gorm:"default:false" json:"is_verified"`
	CreatedAt           time.Time      `json:"created_at"`
	UpdatedAt           time.Time      `json:"updated_at"`
}

type PartnerStatus string

const (
	PartnerStatusPending  PartnerStatus = "pending"
	PartnerStatusActive   PartnerStatus = "active"
	PartnerStatusInactive PartnerStatus = "inactive"
	PartnerStatusInvited  PartnerStatus = "invited"
	PartnerStatusArchived PartnerStatus = "archived"
)

func (Partner) TableName() string {
	return "partners"
}
