package storage

import (
	"context"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// ContractSignatureRepository manages ContractSignature entities.
type ContractSignatureRepository interface {
	GetByContractID(ctx context.Context, contractID uint) (*models.ContractSignature, error)
	Create(ctx context.Context, sig *models.ContractSignature) error
	Update(ctx context.Context, sig *models.ContractSignature) error
}

type contractSignatureRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewContractSignatureRepository creates repository.
func NewContractSignatureRepository(db *gorm.DB, log logging.Logger) ContractSignatureRepository {
	return &contractSignatureRepository{db: db, log: log}
}

func (r *contractSignatureRepository) GetByContractID(ctx context.Context, contractID uint) (*models.ContractSignature, error) {
	var rec models.ContractSignature
	if err := r.db.WithContext(ctx).
		Where("contract_id = ?", contractID).
		First(&rec).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &rec, nil
}

func (r *contractSignatureRepository) Create(ctx context.Context, sig *models.ContractSignature) error {
	return r.db.WithContext(ctx).Create(sig).Error
}

func (r *contractSignatureRepository) Update(ctx context.Context, sig *models.ContractSignature) error {
	return r.db.WithContext(ctx).Save(sig).Error
}
