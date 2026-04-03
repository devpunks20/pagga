package services

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"
)

var (
	ErrInvalidPermissions    = errors.New("invalid permissions")
	ErrInvalidRole           = errors.New("invalid role")
	ErrCannotInviteOwner     = errors.New("cannot invite owner role")
	ErrInsufficientPermissions = errors.New("insufficient permissions to perform this action")
)

// TeamService handles business logic for team member management.
type TeamService interface {
	// Team member operations
	GetMembers(ctx context.Context, companyID uint, filters map[string]interface{}) ([]models.TeamMember, int64, error)
	GetMemberByID(ctx context.Context, externalID string) (*models.TeamMember, error)
	GetMemberByUserIDAndCompanyID(ctx context.Context, userID uint, companyID uint) (*models.TeamMember, error)
	InviteMember(ctx context.Context, companyID uint, inviterUserID uint, req *InviteMemberRequest) (*models.TeamMember, error)
	UpdateMember(ctx context.Context, externalID string, req *UpdateMemberRequest) (*models.TeamMember, error)
	UpdateMemberRole(ctx context.Context, externalID string, requesterUserID uint, newRole string) (*models.TeamMember, error)
	DeleteMember(ctx context.Context, externalID string) error
	ResendInvitation(ctx context.Context, externalID string) error
	AcceptInvitation(ctx context.Context, token string, userID uint) (*models.TeamMember, error)
	GetPermissions(ctx context.Context, userID uint, companyID uint) (map[string]bool, error)
}

type teamService struct {
	cfg     *config.Config
	storage *storage.Storage
	email   EmailSender
	log     *logging.Logger
}

// NewTeamService creates a new team service.
func NewTeamService(cfg *config.Config, st *storage.Storage, email EmailSender, log *logging.Logger) TeamService {
	return &teamService{
		cfg:     cfg,
		storage: st,
		email:   email,
		log:     log,
	}
}

// InviteMemberRequest represents the request to invite a team member.
type InviteMemberRequest struct {
	Name    string `json:"name" binding:"required,min=2,max=255"`
	Email   string `json:"email" binding:"required,email"`
	Role    string `json:"role" binding:"required"`
	Message string `json:"message" binding:"max=500"`
}

// UpdateMemberRequest represents the request to update a team member.
type UpdateMemberRequest struct {
	Name   string `json:"name" binding:"min=2,max=255"`
	Role   string `json:"role"`
	Status string `json:"status"`
}

// GetMembers retrieves all team members for a company with optional filters.
func (s *teamService) GetMembers(ctx context.Context, companyID uint, filters map[string]interface{}) ([]models.TeamMember, int64, error) {
	return s.storage.TeamMember.GetByCompanyID(ctx, companyID, filters)
}

// GetMemberByID retrieves a team member by external ID.
func (s *teamService) GetMemberByID(ctx context.Context, externalID string) (*models.TeamMember, error) {
	return s.storage.TeamMember.GetByID(ctx, externalID)
}

// GetMemberByUserIDAndCompanyID retrieves a team member by user ID and company ID.
func (s *teamService) GetMemberByUserIDAndCompanyID(ctx context.Context, userID uint, companyID uint) (*models.TeamMember, error) {
	return s.storage.TeamMember.GetByUserIDAndCompanyID(ctx, userID, companyID)
}

// InviteMember invites a new team member to a company.
func (s *teamService) InviteMember(ctx context.Context, companyID uint, inviterUserID uint, req *InviteMemberRequest) (*models.TeamMember, error) {
	// Validate role
	role := models.TeamMemberRole(req.Role)
	if !isValidRole(role) {
		return nil, ErrInvalidRole
	}

	// Cannot invite owner
	if role == models.TeamMemberRoleOwner {
		return nil, ErrCannotInviteOwner
	}

	// Check if email already exists in company
	exists, err := s.storage.TeamMember.EmailExists(ctx, companyID, req.Email)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, storage.ErrDuplicateEmail
	}

	// Generate invitation token
	token, err := generateSecureToken(32)
	if err != nil {
		return nil, fmt.Errorf("failed to generate invitation token: %w", err)
	}

	// Set invitation expiry (7 days)
	expiresAt := time.Now().Add(7 * 24 * time.Hour)

	// Get permissions for role
	permissions := getPermissionsForRole(role)
	permissionsJSON, err := json.Marshal(permissions)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal permissions: %w", err)
	}

	// Create team member
	member := &models.TeamMember{
		CompanyID:           companyID,
		Name:                req.Name,
		Email:               req.Email,
		Role:                role,
		Status:              models.TeamMemberStatusPending,
		Permissions:         permissionsJSON,
		InvitedBy:           &inviterUserID,
		InvitationToken:     &token,
		InvitationExpiresAt: &expiresAt,
	}

	if err := s.storage.TeamMember.Create(ctx, member); err != nil {
		return nil, err
	}

	// Send invitation email asynchronously
	go s.sendInvitationEmail(member, req.Message)

	s.log.Infof("Team member invited: email=%s, role=%s, company_id=%d", req.Email, req.Role, companyID)

	return member, nil
}

