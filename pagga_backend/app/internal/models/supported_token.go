package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// SupportedToken represents reference table for which tokens work on which networks
type SupportedToken struct {
	ID              uint      `gorm:"primaryKey" json:"id"`
	ExternalID      string    `gorm:"uniqueIndex;not null" json:"externalId"`
	Network         string    `gorm:"not null;index" json:"network"` // base-sepolia, base, ethereum
	NetworkID       string    `gorm:"not null" json:"networkId"` // eip155:84532, eip155:8453, eip155:1
	TokenSymbol     string    `gorm:"not null;index" json:"tokenSymbol"` // USDC, ETH
	TokenName       string    `gorm:"not null" json:"tokenName"` // USD Coin (Testnet)
	ContractAddress string    `json:"contractAddress,omitempty"` // null for native ETH
	Decimals        int       `gorm:"not null;default:6" json:"decimals"`
	IsStablecoin    bool      `gorm:"default:false" json:"isStablecoin"`
	X402Supported   bool      `gorm:"default:false;index" json:"x402Supported"`
	CreatedAt       time.Time `json:"createdAt"`
}

// BeforeCreate hook to generate external ID if not set
func (t *SupportedToken) BeforeCreate(tx *gorm.DB) error {
	if t.ExternalID == "" {
		t.ExternalID = uuid.New().String()
	}
	return nil
}

// TableName specifies the table name for SupportedToken
func (SupportedToken) TableName() string {
	return "supported_tokens"
}
