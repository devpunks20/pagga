package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// TeamMemberRole defines the role types for team members
type TeamMemberRole string

const (
	TeamMemberRoleOwner         TeamMemberRole = "OWNER"
	TeamMemberRoleAdmin         TeamMemberRole = "ADMIN"
	TeamMemberRoleLegalCounsel  TeamMemberRole = "LEGAL_COUNSEL"
	TeamMemberRoleMember        TeamMemberRole = "MEMBER"
)

// TeamMemberStatus defines the status types for team members
type TeamMemberStatus string

const (
	TeamMemberStatusActive   TeamMemberStatus = "ACTIVE"
	TeamMemberStatusPending  TeamMemberStatus = "PENDING"
	TeamMemberStatusInactive TeamMemberStatus = "INACTIVE"
)

// TeamMember represents a member of a company's team
type TeamMember struct {
	ID                    uint                  `gorm:"primaryKey" json:"id"`
	ExternalID            string                `gorm:"uniqueIndex;not null" json:"externalId"`

	// Company relationship
	CompanyID             uint                  `gorm:"not null;index:idx_team_members_company" json:"companyId"`
	Company               *Company              `gorm:"foreignKey:CompanyID;constraint:OnDelete:CASCADE" json:"company,omitempty"`

	// User relationship (nullable - becomes non-null when invitation is accepted)
	UserID                *uint                 `gorm:"index:idx_team_members_user" json:"userId,omitempty"`
	User                  *User                 `gorm:"foreignKey:UserID;constraint:OnDelete:SET NULL" json:"user,omitempty"`

	// Basic info
	Name                  string                `gorm:"not null" json:"name"`
	Email                 string                `gorm:"not null;index:idx_team_members_email" json:"email"`

	// Role and permissions
	Role                  TeamMemberRole        `gorm:"not null;type:varchar(50)" json:"role"`
	Status                TeamMemberStatus      `gorm:"not null;default:'PENDING';type:varchar(50);index:idx_team_members_status" json:"status"`
	Permissions           []byte                `gorm:"type:jsonb;not null;default:'{}'" json:"permissions"`

	// Invitation tracking
	InvitedBy             *uint                 `gorm:"index" json:"invitedBy,omitempty"`
	InvitedByUser         *User                 `gorm:"foreignKey:InvitedBy;constraint:OnDelete:SET NULL" json:"invitedByUser,omitempty"`
	InvitedAt             time.Time             `gorm:"not null" json:"invitedAt"`
	JoinedAt              *time.Time            `json:"joinedAt,omitempty"`
	LastActive            *time.Time            `json:"lastActive,omitempty"`

	// Invitation token
	InvitationToken       *string               `gorm:"uniqueIndex:idx_team_members_token" json:"invitationToken,omitempty"`
	InvitationExpiresAt   *time.Time            `json:"invitationExpiresAt,omitempty"`

	// Timestamps
	CreatedAt             time.Time             `json:"createdAt"`
	UpdatedAt             time.Time             `json:"updatedAt"`
}

// TableName specifies the table name for TeamMember model
func (TeamMember) TableName() string {
	return "team_members"
}

// BeforeCreate hook to generate external ID if not set
func (tm *TeamMember) BeforeCreate(tx *gorm.DB) error {
	if tm.ExternalID == "" {
		tm.ExternalID = uuid.New().String()
	}
	if tm.InvitedAt.IsZero() {
		tm.InvitedAt = time.Now()
	}
	return nil
}

// IsOwner checks if the team member has owner role
func (tm *TeamMember) IsOwner() bool {
	return tm.Role == TeamMemberRoleOwner
}

// IsAdmin checks if the team member has admin or owner role
func (tm *TeamMember) IsAdmin() bool {
	return tm.Role == TeamMemberRoleOwner || tm.Role == TeamMemberRoleAdmin
}

// IsActive checks if the team member is active
func (tm *TeamMember) IsActive() bool {
	return tm.Status == TeamMemberStatusActive
}

// CanManageTeam checks if the team member can manage other team members
func (tm *TeamMember) CanManageTeam() bool {
	return tm.IsAdmin()
}

// CanManageContracts checks if the team member can manage contracts
func (tm *TeamMember) CanManageContracts() bool {
	return tm.Role == TeamMemberRoleOwner ||
	       tm.Role == TeamMemberRoleAdmin ||
	       tm.Role == TeamMemberRoleLegalCounsel
}
