package storage

import (
	"context"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// IncorporationRepository defines persistence operations for incorporations
type IncorporationRepository interface {
	Create(ctx context.Context, incorporation *models.Incorporation) error
	Update(ctx context.Context, incorporation *models.Incorporation) error
	GetByID(ctx context.Context, id string) (*models.Incorporation, error)
	GetByPartnerID(ctx context.Context, partnerID string) (*models.Incorporation, error)
	GetByStatus(ctx context.Context, status models.IncorporationStatus) ([]models.Incorporation, error)
	Delete(ctx context.Context, id string) error

	// Documents
	CreateDocument(ctx context.Context, doc *models.IncorporationDocument) error
	GetDocuments(ctx context.Context, incorporationID string) ([]models.IncorporationDocument, error)
	GetDocument(ctx context.Context, docID string) (*models.IncorporationDocument, error)

	// Audit
	LogAction(ctx context.Context, log *models.IncorporationAuditLog) error
	GetAuditLog(ctx context.Context, incorporationID string) ([]models.IncorporationAuditLog, error)
}

type incorporationRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewIncorporationRepository creates IncorporationRepository
func NewIncorporationRepository(db *gorm.DB, log logging.Logger) IncorporationRepository {
	return &incorporationRepository{db: db, log: log}
}

func (r *incorporationRepository) Create(ctx context.Context, incorporation *models.Incorporation) error {
	return r.db.WithContext(ctx).Create(incorporation).Error
}

func (r *incorporationRepository) Update(ctx context.Context, incorporation *models.Incorporation) error {
	incorporation.UpdatedAt = time.Now()
	return r.db.WithContext(ctx).Save(incorporation).Error
}

func (r *incorporationRepository) GetByID(ctx context.Context, id string) (*models.Incorporation, error) {
	var incorporation models.Incorporation
	if err := r.db.WithContext(ctx).
		Where("id = ?", id).
		First(&incorporation).Error; err != nil {
		return nil, err
	}
	return &incorporation, nil
}

func (r *incorporationRepository) GetByPartnerID(ctx context.Context, partnerID string) (*models.Incorporation, error) {
	var incorporation models.Incorporation
	if err := r.db.WithContext(ctx).
		Where("partner_id = ?", partnerID).
		Order("created_at DESC").
		First(&incorporation).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &incorporation, nil
}

func (r *incorporationRepository) GetByStatus(ctx context.Context, status models.IncorporationStatus) ([]models.Incorporation, error) {
	var incorporations []models.Incorporation
	if err := r.db.WithContext(ctx).
		Where("status = ?", status).
		Order("created_at DESC").
		Find(&incorporations).Error; err != nil {
		return nil, err
	}
	return incorporations, nil
}

func (r *incorporationRepository) Delete(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).
		Where("id = ?", id).
		Delete(&models.Incorporation{}).Error
}

// Documents

func (r *incorporationRepository) CreateDocument(ctx context.Context, doc *models.IncorporationDocument) error {
	return r.db.WithContext(ctx).Create(doc).Error
}

func (r *incorporationRepository) GetDocuments(ctx context.Context, incorporationID string) ([]models.IncorporationDocument, error) {
	var documents []models.IncorporationDocument
	if err := r.db.WithContext(ctx).
		Where("incorporation_id = ?", incorporationID).
		Order("filename ASC").
		Find(&documents).Error; err != nil {
		return nil, err
	}
	return documents, nil
}

func (r *incorporationRepository) GetDocument(ctx context.Context, docID string) (*models.IncorporationDocument, error) {
	var document models.IncorporationDocument
	if err := r.db.WithContext(ctx).
		Where("id = ?", docID).
		First(&document).Error; err != nil {
		return nil, err
	}
	return &document, nil
}

// Audit

func (r *incorporationRepository) LogAction(ctx context.Context, log *models.IncorporationAuditLog) error {
	return r.db.WithContext(ctx).Create(log).Error
}

func (r *incorporationRepository) GetAuditLog(ctx context.Context, incorporationID string) ([]models.IncorporationAuditLog, error) {
	var logs []models.IncorporationAuditLog
	if err := r.db.WithContext(ctx).
		Where("incorporation_id = ?", incorporationID).
		Order("created_at ASC").
		Find(&logs).Error; err != nil {
		return nil, err
	}
	return logs, nil
}