// UpdateMember updates a team member's details.
func (s *teamService) UpdateMember(ctx context.Context, externalID string, req *UpdateMemberRequest) (*models.TeamMember, error) {
	member, err := s.storage.TeamMember.GetByID(ctx, externalID)
	if err != nil {
		return nil, err
	}

	// Update fields
	if req.Name != "" {
		member.Name = req.Name
	}
	if req.Role != "" {
		role := models.TeamMemberRole(req.Role)
		if !isValidRole(role) {
			return nil, ErrInvalidRole
		}
		// Cannot change to/from owner
		if role == models.TeamMemberRoleOwner || member.Role == models.TeamMemberRoleOwner {
			return nil, errors.New("cannot change owner role via this endpoint")
		}
		member.Role = role
		// Update permissions
		permissions := getPermissionsForRole(role)
		permissionsJSON, _ := json.Marshal(permissions)
		member.Permissions = permissionsJSON
	}
	if req.Status != "" {
		status := models.TeamMemberStatus(req.Status)
		if !isValidStatus(status) {
			return nil, errors.New("invalid status")
		}
		member.Status = status
	}

	if err := s.storage.TeamMember.Update(ctx, member); err != nil {
		return nil, err
	}

	return member, nil
}

// UpdateMemberRole updates a team member's role (restricted endpoint).
func (s *teamService) UpdateMemberRole(ctx context.Context, externalID string, requesterUserID uint, newRole string) (*models.TeamMember, error) {
	member, err := s.storage.TeamMember.GetByID(ctx, externalID)
	if err != nil {
		return nil, err
	}

	role := models.TeamMemberRole(newRole)
	if !isValidRole(role) {
		return nil, ErrInvalidRole
	}

	// Cannot demote owner
	if member.Role == models.TeamMemberRoleOwner {
		return nil, errors.New("cannot change owner role")
	}

	member.Role = role
	permissions := getPermissionsForRole(role)
	permissionsJSON, _ := json.Marshal(permissions)
	member.Permissions = permissionsJSON

	if err := s.storage.TeamMember.Update(ctx, member); err != nil {
		return nil, err
	}

	return member, nil
}

// DeleteMember removes a team member.
func (s *teamService) DeleteMember(ctx context.Context, externalID string) error {
	return s.storage.TeamMember.Delete(ctx, externalID)
}

// ResendInvitation resends the invitation email to a pending member.
func (s *teamService) ResendInvitation(ctx context.Context, externalID string) error {
	member, err := s.storage.TeamMember.GetByID(ctx, externalID)
	if err != nil {
		return err
	}

	if member.Status != models.TeamMemberStatusPending {
		return errors.New("can only resend invitation for pending members")
	}

	// Generate new token
	token, err := generateSecureToken(32)
	if err != nil {
		return err
	}

	expiresAt := time.Now().Add(7 * 24 * time.Hour)
	member.InvitationToken = &token
	member.InvitationExpiresAt = &expiresAt

	if err := s.storage.TeamMember.Update(ctx, member); err != nil {
		return err
	}

	// Resend email
	go s.sendInvitationEmail(member, "")

	return nil
}

