package storage

import (
	"context"
	"errors"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

var (
	ErrTeamMemberNotFound = errors.New("team member not found")
	ErrDuplicateEmail     = errors.New("email already exists in company")
	ErrCannotRemoveOwner  = errors.New("cannot remove the owner")
)

// TeamMemberRepository handles database operations for team members.
type TeamMemberRepository interface {
	Create(ctx context.Context, member *models.TeamMember) error
	GetByID(ctx context.Context, externalID string) (*models.TeamMember, error)
	GetByDBID(ctx context.Context, id uint) (*models.TeamMember, error)
	GetByCompanyID(ctx context.Context, companyID uint, filters map[string]interface{}) ([]models.TeamMember, int64, error)
	GetByUserIDAndCompanyID(ctx context.Context, userID uint, companyID uint) (*models.TeamMember, error)
	GetByEmailAndCompanyID(ctx context.Context, email string, companyID uint) (*models.TeamMember, error)
	GetByInvitationToken(ctx context.Context, token string) (*models.TeamMember, error)
	EmailExists(ctx context.Context, companyID uint, email string) (bool, error)
	Update(ctx context.Context, member *models.TeamMember) error
	Delete(ctx context.Context, externalID string) error
	UpdateLastActive(ctx context.Context, memberID uint) error
}

type teamMemberRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewTeamMemberRepository creates a new team member repository.
func NewTeamMemberRepository(db *gorm.DB, log logging.Logger) TeamMemberRepository {
	return &teamMemberRepository{db: db, log: log}
}

// Create creates a new team member.
func (r *teamMemberRepository) Create(ctx context.Context, member *models.TeamMember) error {
	return r.db.WithContext(ctx).Create(member).Error
}

// GetByID retrieves a team member by external ID with relationships.
func (r *teamMemberRepository) GetByID(ctx context.Context, externalID string) (*models.TeamMember, error) {
	var member models.TeamMember
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("User").
		Preload("InvitedByUser").
		Where("external_id = ?", externalID).
		First(&member).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, ErrTeamMemberNotFound
		}
		return nil, err
	}
	return &member, nil
}

// GetByDBID retrieves a team member by database ID with relationships.
func (r *teamMemberRepository) GetByDBID(ctx context.Context, id uint) (*models.TeamMember, error) {
	var member models.TeamMember
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("User").
		Preload("InvitedByUser").
		Where("id = ?", id).
		First(&member).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, ErrTeamMemberNotFound
		}
		return nil, err
	}
	return &member, nil
}

// GetByCompanyID retrieves all team members for a company with optional filters.
func (r *teamMemberRepository) GetByCompanyID(ctx context.Context, companyID uint, filters map[string]interface{}) ([]models.TeamMember, int64, error) {
	var members []models.TeamMember
	var total int64

	query := r.db.WithContext(ctx).
		Preload("User").
		Preload("InvitedByUser").
		Where("company_id = ?", companyID)

	// Apply filters
	if status, ok := filters["status"].(string); ok && status != "" {
		query = query.Where("status = ?", status)
	}
	if role, ok := filters["role"].(string); ok && role != "" {
		query = query.Where("role = ?", role)
	}

	// Count total
	if err := query.Model(&models.TeamMember{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	// Apply pagination
	if page, ok := filters["page"].(int); ok && page > 0 {
		limit, _ := filters["limit"].(int)
		if limit <= 0 || limit > 100 {
			limit = 50
		}
		offset := (page - 1) * limit
		query = query.Offset(offset).Limit(limit)
	}

	// Get results
	err := query.Order("created_at DESC").Find(&members).Error
	if err != nil {
		return nil, 0, err
	}

	return members, total, nil
}

// GetByUserIDAndCompanyID retrieves a team member by user ID and company ID.
func (r *teamMemberRepository) GetByUserIDAndCompanyID(ctx context.Context, userID uint, companyID uint) (*models.TeamMember, error) {
	var member models.TeamMember
	err := r.db.WithContext(ctx).
		Where("user_id = ? AND company_id = ?", userID, companyID).
		First(&member).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, ErrTeamMemberNotFound
		}
		return nil, err
	}
	return &member, nil
}

// GetByEmailAndCompanyID retrieves a team member by email and company ID.
func (r *teamMemberRepository) GetByEmailAndCompanyID(ctx context.Context, email string, companyID uint) (*models.TeamMember, error) {
	var member models.TeamMember
	err := r.db.WithContext(ctx).
		Where("email = ? AND company_id = ?", email, companyID).
		First(&member).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &member, nil
}

// GetByInvitationToken retrieves a team member by invitation token.
func (r *teamMemberRepository) GetByInvitationToken(ctx context.Context, token string) (*models.TeamMember, error) {
	var member models.TeamMember
	err := r.db.WithContext(ctx).
		Preload("Company").
		Where("invitation_token = ?", token).
		First(&member).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, ErrTeamMemberNotFound
		}
		return nil, err
	}

	// Check if token has expired
	if member.InvitationExpiresAt != nil && member.InvitationExpiresAt.Before(time.Now()) {
		return nil, errors.New("invitation token has expired")
	}

	return &member, nil
}

// EmailExists checks if an email already exists in a company.
func (r *teamMemberRepository) EmailExists(ctx context.Context, companyID uint, email string) (bool, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Model(&models.TeamMember{}).
		Where("company_id = ? AND email = ?", companyID, email).
		Count(&count).Error

	if err != nil {
		return false, err
	}
	return count > 0, nil
}

// Update updates an existing team member.
func (r *teamMemberRepository) Update(ctx context.Context, member *models.TeamMember) error {
	return r.db.WithContext(ctx).Save(member).Error
}

// Delete deletes a team member by external ID.
func (r *teamMemberRepository) Delete(ctx context.Context, externalID string) error {
	// First get the member to check if they're an owner
	var member models.TeamMember
	if err := r.db.WithContext(ctx).Where("external_id = ?", externalID).First(&member).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return ErrTeamMemberNotFound
		}
		return err
	}

	// Prevent deletion of owner
	if member.Role == models.TeamMemberRoleOwner {
		return ErrCannotRemoveOwner
	}

	return r.db.WithContext(ctx).Where("external_id = ?", externalID).Delete(&models.TeamMember{}).Error
}

// UpdateLastActive updates the last active timestamp for a team member.
func (r *teamMemberRepository) UpdateLastActive(ctx context.Context, memberID uint) error {
	now := time.Now()
	return r.db.WithContext(ctx).
		Model(&models.TeamMember{}).
		Where("id = ?", memberID).
		Update("last_active", now).Error
}
