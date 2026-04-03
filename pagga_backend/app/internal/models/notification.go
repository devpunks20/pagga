package models

import "time"

// NotificationType represents the type of notification
type NotificationType string

const (
	// Contract notifications
	NotificationTypeContractShared       NotificationType = "CONTRACT_SHARED"
	NotificationTypeContractSigned       NotificationType = "CONTRACT_SIGNED"
	NotificationTypeContractFullySigned  NotificationType = "CONTRACT_FULLY_SIGNED"
	NotificationTypeSignatureRequested   NotificationType = "SIGNATURE_REQUESTED"
	NotificationTypeContractStatusChange NotificationType = "CONTRACT_STATUS_CHANGE"
	NotificationTypeContractComment      NotificationType = "CONTRACT_COMMENT"

	// Partner/Team notifications
	NotificationTypePartnerInvited      NotificationType = "PARTNER_INVITED"
	NotificationTypePartnerAccepted     NotificationType = "PARTNER_ACCEPTED"
	NotificationTypePartnerDeclined     NotificationType = "PARTNER_DECLINED"
	NotificationTypePartnerRemoved      NotificationType = "PARTNER_REMOVED"
	NotificationTypePartnerRoleChanged  NotificationType = "PARTNER_ROLE_CHANGED"

	// Reimbursement notifications
	NotificationTypeReimbursementApproved NotificationType = "REIMBURSEMENT_APPROVED"
	NotificationTypeReimbursementRejected NotificationType = "REIMBURSEMENT_REJECTED"
)

// Notification represents an in-app notification for a user
type Notification struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	UserID    string    `gorm:"index;not null" json:"userId"` // User who receives this notification
	Type      NotificationType `gorm:"not null" json:"type"`
	Title     string    `gorm:"not null" json:"title"`
	Message   string    `gorm:"not null" json:"message"`
	IsRead    bool      `gorm:"default:false;index" json:"isRead"`

	// Optional metadata
	ContractID   *string   `json:"contractId,omitempty"`   // External contract ID
	ActionURL    string    `json:"actionUrl,omitempty"`     // URL to navigate when clicked
	ActorID      *string   `json:"actorId,omitempty"`       // User who triggered this notification
	ActorName    string    `json:"actorName,omitempty"`     // Name of the actor
	ActorEmail   string    `json:"actorEmail,omitempty"`    // Email of the actor
	IconType     string    `json:"iconType,omitempty"`      // Icon type for frontend (e.g., "contract", "signature", "alert")

	// Partner invitation metadata
	PartnerID        *string   `json:"partnerId,omitempty"`        // Company/Partner ID
	PartnerName      string    `json:"partnerName,omitempty"`      // Company name
	InvitationToken  string    `gorm:"index" json:"invitationToken,omitempty"` // Unique token for invitation acceptance
	InvitationStatus string    `json:"invitationStatus,omitempty"` // pending, accepted, declined

	CreatedAt time.Time `gorm:"index" json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// NotificationSummary represents a summary of user's notifications
type NotificationSummary struct {
	Total       int `json:"total"`
	Unread      int `json:"unread"`
	UnreadToday int `json:"unreadToday"`
}
