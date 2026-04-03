package storage

import (
	"context"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// ContractShareTokenRepository manages ContractShareToken entities.
type ContractShareTokenRepository interface {
	Create(ctx context.Context, token *models.ContractShareToken) error
	GetByToken(ctx context.Context, token string) (*models.ContractShareToken, error)
	GetByContractAndEmail(ctx context.Context, contractID uint, email string) (*models.ContractShareToken, error)
	GetActiveByEmail(ctx context.Context, email string) ([]models.ContractShareToken, error)
	UpdateRecipientID(ctx context.Context, id uint, recipientID string) error
	MarkAsViewed(ctx context.Context, token string) error
}

type contractShareTokenRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewContractShareTokenRepository creates repository.
func NewContractShareTokenRepository(db *gorm.DB, log logging.Logger) ContractShareTokenRepository {
	return &contractShareTokenRepository{db: db, log: log}
}

func (r *contractShareTokenRepository) Create(ctx context.Context, token *models.ContractShareToken) error {
	return r.db.WithContext(ctx).Create(token).Error
}

func (r *contractShareTokenRepository) GetByToken(ctx context.Context, token string) (*models.ContractShareToken, error) {
	var rec models.ContractShareToken
	if err := r.db.WithContext(ctx).
		Where("token = ?", token).
		First(&rec).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &rec, nil
}

func (r *contractShareTokenRepository) GetByContractAndEmail(ctx context.Context, contractID uint, email string) (*models.ContractShareToken, error) {
	now := time.Now().UTC()
	var rec models.ContractShareToken
	if err := r.db.WithContext(ctx).
		Where("contract_id = ? AND recipient_email = ? AND expires_at > ?", contractID, email, now).
		First(&rec).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &rec, nil
}

func (r *contractShareTokenRepository) GetActiveByEmail(ctx context.Context, email string) ([]models.ContractShareToken, error) {
	now := time.Now().UTC()
	var tokens []models.ContractShareToken
	if err := r.db.WithContext(ctx).
		Where("recipient_email = ? AND expires_at > ?", email, now).
		Find(&tokens).Error; err != nil {
		return nil, err
	}
	return tokens, nil
}

func (r *contractShareTokenRepository) UpdateRecipientID(ctx context.Context, id uint, recipientID string) error {
	return r.db.WithContext(ctx).
		Model(&models.ContractShareToken{}).
		Where("id = ?", id).
		Update("recipient_id", recipientID).Error
}

func (r *contractShareTokenRepository) MarkAsViewed(ctx context.Context, token string) error {
	now := time.Now().UTC()
	return r.db.WithContext(ctx).
		Model(&models.ContractShareToken{}).
		Where("token = ?", token).
		Update("viewed_at", &now).Error
}
