package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// X402Endpoint represents an x402 payment endpoint for invoices or services
// When a client hits the endpoint, they get 402 Payment Required with USDC payment info
type X402Endpoint struct {
	ID               uint       `gorm:"primaryKey" json:"id"`
	ExternalID       string     `gorm:"uniqueIndex;not null" json:"externalId"`
	CompanyID        uint       `gorm:"index;not null" json:"companyId"`
	EndpointPath     string     `gorm:"not null;index" json:"endpointPath"` // /api/v1/x402/pay/invoice/{id}
	ResourceType     string     `gorm:"not null;index" json:"resourceType"` // invoice, service
	ResourceID       uint       `gorm:"not null;index" json:"resourceId"` // the invoice/service ID
	Amount           float64    `gorm:"not null" json:"amount"`
	TokenSymbol      string     `gorm:"not null;default:'USDC'" json:"tokenSymbol"`
	Network          string     `gorm:"not null;default:'solana-devnet'" json:"network"`
	RecipientAddress string     `gorm:"not null" json:"recipientAddress"` // company's wallet address
	Status           string     `gorm:"not null;default:'active';index" json:"status"` // active, paid, expired
	PaidAt           *time.Time `json:"paidAt,omitempty"`
	TxHash           string     `json:"txHash,omitempty"`
	CreatedAt        time.Time  `json:"createdAt"`
	ExpiresAt        *time.Time `json:"expiresAt,omitempty"`

	// Relations
	Company          *Company   `json:"company,omitempty" gorm:"foreignKey:CompanyID"`
}

// BeforeCreate hook to generate external ID if not set
func (e *X402Endpoint) BeforeCreate(tx *gorm.DB) error {
	if e.ExternalID == "" {
		e.ExternalID = uuid.New().String()
	}
	return nil
}

// TableName specifies the table name for X402Endpoint
func (X402Endpoint) TableName() string {
	return "x402_endpoints"
}
