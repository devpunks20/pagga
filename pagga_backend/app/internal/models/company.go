package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// Company represents a registered business entity in the platform.
type Company struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	ExternalID     string    `gorm:"uniqueIndex" json:"external_id"`
	Name           string    `gorm:"not null" json:"name"`
	LegalName      string    `json:"legal_name"`
	DBA            string    `json:"dba"`              // Doing Business As
	CompanyType    string    `json:"company_type"`     // e.g., "LLC", "C-Corp", "S-Corp"
	Industry       string    `json:"industry"`
	Description    string    `json:"description"`

	// Location
	Address        string    `json:"address"`
	City           string    `json:"city"`
	State          string    `json:"state"`
	Country        string    `json:"country"`
	PostalCode     string    `json:"postal_code"`

	// Registration & Tax
	TaxID          string    `json:"tax_id"`               // Tax ID / EIN
	RegistrationNumber string `json:"registration_number"` // Business registration number
	FoundedYear    *int      `json:"founded_year"`

	// Contact Information
	Email          string    `json:"email"`
	Phone          string    `json:"phone"`
	Website        string    `json:"website"`

	// Company Details
	EmployeeCount  string    `json:"employee_count"`  // e.g., "1-10", "11-50"
	AnnualRevenue  string    `json:"annual_revenue"`  // e.g., "$0-$1M", "$1M-$10M"

	// Owner
	UserID         string    `gorm:"index;not null" json:"user_id"` // User who created this company

	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

// BeforeCreate hook to generate external ID if not set.
func (c *Company) BeforeCreate(tx *gorm.DB) error {
	if c.ExternalID == "" {
		c.ExternalID = uuid.New().String()
	}
	return nil
}
