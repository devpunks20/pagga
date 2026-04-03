package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// TreasuryBalance tracks token balances per wallet — updated by CFO Agent on every transaction
type TreasuryBalance struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	ExternalID  string    `gorm:"uniqueIndex;not null" json:"externalId"`
	CompanyID   uint      `gorm:"index;not null" json:"companyId"`
	WalletID    uint      `gorm:"index;not null" json:"walletId"`
	TokenSymbol string    `gorm:"not null;index" json:"tokenSymbol"` // USDC, ETH
	Balance     float64   `gorm:"not null;default:0" json:"balance"`
	BalanceUSD  float64   `gorm:"not null;default:0" json:"balanceUsd"` // USD equivalent
	LastSynced  *time.Time `json:"lastSynced,omitempty"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`

	// Relations
	Company     *Company       `json:"company,omitempty" gorm:"foreignKey:CompanyID"`
	Wallet      *CompanyWallet `json:"wallet,omitempty" gorm:"foreignKey:WalletID"`
}

// BeforeCreate hook to generate external ID if not set
func (b *TreasuryBalance) BeforeCreate(tx *gorm.DB) error {
	if b.ExternalID == "" {
		b.ExternalID = uuid.New().String()
	}
	return nil
}

// TableName specifies the table name for TreasuryBalance
func (TreasuryBalance) TableName() string {
	return "treasury_balances"
}
