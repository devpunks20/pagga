package models

import (
	"database/sql/driver"
	"encoding/json"
	"time"

	"github.com/lib/pq"
)

// JSONB is a custom type for PostgreSQL JSONB fields
type JSONB map[string]interface{}

// Value implements the driver.Valuer interface
func (j JSONB) Value() (driver.Value, error) {
	if j == nil {
		return nil, nil
	}
	return json.Marshal(j)
}

// Scan implements the sql.Scanner interface
func (j *JSONB) Scan(value interface{}) error {
	if value == nil {
		*j = nil
		return nil
	}
	bytes, ok := value.([]byte)
	if !ok {
		return nil
	}
	return json.Unmarshal(bytes, j)
}

// ContractStatus represents allowed statuses of a contract.
type ContractStatus string

const (
	ContractStatusDraft            ContractStatus = "DRAFT"
	ContractStatusPendingSignature ContractStatus = "PENDING_SIGNATURE"
	ContractStatusReadyForSign     ContractStatus = "READY_FOR_SIGN"
	ContractStatusPartiallySigned  ContractStatus = "PARTIALLY_SIGNED"
	ContractStatusSigned           ContractStatus = "SIGNED"
	ContractStatusDeclined         ContractStatus = "DECLINED"
	ContractStatusExpired          ContractStatus = "EXPIRED"
	ContractStatusCancelled        ContractStatus = "CANCELLED"
)

// Contract is a high-level document that can be signed by multiple parties.
type Contract struct {
	ID             uint           `gorm:"primaryKey" json:"id"`
	ExternalID     string         `gorm:"uniqueIndex" json:"externalId"`
	TemplateID     string         `json:"templateId"`
	CreatorID      string         `json:"creatorId"`
	SignatoriesIDs pq.StringArray `gorm:"type:text[]" json:"signatoriesIds"`
	Status         ContractStatus `json:"status"`

	Parameters JSONB  `json:"parameters" gorm:"type:jsonb"`
	FileData   JSONB  `json:"fileData" gorm:"type:jsonb"`
	FileHash   string `json:"fileHash"`
	Content    string `json:"content" gorm:"type:text"`

	ContractKey string `json:"contractKey"`
	Metadata    JSONB  `json:"metadata" gorm:"type:jsonb"`
	IsShared    bool   `json:"isShared"`

	Parties []ContractParty `json:"parties"`

	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// ContractParty describes one participant of a contract.
type ContractParty struct {
	ID         uint   `gorm:"primaryKey" json:"id"`
	PartyID    string `json:"partyId"` // usually email
	Parameters JSONB  `json:"parameters" gorm:"type:jsonb"`

	Role      int    `json:"role"`
	RoleName  string `json:"roleName"`
	Type      string `json:"type"`
	LevelName string `json:"levelName"`

	PhotoURL   string `json:"photoUrl"`
	ContractID uint   `json:"contractId"`
}

// ContractShareToken is used for email/public sharing of contracts.
type ContractShareToken struct {
	ID             uint       `gorm:"primaryKey" json:"id"`
	Token          string     `gorm:"uniqueIndex" json:"token"`
	ContractID     uint       `json:"contractId"`
	RecipientEmail string     `json:"recipientEmail"`
	RecipientID    string     `json:"recipientId"`
	ExpiresAt      time.Time  `json:"expiresAt"`
	ViewedAt       *time.Time `json:"viewedAt,omitempty"`

	CreatedAt time.Time `json:"createdAt"`
}

// UserSignature represents one user's signature over a contract document.
type UserSignature struct {
	UserID        string `json:"userId"`
	SignatureData string `json:"signatureData"`
	SignedAt      string `json:"signedAt"`
}

// SignatureData is stored as JSONB inside ContractSignature.
type SignatureData struct {
	FileHash   string          `json:"fileHash"`
	Signatures []UserSignature `json:"signatures"`
}

// GetSignaturesResponse is the response for GET /contracts/:id/signatures (Delegate format).
type GetSignaturesResponse struct {
	ContractID uint          `json:"contractId"`
	Signatures SignatureData `json:"signatures"`
}

// ContractSignature aggregates signatures for a contract.
type ContractSignature struct {
	ID         uint  `gorm:"primaryKey" json:"id"`
	ContractID uint  `json:"contractId"`
	Signatures JSONB `json:"signatures" gorm:"type:jsonb"`
}

// PendingContractItem represents a contract with share metadata for pending list.
type PendingContractItem struct {
	Contract  Contract `json:"contract"`
	Token     string   `json:"token"`
	SharedAt  string   `json:"sharedAt"`
	ExpiresAt string   `json:"expiresAt"`
}

// PendingContractsResponse is the response for GetPendingContracts.
type PendingContractsResponse struct {
	Contracts []PendingContractItem `json:"contracts"`
	Count     int                   `json:"count"`
}

// ContractsByStatusResponse groups contracts by category.
type ContractsByStatusResponse struct {
	Drafts    []Contract `json:"drafts"`
	OnSigning []Contract `json:"onSigning"`
	Signed    []Contract `json:"signed"`
	Archived  []Contract `json:"archived"`
}
