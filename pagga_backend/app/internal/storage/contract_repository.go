package storage

import (
	"context"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// ContractSearchFilters describes filters used in search endpoint.
type ContractSearchFilters struct {
	Query        string
	ContractType string
	Parties      string
	Jurisdiction string
	Status       string
	DateFrom     *time.Time
	DateTo       *time.Time
}

// ContractRepository defines persistence operations for contracts.
type ContractRepository interface {
	GetByUserID(ctx context.Context, userID string) ([]models.Contract, error)
	GetByPartyEmail(ctx context.Context, email string) ([]models.Contract, error)
	GetByID(ctx context.Context, externalID string) (*models.Contract, error)
	GetByDBID(ctx context.Context, id uint) (*models.Contract, error)
	Create(ctx context.Context, contract *models.Contract) error
	Update(ctx context.Context, contract *models.Contract) error
	UpdateStatus(ctx context.Context, externalID string, status models.ContractStatus) error
	Delete(ctx context.Context, externalID string) error
	AddSignatory(ctx context.Context, contractID uint, userID string) error
	GetByStatus(ctx context.Context, userID string, status models.ContractStatus) ([]models.Contract, error)
	GetByStatusCategory(ctx context.Context, userID string, category string) ([]models.Contract, error)
	GetByTemplateID(ctx context.Context, userID, templateID string) ([]models.Contract, error)
	Search(ctx context.Context, filters ContractSearchFilters, userID string) ([]models.Contract, error)
}

type contractRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewContractRepository creates ContractRepository.
func NewContractRepository(db *gorm.DB, log logging.Logger) ContractRepository {
	return &contractRepository{db: db, log: log}
}

func (r *contractRepository) preloadAll(q *gorm.DB) *gorm.DB {
	return q.Preload("Parties")
}

func (r *contractRepository) GetByUserID(ctx context.Context, userID string) ([]models.Contract, error) {
	var contracts []models.Contract
	q := r.preloadAll(r.db.WithContext(ctx)).
		Where("creator_id = ? OR ? = ANY(signatories_ids)", userID, userID).
		Order("created_at DESC")
	if err := q.Find(&contracts).Error; err != nil {
		return nil, err
	}
	return contracts, nil
}

func (r *contractRepository) GetByPartyEmail(ctx context.Context, email string) ([]models.Contract, error) {
	if email == "" {
		return nil, nil
	}
	var contracts []models.Contract
	q := r.preloadAll(r.db.WithContext(ctx)).
		Joins("INNER JOIN contract_parties ON contract_parties.contract_id = contracts.id AND contract_parties.party_id = ?", email).
		Group("contracts.id").
		Order("contracts.created_at DESC")
	if err := q.Find(&contracts).Error; err != nil {
		return nil, err
	}
	return contracts, nil
}

func (r *contractRepository) GetByID(ctx context.Context, externalID string) (*models.Contract, error) {
	var c models.Contract
	q := r.preloadAll(r.db.WithContext(ctx)).
		Where("external_id = ?", externalID)
	if err := q.First(&c).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &c, nil
}

func (r *contractRepository) GetByDBID(ctx context.Context, id uint) (*models.Contract, error) {
	var c models.Contract
	q := r.preloadAll(r.db.WithContext(ctx)).
		Where("id = ?", id)
	if err := q.First(&c).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &c, nil
}

func (r *contractRepository) Create(ctx context.Context, contract *models.Contract) error {
	return r.db.WithContext(ctx).Create(contract).Error
}

func (r *contractRepository) Update(ctx context.Context, contract *models.Contract) error {
	return r.db.WithContext(ctx).Save(contract).Error
}

func (r *contractRepository) UpdateStatus(ctx context.Context, externalID string, status models.ContractStatus) error {
	return r.db.WithContext(ctx).
		Model(&models.Contract{}).
		Where("external_id = ?", externalID).
		Update("status", status).Error
}

func (r *contractRepository) Delete(ctx context.Context, externalID string) error {
	return r.db.WithContext(ctx).
		Where("external_id = ?", externalID).
		Delete(&models.Contract{}).Error
}

func (r *contractRepository) AddSignatory(ctx context.Context, contractID uint, userID string) error {
	// simple append to signatories_ids array
	return r.db.WithContext(ctx).
		Model(&models.Contract{}).
		Where("id = ?", contractID).
		Update("signatories_ids", gorm.Expr("array_append(signatories_ids, ?)", userID)).Error
}

func (r *contractRepository) GetByStatus(ctx context.Context, userID string, status models.ContractStatus) ([]models.Contract, error) {
	var contracts []models.Contract
	q := r.preloadAll(r.db.WithContext(ctx)).
		Where("(creator_id = ? OR ? = ANY(signatories_ids)) AND status = ?", userID, userID, status).
		Order("created_at DESC")
	if err := q.Find(&contracts).Error; err != nil {
		return nil, err
	}
	return contracts, nil
}

func (r *contractRepository) GetByStatusCategory(ctx context.Context, userID string, category string) ([]models.Contract, error) {
	var statuses []models.ContractStatus
	switch category {
	case "drafts":
		statuses = []models.ContractStatus{models.ContractStatusDraft}
	case "onSigning":
		statuses = []models.ContractStatus{models.ContractStatusReadyForSign, models.ContractStatusPartiallySigned}
	case "signed":
		statuses = []models.ContractStatus{models.ContractStatusSigned}
	case "archived":
		statuses = []models.ContractStatus{models.ContractStatusDeclined, models.ContractStatusExpired, models.ContractStatusCancelled}
	default:
		// unknown -> empty
		statuses = []models.ContractStatus{}
	}

	var contracts []models.Contract
	q := r.preloadAll(r.db.WithContext(ctx)).
		Where("(creator_id = ? OR ? = ANY(signatories_ids))", userID, userID)
	if len(statuses) > 0 {
		q = q.Where("status IN ?", statuses)
	}
	if err := q.Order("created_at DESC").Find(&contracts).Error; err != nil {
		return nil, err
	}
	return contracts, nil
}

func (r *contractRepository) GetByTemplateID(ctx context.Context, userID, templateID string) ([]models.Contract, error) {
	var contracts []models.Contract
	q := r.preloadAll(r.db.WithContext(ctx)).
		Where("(creator_id = ? OR ? = ANY(signatories_ids)) AND template_id = ?", userID, userID, templateID).
		Order("created_at DESC")
	if err := q.Find(&contracts).Error; err != nil {
		return nil, err
	}
	return contracts, nil
}

func (r *contractRepository) Search(ctx context.Context, filters ContractSearchFilters, userID string) ([]models.Contract, error) {
	var contracts []models.Contract
	q := r.preloadAll(r.db.WithContext(ctx)).
		Where("(creator_id = ? OR ? = ANY(signatories_ids))", userID, userID)

	if filters.Query != "" {
		q = q.Where("LOWER(contract_key) LIKE LOWER(?)", "%"+filters.Query+"%")
	}

	// Basic filter support;
	// but the method signature and basic behaviour are compatible.
	if filters.Status != "" && filters.Status != "all" {
		q = q.Where("status = ?", filters.Status)
	}
	if filters.DateFrom != nil {
		q = q.Where("created_at >= ?", *filters.DateFrom)
	}
	if filters.DateTo != nil {
		q = q.Where("created_at <= ?", *filters.DateTo)
	}

	if err := q.Order("created_at DESC").Find(&contracts).Error; err != nil {
		return nil, err
	}
	return contracts, nil
}
