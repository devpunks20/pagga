package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// TreasuryTransaction represents every money movement — inflows, outflows
// The COO dashboard reads this table
type TreasuryTransaction struct {
	ID               uint       `gorm:"primaryKey" json:"id"`
	ExternalID       string     `gorm:"uniqueIndex;not null" json:"externalId"`
	CompanyID        uint       `gorm:"index;not null" json:"companyId"`
	WalletID         *uint      `gorm:"index" json:"walletId,omitempty"`
	Type             string     `gorm:"not null;index" json:"type"` // inflow or outflow
	Category         string     `gorm:"not null;index" json:"category"` // invoice_payment, payroll, filing_fee, api_service, subscription, other
	Amount           float64    `gorm:"not null" json:"amount"`
	TokenSymbol      string     `gorm:"not null" json:"tokenSymbol"` // USDC, USD, ETH
	AmountUSD        float64    `json:"amountUsd,omitempty"`
	CounterpartyName string     `json:"counterpartyName,omitempty"`
	Description      string     `gorm:"type:text" json:"description"`
	ReferenceType    string     `json:"referenceType,omitempty"` // invoice, contract, payroll_run
	ReferenceID      *uint      `json:"referenceId,omitempty"`
	TxHash           string     `gorm:"index" json:"txHash,omitempty"` // on-chain tx hash
	Network          string     `json:"network,omitempty"`
	X402PaymentID    string     `json:"x402PaymentId,omitempty"`
	Status           string     `gorm:"not null;default:'pending';index" json:"status"` // pending, confirmed, settled
	InitiatedBy      string     `json:"initiatedBy,omitempty"` // cfo_agent, founder, x402_webhook
	CreatedAt        time.Time  `gorm:"index" json:"createdAt"` // Indexed for time-series queries
	SettledAt        *time.Time `json:"settledAt,omitempty"`

	// Relations
	Company          *Company       `json:"company,omitempty" gorm:"foreignKey:CompanyID"`
	Wallet           *CompanyWallet `json:"wallet,omitempty" gorm:"foreignKey:WalletID"`
}

// BeforeCreate hook to generate external ID if not set
func (t *TreasuryTransaction) BeforeCreate(tx *gorm.DB) error {
	if t.ExternalID == "" {
		t.ExternalID = uuid.New().String()
	}
	return nil
}

// TableName specifies the table name for TreasuryTransaction
func (TreasuryTransaction) TableName() string {
	return "treasury_transactions"
}
