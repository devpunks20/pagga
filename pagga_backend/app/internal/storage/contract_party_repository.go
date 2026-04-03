package storage

import (
	"context"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// ContractPartyRepository manages ContractParty entities.
type ContractPartyRepository interface {
	Create(ctx context.Context, party *models.ContractParty) error
	Update(ctx context.Context, party *models.ContractParty) error
	DeleteByContractID(ctx context.Context, contractID uint) error
}

type contractPartyRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewContractPartyRepository creates repository for ContractParty.
func NewContractPartyRepository(db *gorm.DB, log logging.Logger) ContractPartyRepository {
	return &contractPartyRepository{db: db, log: log}
}

func (r *contractPartyRepository) Create(ctx context.Context, party *models.ContractParty) error {
	return r.db.WithContext(ctx).Create(party).Error
}

func (r *contractPartyRepository) Update(ctx context.Context, party *models.ContractParty) error {
	return r.db.WithContext(ctx).Save(party).Error
}

func (r *contractPartyRepository) DeleteByContractID(ctx context.Context, contractID uint) error {
	return r.db.WithContext(ctx).
		Where("contract_id = ?", contractID).
		Delete(&models.ContractParty{}).Error
}