// AcceptInvitation accepts a team invitation.
func (s *teamService) AcceptInvitation(ctx context.Context, token string, userID uint) (*models.TeamMember, error) {
	member, err := s.storage.TeamMember.GetByInvitationToken(ctx, token)
	if err != nil {
		return nil, err
	}

	if member.Status != models.TeamMemberStatusPending {
		return nil, errors.New("invitation already accepted or invalid")
	}

	// Update member
	now := time.Now()
	member.UserID = &userID
	member.Status = models.TeamMemberStatusActive
	member.JoinedAt = &now
	member.InvitationToken = nil
	member.InvitationExpiresAt = nil

	if err := s.storage.TeamMember.Update(ctx, member); err != nil {
		return nil, err
	}

	s.log.Infof("Team member invitation accepted: email=%s, user_id=%d", member.Email, userID)

	return member, nil
}

// GetPermissions retrieves permissions for a user in a company.
func (s *teamService) GetPermissions(ctx context.Context, userID uint, companyID uint) (map[string]bool, error) {
	member, err := s.storage.TeamMember.GetByUserIDAndCompanyID(ctx, userID, companyID)
	if err != nil {
		if err == storage.ErrTeamMemberNotFound {
			// User is not a member, return empty permissions
			return map[string]bool{
				"canSignContracts":    false,
				"canCreateContracts":  false,
				"canEditContracts":    false,
				"canDeleteContracts":  false,
				"canInviteMembers":    false,
				"canManageTeam":       false,
			}, nil
		}
		return nil, err
	}

	var permissions map[string]bool
	if err := json.Unmarshal(member.Permissions, &permissions); err != nil {
		return nil, err
	}

	return permissions, nil
}

// sendInvitationEmail sends an invitation email to a team member.
func (s *teamService) sendInvitationEmail(member *models.TeamMember, message string) {
	frontendURL := s.cfg.AppConfig.Api.FrontendURL
	if frontendURL == "" {
		frontendURL = "http://localhost:3000"
	}

	acceptURL := fmt.Sprintf("%s/team/invitations/%s/accept", frontendURL, *member.InvitationToken)

	// Load company name (Company may not be preloaded)
	companyName := "your company"
	if member.CompanyID > 0 {
		company, err := s.storage.Company.GetByDBID(context.Background(), member.CompanyID)
		if err == nil && company != nil {
			companyName = company.Name
		}
	}

	subject := fmt.Sprintf("You've been invited to join %s on Pagga", companyName)

	body := fmt.Sprintf(`
Hello %s,

You have been invited to join %s as a %s on Pagga.

%s

To accept the invitation, click the link below:
%s

This invitation will expire in 7 days.

Best regards,
The Pagga Team
`, member.Name, companyName, member.Role, message, acceptURL)

	if err := s.email.SendInvite(member.Email, subject, body); err != nil {
		s.log.Errorf("Failed to send invitation email to %s: %v", member.Email, err)
	}
}

// Helper functions

// generateSecureToken generates a cryptographically secure random token.
func generateSecureToken(length int) (string, error) {
	bytes := make([]byte, length)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return base64.URLEncoding.EncodeToString(bytes), nil
}

// isValidRole checks if a role is valid.
func isValidRole(role models.TeamMemberRole) bool {
	switch role {
	case models.TeamMemberRoleOwner, models.TeamMemberRoleAdmin, models.TeamMemberRoleLegalCounsel, models.TeamMemberRoleMember:
		return true
	}
	return false
}

// isValidStatus checks if a status is valid.
func isValidStatus(status models.TeamMemberStatus) bool {
	switch status {
	case models.TeamMemberStatusActive, models.TeamMemberStatusPending, models.TeamMemberStatusInactive:
		return true
	}
	return false
}

// getPermissionsForRole returns the default permissions for a role.
func getPermissionsForRole(role models.TeamMemberRole) map[string]bool {
	permissions := map[string]bool{
		"canSignContracts":    false,
		"canCreateContracts":  false,
		"canEditContracts":    false,
		"canDeleteContracts":  false,
		"canInviteMembers":    false,
		"canManageTeam":       false,
	}

	switch role {
	case models.TeamMemberRoleOwner, models.TeamMemberRoleAdmin:
		permissions["canSignContracts"] = true
		permissions["canCreateContracts"] = true
		permissions["canEditContracts"] = true
		permissions["canDeleteContracts"] = true
		permissions["canInviteMembers"] = true
		permissions["canManageTeam"] = true
	case models.TeamMemberRoleLegalCounsel:
		permissions["canSignContracts"] = true
		permissions["canCreateContracts"] = true
		permissions["canEditContracts"] = true
	case models.TeamMemberRoleMember:
		// Default permissions only (all false)
	}

	return permissions
}
