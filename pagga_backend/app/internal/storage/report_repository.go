package storage

import (
	"context"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// ReportRepository handles persistence for reports, templates, and schedules.
type ReportRepository interface {
	// Reports
	Create(ctx context.Context, report *models.Report) error
	Update(ctx context.Context, report *models.Report) error
	GetByID(ctx context.Context, id string) (*models.Report, error)
	GetByCompanyID(ctx context.Context, companyID string, filters map[string]interface{}, limit, offset int) ([]models.Report, int64, error)
	GetByChatMessageID(ctx context.Context, chatMessageID string) (*models.Report, error)
	GetVersionHistory(ctx context.Context, companyID string, reportType string, periodLabel string) ([]models.Report, error)
	GetNextVersion(ctx context.Context, companyID string, reportType string, periodLabel string) (int, error)
	UpdateStatus(ctx context.Context, id string, status string) error
	Delete(ctx context.Context, id string) error

	// Templates
	ListTemplates(ctx context.Context, activeOnly bool) ([]models.ReportTemplate, error)
	GetTemplateBySlug(ctx context.Context, slug string) (*models.ReportTemplate, error)
	GetTemplateByID(ctx context.Context, id string) (*models.ReportTemplate, error)

	// Schedules
	CreateSchedule(ctx context.Context, schedule *models.ReportSchedule) error
	UpdateSchedule(ctx context.Context, schedule *models.ReportSchedule) error
	GetScheduleByID(ctx context.Context, id string) (*models.ReportSchedule, error)
	ListSchedulesByCompany(ctx context.Context, companyID string) ([]models.ReportSchedule, error)
	GetDueSchedules(ctx context.Context) ([]models.ReportSchedule, error)
	DeleteSchedule(ctx context.Context, id string) error
}

type reportRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewReportRepository creates a new report repository.
func NewReportRepository(db *gorm.DB, log logging.Logger) ReportRepository {
	return &reportRepository{db: db, log: log}
}

// ── Reports ──────────────────────────────────────────────────────────

func (r *reportRepository) Create(ctx context.Context, report *models.Report) error {
	return r.db.WithContext(ctx).Create(report).Error
}

func (r *reportRepository) Update(ctx context.Context, report *models.Report) error {
	return r.db.WithContext(ctx).Save(report).Error
}

func (r *reportRepository) GetByID(ctx context.Context, id string) (*models.Report, error) {
	var report models.Report
	err := r.db.WithContext(ctx).Where("id = ?", id).First(&report).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &report, nil
}

func (r *reportRepository) GetByCompanyID(ctx context.Context, companyID string, filters map[string]interface{}, limit, offset int) ([]models.Report, int64, error) {
	query := r.db.WithContext(ctx).Model(&models.Report{}).Where("company_id = ?", companyID)

	if t, ok := filters["type"].(string); ok && t != "" {
		query = query.Where("type = ?", t)
	}
	if s, ok := filters["status"].(string); ok && s != "" {
		query = query.Where("status = ?", s)
	}
	if from, ok := filters["from"].(time.Time); ok {
		query = query.Where("created_at >= ?", from)
	}
	if to, ok := filters["to"].(time.Time); ok {
		query = query.Where("created_at <= ?", to)
	}
	if search, ok := filters["search"].(string); ok && search != "" {
		query = query.Where("title ILIKE ?", "%"+search+"%")
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	// Exclude heavy fields from list queries
	var reports []models.Report
	err := query.
		Select("id, company_id, title, type, status, period_label, version, generated_by, chat_message_id, template_id, schedule_id, created_at, updated_at").
		Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&reports).Error

	return reports, total, err
}

func (r *reportRepository) GetByChatMessageID(ctx context.Context, chatMessageID string) (*models.Report, error) {
	var report models.Report
	err := r.db.WithContext(ctx).Where("chat_message_id = ?", chatMessageID).First(&report).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &report, nil
}

func (r *reportRepository) GetVersionHistory(ctx context.Context, companyID string, reportType string, periodLabel string) ([]models.Report, error) {
	var reports []models.Report
	query := r.db.WithContext(ctx).
		Select("id, company_id, title, type, status, period_label, version, generated_by, created_at").
		Where("company_id = ? AND type = ?", companyID, reportType)

	if periodLabel != "" {
		query = query.Where("period_label = ?", periodLabel)
	}

	err := query.Order("version DESC").Find(&reports).Error
	return reports, err
}

func (r *reportRepository) GetNextVersion(ctx context.Context, companyID string, reportType string, periodLabel string) (int, error) {
	var maxVersion *int
	err := r.db.WithContext(ctx).
		Model(&models.Report{}).
		Select("MAX(version)").
		Where("company_id = ? AND type = ? AND period_label = ?", companyID, reportType, periodLabel).
		Scan(&maxVersion).Error

	if err != nil {
		return 1, err
	}
	if maxVersion == nil {
		return 1, nil
	}
	return *maxVersion + 1, nil
}

func (r *reportRepository) UpdateStatus(ctx context.Context, id string, status string) error {
	return r.db.WithContext(ctx).
		Model(&models.Report{}).
		Where("id = ?", id).
		Update("status", status).Error
}

func (r *reportRepository) Delete(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.Report{}).Error
}

// ── Templates ────────────────────────────────────────────────────────

func (r *reportRepository) ListTemplates(ctx context.Context, activeOnly bool) ([]models.ReportTemplate, error) {
	var templates []models.ReportTemplate
	query := r.db.WithContext(ctx).Model(&models.ReportTemplate{})
	if activeOnly {
		query = query.Where("is_active = ?", true)
	}
	err := query.Order("sort_order ASC").Find(&templates).Error
	return templates, err
}

func (r *reportRepository) GetTemplateBySlug(ctx context.Context, slug string) (*models.ReportTemplate, error) {
	var template models.ReportTemplate
	err := r.db.WithContext(ctx).Where("slug = ?", slug).First(&template).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &template, nil
}

func (r *reportRepository) GetTemplateByID(ctx context.Context, id string) (*models.ReportTemplate, error) {
	var template models.ReportTemplate
	err := r.db.WithContext(ctx).Where("id = ?", id).First(&template).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &template, nil
}

// ── Schedules ────────────────────────────────────────────────────────

func (r *reportRepository) CreateSchedule(ctx context.Context, schedule *models.ReportSchedule) error {
	return r.db.WithContext(ctx).Create(schedule).Error
}

func (r *reportRepository) UpdateSchedule(ctx context.Context, schedule *models.ReportSchedule) error {
	return r.db.WithContext(ctx).Save(schedule).Error
}

func (r *reportRepository) GetScheduleByID(ctx context.Context, id string) (*models.ReportSchedule, error) {
	var schedule models.ReportSchedule
	err := r.db.WithContext(ctx).Preload("Template").Where("id = ?", id).First(&schedule).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &schedule, nil
}

func (r *reportRepository) ListSchedulesByCompany(ctx context.Context, companyID string) ([]models.ReportSchedule, error) {
	var schedules []models.ReportSchedule
	err := r.db.WithContext(ctx).
		Preload("Template").
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Find(&schedules).Error
	return schedules, err
}

func (r *reportRepository) GetDueSchedules(ctx context.Context) ([]models.ReportSchedule, error) {
	var schedules []models.ReportSchedule
	err := r.db.WithContext(ctx).
		Preload("Template").
		Where("enabled = ? AND next_run_at <= ?", true, time.Now()).
		Find(&schedules).Error
	return schedules, err
}

func (r *reportRepository) DeleteSchedule(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.ReportSchedule{}).Error
}
