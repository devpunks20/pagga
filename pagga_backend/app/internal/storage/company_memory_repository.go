package storage

import (
	"context"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// CompanyMemoryRepository handles persistence for institutional memories.
type CompanyMemoryRepository interface {
	Upsert(ctx context.Context, memory *models.CompanyMemory) error
	GetRelevant(ctx context.Context, companyID string, agentID string, limit int) ([]models.CompanyMemory, error)
	TouchUsed(ctx context.Context, ids []string) error
	GetByCompanyID(ctx context.Context, companyID string, limit, offset int) ([]models.CompanyMemory, int64, error)
	GetByID(ctx context.Context, id string) (*models.CompanyMemory, error)
	Delete(ctx context.Context, id string) error
	Update(ctx context.Context, memory *models.CompanyMemory) error
	Prune(ctx context.Context, olderThan time.Duration, minConfidence float64) (int64, error)
	CountByCompany(ctx context.Context, companyID string) (int64, error)
}

type companyMemoryRepository struct {
	db  *gorm.DB
	log logging.Logger
}

func NewCompanyMemoryRepository(db *gorm.DB, log logging.Logger) CompanyMemoryRepository {
	return &companyMemoryRepository{db: db, log: log}
}

func (r *companyMemoryRepository) Upsert(ctx context.Context, memory *models.CompanyMemory) error {
	return r.db.WithContext(ctx).
		Clauses(clause.OnConflict{
			Columns: []clause.Column{
				{Name: "company_id"},
				{Name: "agent_id"},
				{Name: "topic"},
			},
			DoUpdates: clause.AssignmentColumns([]string{
				"content", "confidence", "category", "shared",
				"source", "source_message_id", "original_response", "updated_at",
			}),
		}).
		Create(memory).Error
}

func (r *companyMemoryRepository) GetRelevant(ctx context.Context, companyID string, agentID string, limit int) ([]models.CompanyMemory, error) {
	var memories []models.CompanyMemory

	// Composite relevance score:
	// - confidence (40%): higher confidence = more relevant
	// - use_count (30%): more frequently used = more relevant (capped at 10)
	// - recency (30%): more recently used = more relevant (decays over 90 days)
	// Corrections get a +0.15 boost so they surface more reliably
	err := r.db.WithContext(ctx).
		Where("company_id = ? AND (agent_id = ? OR shared = true)", companyID, agentID).
		Order(`(
			confidence * 0.4
			+ LEAST(use_count::float / 10.0, 1.0) * 0.3
			+ CASE WHEN last_used_at IS NOT NULL
				THEN GREATEST(1.0 - EXTRACT(EPOCH FROM (NOW() - last_used_at)) / (90.0 * 86400.0), 0.0)
				ELSE 0.3 END * 0.3
			+ CASE WHEN category = 'correction' THEN 0.15 ELSE 0.0 END
		) DESC`).
		Limit(limit).
		Find(&memories).Error

	return memories, err
}

func (r *companyMemoryRepository) TouchUsed(ctx context.Context, ids []string) error {
	if len(ids) == 0 {
		return nil
	}
	now := time.Now()
	return r.db.WithContext(ctx).
		Model(&models.CompanyMemory{}).
		Where("id IN ?", ids).
		Updates(map[string]interface{}{
			"last_used_at": now,
			"use_count":    gorm.Expr("use_count + 1"),
		}).Error
}

func (r *companyMemoryRepository) GetByCompanyID(ctx context.Context, companyID string, limit, offset int) ([]models.CompanyMemory, int64, error) {
	var total int64
	query := r.db.WithContext(ctx).Model(&models.CompanyMemory{}).Where("company_id = ?", companyID)
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var memories []models.CompanyMemory
	err := query.
		Order("updated_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&memories).Error

	return memories, total, err
}

func (r *companyMemoryRepository) GetByID(ctx context.Context, id string) (*models.CompanyMemory, error) {
	var memory models.CompanyMemory
	err := r.db.WithContext(ctx).Where("id = ?", id).First(&memory).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &memory, nil
}

func (r *companyMemoryRepository) Delete(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.CompanyMemory{}).Error
}

func (r *companyMemoryRepository) Update(ctx context.Context, memory *models.CompanyMemory) error {
	return r.db.WithContext(ctx).Save(memory).Error
}

func (r *companyMemoryRepository) Prune(ctx context.Context, olderThan time.Duration, minConfidence float64) (int64, error) {
	cutoff := time.Now().Add(-olderThan)
	result := r.db.WithContext(ctx).
		Where("last_used_at < ? AND confidence < ? AND category != 'correction'", cutoff, minConfidence).
		Delete(&models.CompanyMemory{})
	return result.RowsAffected, result.Error
}

func (r *companyMemoryRepository) CountByCompany(ctx context.Context, companyID string) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Model(&models.CompanyMemory{}).
		Where("company_id = ?", companyID).
		Count(&count).Error
	return count, err
}
