package storage

import (
	"context"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// TemplateRepository defines persistence operations for templates.
type TemplateRepository interface {
	Create(ctx context.Context, template *models.Template) error
	GetByID(ctx context.Context, externalID string) (*models.Template, error)
	GetAll(ctx context.Context) ([]models.Template, error)
	Update(ctx context.Context, template *models.Template) error
	Delete(ctx context.Context, externalID string) error
}

type templateRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewTemplateRepository creates TemplateRepository.
func NewTemplateRepository(db *gorm.DB, log logging.Logger) TemplateRepository {
	return &templateRepository{db: db, log: log}
}

func (r *templateRepository) Create(ctx context.Context, template *models.Template) error {
	if template.ExternalID == "" {
		template.ExternalID = uuid.New().String()
	}
	return r.db.WithContext(ctx).Create(template).Error
}

func (r *templateRepository) GetByID(ctx context.Context, externalID string) (*models.Template, error) {
	var t models.Template
	if err := r.db.WithContext(ctx).Where("external_id = ?", externalID).First(&t).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &t, nil
}

func (r *templateRepository) GetAll(ctx context.Context) ([]models.Template, error) {
	var templates []models.Template
	if err := r.db.WithContext(ctx).Order("created_at DESC").Find(&templates).Error; err != nil {
		return nil, err
	}
	return templates, nil
}

func (r *templateRepository) Update(ctx context.Context, template *models.Template) error {
	return r.db.WithContext(ctx).Save(template).Error
}

func (r *templateRepository) Delete(ctx context.Context, externalID string) error {
	return r.db.WithContext(ctx).
		Where("external_id = ?", externalID).
		Delete(&models.Template{}).Error
}
