package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// CompanyWallet represents a Privy embedded wallet auto-created when a company is formed
type CompanyWallet struct {
	ID            uint      `gorm:"primaryKey" json:"id"`
	ExternalID    string    `gorm:"uniqueIndex;not null" json:"externalId"`
	CompanyID     uint      `gorm:"index;not null" json:"companyId"`
	WalletAddress string    `gorm:"not null;index" json:"walletAddress"` // Solana base58 address
	ChainType     string    `gorm:"not null;default:'solana'" json:"chainType"`
	Network       string    `gorm:"not null;default:'solana-devnet'" json:"network"` // solana-devnet for testnet
	NetworkID     string    `gorm:"not null;default:'solana-devnet'" json:"networkId"` // network identifier
	PrivyWalletID string    `json:"privyWalletId,omitempty"` // Privy's internal wallet ID
	Label         string    `gorm:"not null;default:'operating'" json:"label"` // operating, reserve, payroll
	IsPrimary     bool      `gorm:"default:true;index" json:"isPrimary"`
	Status        string    `gorm:"not null;default:'active'" json:"status"` // active, inactive, suspended
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`

	// Relations
	Company       *Company  `json:"company,omitempty" gorm:"foreignKey:CompanyID"`
}

// BeforeCreate hook to generate external ID if not set
func (w *CompanyWallet) BeforeCreate(tx *gorm.DB) error {
	if w.ExternalID == "" {
		w.ExternalID = uuid.New().String()
	}
	return nil
}
