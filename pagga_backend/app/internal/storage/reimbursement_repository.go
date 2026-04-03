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
	ErrReimbursementNotFound       = errors.New("reimbursement not found")
	ErrInvalidStatusTransition     = errors.New("invalid status transition")
	ErrCannotModifyApprovedRequest = errors.New("cannot modify approved/rejected request")
)

// ReimbursementRepository handles database operations for reimbursements.
type ReimbursementRepository interface {
	Create(ctx context.Context, reimbursement *models.Reimbursement) error
	GetByID(ctx context.Context, externalID string) (*models.Reimbursement, error)
	GetByDBID(ctx context.Context, id uint) (*models.Reimbursement, error)
	GetByCompanyID(ctx context.Context, companyID uint, filters map[string]interface{}) ([]models.Reimbursement, int64, error)
	GetByEmployeeID(ctx context.Context, employeeID uint, filters map[string]interface{}) ([]models.Reimbursement, int64, error)
	GetByStatus(ctx context.Context, companyID uint, status models.ReimbursementStatus) ([]models.Reimbursement, error)
	Update(ctx context.Context, reimbursement *models.Reimbursement) error
	UpdateStatus(ctx context.Context, externalID string, status models.ReimbursementStatus) error
	Delete(ctx context.Context, externalID string) error
	GetStatistics(ctx context.Context, companyID uint, startDate, endDate time.Time) (map[string]interface{}, error)
}

type reimbursementRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewReimbursementRepository creates a new reimbursement repository.
func NewReimbursementRepository(db *gorm.DB, log logging.Logger) ReimbursementRepository {
	return &reimbursementRepository{db: db, log: log}
}

// Create creates a new reimbursement.
func (r *reimbursementRepository) Create(ctx context.Context, reimbursement *models.Reimbursement) error {
	return r.db.WithContext(ctx).Create(reimbursement).Error
}

// GetByID retrieves a reimbursement by external ID with relationships.
func (r *reimbursementRepository) GetByID(ctx context.Context, externalID string) (*models.Reimbursement, error) {
	var reimbursement models.Reimbursement
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("Employee").
		Preload("ApprovedByUser").
		Preload("RejectedByUser").
		Where("external_id = ?", externalID).
		First(&reimbursement).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, ErrReimbursementNotFound
		}
		return nil, err
	}
	return &reimbursement, nil
}

// GetByDBID retrieves a reimbursement by database ID with relationships.
func (r *reimbursementRepository) GetByDBID(ctx context.Context, id uint) (*models.Reimbursement, error) {
	var reimbursement models.Reimbursement
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("Employee").
		Preload("ApprovedByUser").
		Preload("RejectedByUser").
		Where("id = ?", id).
		First(&reimbursement).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, ErrReimbursementNotFound
		}
		return nil, err
	}
	return &reimbursement, nil
}

