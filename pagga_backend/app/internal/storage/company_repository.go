package storage

import (
	"context"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// CompanyRepository handles database operations for companies.
type CompanyRepository interface {
	Create(ctx context.Context, company *models.Company) error
	GetByID(ctx context.Context, externalID string) (*models.Company, error)
	GetByDBID(ctx context.Context, id uint) (*models.Company, error)
	GetByUserID(ctx context.Context, userID string) ([]models.Company, error)
	Update(ctx context.Context, company *models.Company) error
	Delete(ctx context.Context, externalID string) error
}

type companyRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewCompanyRepository creates a new company repository.
func NewCompanyRepository(db *gorm.DB, log logging.Logger) CompanyRepository {
	return &companyRepository{db: db, log: log}
}

// Create creates a new company.
func (r *companyRepository) Create(ctx context.Context, company *models.Company) error {
	return r.db.WithContext(ctx).Create(company).Error
}

// GetByID retrieves a company by its external ID.
func (r *companyRepository) GetByID(ctx context.Context, externalID string) (*models.Company, error) {
	var company models.Company
	err := r.db.WithContext(ctx).Where("external_id = ?", externalID).First(&company).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &company, nil
}

// GetByDBID retrieves a company by its database ID.
func (r *companyRepository) GetByDBID(ctx context.Context, id uint) (*models.Company, error) {
	var company models.Company
	err := r.db.WithContext(ctx).Where("id = ?", id).First(&company).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &company, nil
}

// GetByUserID retrieves all companies owned by a user.
func (r *companyRepository) GetByUserID(ctx context.Context, userID string) ([]models.Company, error) {
	var companies []models.Company
	err := r.db.WithContext(ctx).
		Where("user_id = ?", userID).
		Order("created_at DESC").
		Find(&companies).Error
	if err != nil {
		return nil, err
	}
	return companies, nil
}

// Update updates an existing company.
func (r *companyRepository) Update(ctx context.Context, company *models.Company) error {
	return r.db.WithContext(ctx).Save(company).Error
}

// Delete deletes a company by external ID.
func (r *companyRepository) Delete(ctx context.Context, externalID string) error {
	return r.db.WithContext(ctx).Where("external_id = ?", externalID).Delete(&models.Company{}).Error
}
