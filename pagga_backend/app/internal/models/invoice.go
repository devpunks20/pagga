package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// InvoiceStatus represents the status of an invoice.
type InvoiceStatus string

const (
	InvoiceStatusDraft     InvoiceStatus = "DRAFT"
	InvoiceStatusSent      InvoiceStatus = "SENT"
	InvoiceStatusPaid      InvoiceStatus = "PAID"
	InvoiceStatusOverdue   InvoiceStatus = "OVERDUE"
	InvoiceStatusCancelled InvoiceStatus = "CANCELLED"
)

// Invoice represents an invoice for services or products.
type Invoice struct {
	ID            uint          `gorm:"primaryKey" json:"id"`
	ExternalID    string        `gorm:"uniqueIndex" json:"externalId"`
	InvoiceNumber string        `gorm:"index" json:"invoiceNumber"` // e.g., INV-2024-001

	// Related entities
	CompanyID     *uint         `json:"companyId,omitempty"`     // Optional company issuing invoice
	Company       *Company      `json:"company,omitempty" gorm:"foreignKey:CompanyID"`
	ContractID    *uint         `json:"contractId,omitempty"`    // Optional contract reference
	Contract      *Contract     `json:"contract,omitempty" gorm:"foreignKey:ContractID"`

	// Customer info (if not linked to existing company)
	CustomerName  string        `json:"customerName"`
	CustomerEmail string        `json:"customerEmail"`

	// Financial details
	Amount        float64       `json:"amount"`        // Total amount
	Currency      string        `json:"currency"`      // e.g., "USD", "EUR"
	DueDate       time.Time     `json:"dueDate"`
	IssueDate     time.Time     `json:"issueDate"`
	Status        InvoiceStatus `json:"status"`

	// Line items as JSONB
	Items         JSONB         `json:"items" gorm:"type:jsonb"`    // Array of invoice line items
	Notes         string        `json:"notes" gorm:"type:text"`     // Additional notes
	Metadata      JSONB         `json:"metadata" gorm:"type:jsonb"` // Custom fields

	// Owner
	UserID        string        `gorm:"index;not null" json:"userId"` // User who created this invoice

	CreatedAt     time.Time     `json:"createdAt"`
	UpdatedAt     time.Time     `json:"updatedAt"`
	PaidAt        *time.Time    `json:"paidAt,omitempty"`
}

// InvoiceLineItem represents a single line item in an invoice.
type InvoiceLineItem struct {
	Description string  `json:"description"`
	Quantity    float64 `json:"quantity"`
	UnitPrice   float64 `json:"unitPrice"`
	Amount      float64 `json:"amount"` // quantity * unitPrice
}

// BeforeCreate hook to generate external ID and invoice number if not set.
func (i *Invoice) BeforeCreate(tx *gorm.DB) error {
	if i.ExternalID == "" {
		i.ExternalID = uuid.New().String()
	}
	if i.InvoiceNumber == "" {
		// Generate invoice number (format: INV-YYYY-XXXXX)
		var count int64
		tx.Model(&Invoice{}).Count(&count)
		i.InvoiceNumber = time.Now().Format("INV-2006-") + uuid.New().String()[:8]
	}
	return nil
}
