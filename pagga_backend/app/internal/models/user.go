package models

import "time"

// User model for Privy auth and contracts.
type User struct {
	ID                     uint   `gorm:"primaryKey" json:"id"`
	Email                  string `gorm:"index" json:"email"`
	EmailVerified          bool   `json:"emailVerified"`
	PrivyUserID            string `json:"privyUserId"`
	PrivyLinkedAccountType string `json:"privyLinkedAccountType"`
	PrivyLinkedAccountID   string `json:"privyLinkedAccountId" gorm:"index"`
	PrivyWalletAddress     string `json:"privyWalletAddress"`

	// TONAddress   string `json:"tonAddress"`
	// TONPublicKey string `json:"tonPublicKey"`

	FirstName string `json:"firstName"`
	LastName  string `json:"lastName"`
	Username  string `json:"username"`
	PhotoURL  string `json:"photoUrl"`

	ContractsRemaining int `json:"contractsRemaining"`

	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}