// GetByCompanyID retrieves all reimbursements for a company with optional filters.
func (r *reimbursementRepository) GetByCompanyID(ctx context.Context, companyID uint, filters map[string]interface{}) ([]models.Reimbursement, int64, error) {
	var reimbursements []models.Reimbursement
	var total int64

	query := r.db.WithContext(ctx).
		Preload("Employee").
		Preload("ApprovedByUser").
		Preload("RejectedByUser").
		Where("company_id = ?", companyID)

	// Apply filters
	if status, ok := filters["status"].(string); ok && status != "" {
		query = query.Where("status = ?", status)
	}
	if category, ok := filters["category"].(string); ok && category != "" {
		query = query.Where("category = ?", category)
	}
	if employeeID, ok := filters["employee_id"].(uint); ok && employeeID > 0 {
		query = query.Where("employee_id = ?", employeeID)
	}
	if startDate, ok := filters["start_date"].(time.Time); ok {
		query = query.Where("expense_date >= ?", startDate)
	}
	if endDate, ok := filters["end_date"].(time.Time); ok {
		query = query.Where("expense_date <= ?", endDate)
	}

	// Count total
	if err := query.Model(&models.Reimbursement{}).Count(&total).Error; err != nil {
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
	err := query.Order("submitted_at DESC").Find(&reimbursements).Error
	if err != nil {
		return nil, 0, err
	}

	return reimbursements, total, nil
}

// GetByEmployeeID retrieves all reimbursements for an employee with optional filters.
func (r *reimbursementRepository) GetByEmployeeID(ctx context.Context, employeeID uint, filters map[string]interface{}) ([]models.Reimbursement, int64, error) {
	var reimbursements []models.Reimbursement
	var total int64

	query := r.db.WithContext(ctx).
		Preload("Company").
		Preload("ApprovedByUser").
		Preload("RejectedByUser").
		Where("employee_id = ?", employeeID)

	// Apply filters
	if status, ok := filters["status"].(string); ok && status != "" {
		query = query.Where("status = ?", status)
	}
	if category, ok := filters["category"].(string); ok && category != "" {
		query = query.Where("category = ?", category)
	}
	if startDate, ok := filters["start_date"].(time.Time); ok {
		query = query.Where("expense_date >= ?", startDate)
	}
	if endDate, ok := filters["end_date"].(time.Time); ok {
		query = query.Where("expense_date <= ?", endDate)
	}

	// Count total
	if err := query.Model(&models.Reimbursement{}).Count(&total).Error; err != nil {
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
	err := query.Order("submitted_at DESC").Find(&reimbursements).Error
	if err != nil {
		return nil, 0, err
	}

	return reimbursements, total, nil
}

// GetByStatus retrieves all reimbursements by status for a company.
func (r *reimbursementRepository) GetByStatus(ctx context.Context, companyID uint, status models.ReimbursementStatus) ([]models.Reimbursement, error) {
	var reimbursements []models.Reimbursement
	err := r.db.WithContext(ctx).
		Preload("Employee").
		Preload("ApprovedByUser").
		Preload("RejectedByUser").
		Where("company_id = ? AND status = ?", companyID, status).
		Order("submitted_at DESC").
		Find(&reimbursements).Error

	if err != nil {
		return nil, err
	}
	return reimbursements, nil
}

// Update updates an existing reimbursement.
func (r *reimbursementRepository) Update(ctx context.Context, reimbursement *models.Reimbursement) error {
	return r.db.WithContext(ctx).Save(reimbursement).Error
}

// UpdateStatus updates only the status of a reimbursement.
func (r *reimbursementRepository) UpdateStatus(ctx context.Context, externalID string, status models.ReimbursementStatus) error {
	return r.db.WithContext(ctx).
		Model(&models.Reimbursement{}).
		Where("external_id = ?", externalID).
		Update("status", status).Error
}

// Delete deletes a reimbursement by external ID.
func (r *reimbursementRepository) Delete(ctx context.Context, externalID string) error {
	return r.db.WithContext(ctx).
		Where("external_id = ?", externalID).
		Delete(&models.Reimbursement{}).Error
}

// GetStatistics retrieves statistics for reimbursements within a date range.
func (r *reimbursementRepository) GetStatistics(ctx context.Context, companyID uint, startDate, endDate time.Time) (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Total amount by status
	var statusSums []struct {
		Status models.ReimbursementStatus
		Total  float64
		Count  int64
	}
	err := r.db.WithContext(ctx).
		Model(&models.Reimbursement{}).
		Select("status, SUM(amount) as total, COUNT(*) as count").
		Where("company_id = ? AND expense_date >= ? AND expense_date <= ?", companyID, startDate, endDate).
		Group("status").
		Scan(&statusSums).Error

	if err != nil {
		return nil, err
	}

	stats["by_status"] = statusSums

	// Total amount by category
	var categorySums []struct {
		Category models.ReimbursementCategory
		Total    float64
		Count    int64
	}
	err = r.db.WithContext(ctx).
		Model(&models.Reimbursement{}).
		Select("category, SUM(amount) as total, COUNT(*) as count").
		Where("company_id = ? AND expense_date >= ? AND expense_date <= ?", companyID, startDate, endDate).
		Group("category").
		Scan(&categorySums).Error

	if err != nil {
		return nil, err
	}

	stats["by_category"] = categorySums

	return stats, nil
}
