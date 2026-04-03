package storage

import (
	"context"
	"pagga_backend/app/internal/models"

	"gorm.io/gorm"
)

type PartnerRepository interface {
	Create(ctx context.Context, partner *models.Partner) error
	Update(ctx context.Context, partner *models.Partner) error
	GetByID(ctx context.Context, id string) (*models.Partner, error)
	GetByExternalID(ctx context.Context, externalID string) (*models.Partner, error)
	GetByUserID(ctx context.Context, userID string) ([]models.Partner, error)
	List(ctx context.Context, limit, offset int) ([]models.Partner, error)
	Delete(ctx context.Context, id string) error
}

type partnerRepository struct {
	db *gorm.DB
}

func NewPartnerRepository(db *gorm.DB) PartnerRepository {
	return &partnerRepository{db: db}
}

func (r *partnerRepository) Create(ctx context.Context, partner *models.Partner) error {
	return r.db.WithContext(ctx).Create(partner).Error
}

func (r *partnerRepository) Update(ctx context.Context, partner *models.Partner) error {
	return r.db.WithContext(ctx).Save(partner).Error
}

func (r *partnerRepository) GetByID(ctx context.Context, id string) (*models.Partner, error) {
	var partner models.Partner
	err := r.db.WithContext(ctx).Where("id = ?", id).First(&partner).Error
	if err != nil {
		return nil, err
	}
	return &partner, nil
}

func (r *partnerRepository) GetByExternalID(ctx context.Context, externalID string) (*models.Partner, error) {
	var partner models.Partner
	err := r.db.WithContext(ctx).Where("external_id = ?", externalID).First(&partner).Error
	if err != nil {
		return nil, err
	}
	return &partner, nil
}

func (r *partnerRepository) GetByUserID(ctx context.Context, userID string) ([]models.Partner, error) {
	var partners []models.Partner
	err := r.db.WithContext(ctx).
		Where("user_id = ?", userID).
		Order("created_at DESC").
		Find(&partners).Error
	return partners, err
}

func (r *partnerRepository) List(ctx context.Context, limit, offset int) ([]models.Partner, error) {
	var partners []models.Partner
	err := r.db.WithContext(ctx).
		Limit(limit).
		Offset(offset).
		Order("created_at DESC").
		Find(&partners).Error
	return partners, err
}

func (r *partnerRepository) Delete(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Delete(&models.Partner{}, "id = ?", id).Error
}
