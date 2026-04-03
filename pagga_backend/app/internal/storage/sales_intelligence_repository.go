package storage

import (
	"context"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// SalesIntelligenceRepository defines data-access methods for the Sales Intelligence cycle.
type SalesIntelligenceRepository interface {
	// Cycles
	CreateCycle(ctx context.Context, cycle *models.SalesCycle) error
	UpdateCycle(ctx context.Context, cycle *models.SalesCycle) error
	GetCycleByID(ctx context.Context, id string) (*models.SalesCycle, error)
	GetLatestCycle(ctx context.Context) (*models.SalesCycle, error)
	ListCycles(ctx context.Context, limit, offset int) ([]models.SalesCycle, int64, error)

	// Agent Assessments
	CreateAssessment(ctx context.Context, a *models.AgentAssessment) error
	UpdateAssessment(ctx context.Context, a *models.AgentAssessment) error
	GetAssessmentsByCycle(ctx context.Context, cycleID string) ([]models.AgentAssessment, error)

	// Human Questionnaires
	CreateQuestionnaire(ctx context.Context, q *models.HumanQuestionnaire) error
	UpdateQuestionnaire(ctx context.Context, q *models.HumanQuestionnaire) error
	GetQuestionnairesByCycle(ctx context.Context, cycleID string) ([]models.HumanQuestionnaire, error)
	GetQuestionnaireByUser(ctx context.Context, cycleID, userID string) (*models.HumanQuestionnaire, error)

	// Action Items
	CreateActionItem(ctx context.Context, item *models.ActionItem) error
	UpdateActionItem(ctx context.Context, item *models.ActionItem) error
	GetActionItemsByCycle(ctx context.Context, cycleID string) ([]models.ActionItem, error)
	GetTopActionItems(ctx context.Context, cycleID string, limit int) ([]models.ActionItem, error)

	// Improvement Proposals
	CreateProposal(ctx context.Context, p *models.ImprovementProposal) error
	UpdateProposal(ctx context.Context, p *models.ImprovementProposal) error
	GetProposalsByCycle(ctx context.Context, cycleID string) ([]models.ImprovementProposal, error)

	// Sales Signals
	CreateSignal(ctx context.Context, s *models.SalesSignal) error
	UpdateSignal(ctx context.Context, s *models.SalesSignal) error
	GetActiveSignals(ctx context.Context) ([]models.SalesSignal, error)
	GetSignalsByCompany(ctx context.Context, companyID string) ([]models.SalesSignal, error)
}

type salesIntelligenceRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewSalesIntelligenceRepository creates a new repository backed by the given DB.
func NewSalesIntelligenceRepository(db *gorm.DB, log logging.Logger) SalesIntelligenceRepository {
	return &salesIntelligenceRepository{db: db, log: log}
}

// ── Cycles ───────────────────────────────────────────────────────────

func (r *salesIntelligenceRepository) CreateCycle(ctx context.Context, cycle *models.SalesCycle) error {
	return r.db.WithContext(ctx).Create(cycle).Error
}

func (r *salesIntelligenceRepository) UpdateCycle(ctx context.Context, cycle *models.SalesCycle) error {
	return r.db.WithContext(ctx).Save(cycle).Error
}

func (r *salesIntelligenceRepository) GetCycleByID(ctx context.Context, id string) (*models.SalesCycle, error) {
	var cycle models.SalesCycle
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&cycle).Error; err != nil {
		return nil, err
	}
	return &cycle, nil
}

func (r *salesIntelligenceRepository) GetLatestCycle(ctx context.Context) (*models.SalesCycle, error) {
	var cycle models.SalesCycle
	if err := r.db.WithContext(ctx).Order("cycle_number DESC").First(&cycle).Error; err != nil {
		return nil, err
	}
	return &cycle, nil
}

func (r *salesIntelligenceRepository) ListCycles(ctx context.Context, limit, offset int) ([]models.SalesCycle, int64, error) {
	var total int64
	if err := r.db.WithContext(ctx).Model(&models.SalesCycle{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var cycles []models.SalesCycle
	err := r.db.WithContext(ctx).
		Order("cycle_number DESC").
		Limit(limit).
		Offset(offset).
		Find(&cycles).Error
	return cycles, total, err
}

// ── Agent Assessments ────────────────────────────────────────────────

func (r *salesIntelligenceRepository) CreateAssessment(ctx context.Context, a *models.AgentAssessment) error {
	return r.db.WithContext(ctx).Create(a).Error
}

func (r *salesIntelligenceRepository) UpdateAssessment(ctx context.Context, a *models.AgentAssessment) error {
	return r.db.WithContext(ctx).Save(a).Error
}

func (r *salesIntelligenceRepository) GetAssessmentsByCycle(ctx context.Context, cycleID string) ([]models.AgentAssessment, error) {
	var assessments []models.AgentAssessment
	err := r.db.WithContext(ctx).
		Where("cycle_id = ?", cycleID).
		Order("agent_id").
		Find(&assessments).Error
	return assessments, err
}

// ── Human Questionnaires ─────────────────────────────────────────────

func (r *salesIntelligenceRepository) CreateQuestionnaire(ctx context.Context, q *models.HumanQuestionnaire) error {
	return r.db.WithContext(ctx).Create(q).Error
}

func (r *salesIntelligenceRepository) UpdateQuestionnaire(ctx context.Context, q *models.HumanQuestionnaire) error {
	return r.db.WithContext(ctx).Save(q).Error
}

func (r *salesIntelligenceRepository) GetQuestionnairesByCycle(ctx context.Context, cycleID string) ([]models.HumanQuestionnaire, error) {
	var questionnaires []models.HumanQuestionnaire
	err := r.db.WithContext(ctx).
		Where("cycle_id = ?", cycleID).
		Order("created_at").
		Find(&questionnaires).Error
	return questionnaires, err
}

func (r *salesIntelligenceRepository) GetQuestionnaireByUser(ctx context.Context, cycleID, userID string) (*models.HumanQuestionnaire, error) {
	var q models.HumanQuestionnaire
	if err := r.db.WithContext(ctx).
		Where("cycle_id = ? AND user_id = ?", cycleID, userID).
		First(&q).Error; err != nil {
		return nil, err
	}
	return &q, nil
}

// ── Action Items ─────────────────────────────────────────────────────

func (r *salesIntelligenceRepository) CreateActionItem(ctx context.Context, item *models.ActionItem) error {
	return r.db.WithContext(ctx).Create(item).Error
}

func (r *salesIntelligenceRepository) UpdateActionItem(ctx context.Context, item *models.ActionItem) error {
	return r.db.WithContext(ctx).Save(item).Error
}

func (r *salesIntelligenceRepository) GetActionItemsByCycle(ctx context.Context, cycleID string) ([]models.ActionItem, error) {
	var items []models.ActionItem
	err := r.db.WithContext(ctx).
		Where("cycle_id = ?", cycleID).
		Order("total_score DESC").
		Find(&items).Error
	return items, err
}

func (r *salesIntelligenceRepository) GetTopActionItems(ctx context.Context, cycleID string, limit int) ([]models.ActionItem, error) {
	var items []models.ActionItem
	err := r.db.WithContext(ctx).
		Where("cycle_id = ?", cycleID).
		Order("total_score DESC").
		Limit(limit).
		Find(&items).Error
	return items, err
}

// ── Improvement Proposals ────────────────────────────────────────────

func (r *salesIntelligenceRepository) CreateProposal(ctx context.Context, p *models.ImprovementProposal) error {
	return r.db.WithContext(ctx).Create(p).Error
}

func (r *salesIntelligenceRepository) UpdateProposal(ctx context.Context, p *models.ImprovementProposal) error {
	return r.db.WithContext(ctx).Save(p).Error
}

func (r *salesIntelligenceRepository) GetProposalsByCycle(ctx context.Context, cycleID string) ([]models.ImprovementProposal, error) {
	var proposals []models.ImprovementProposal
	err := r.db.WithContext(ctx).
		Where("cycle_id = ?", cycleID).
		Order("created_at").
		Find(&proposals).Error
	return proposals, err
}

// ── Sales Signals ────────────────────────────────────────────────────

func (r *salesIntelligenceRepository) CreateSignal(ctx context.Context, s *models.SalesSignal) error {
	return r.db.WithContext(ctx).Create(s).Error
}

func (r *salesIntelligenceRepository) UpdateSignal(ctx context.Context, s *models.SalesSignal) error {
	return r.db.WithContext(ctx).Save(s).Error
}

func (r *salesIntelligenceRepository) GetActiveSignals(ctx context.Context) ([]models.SalesSignal, error) {
	var signals []models.SalesSignal
	err := r.db.WithContext(ctx).
		Where("status IN ?", []string{"detected", "acknowledged"}).
		Order("detected_at DESC").
		Find(&signals).Error
	return signals, err
}

func (r *salesIntelligenceRepository) GetSignalsByCompany(ctx context.Context, companyID string) ([]models.SalesSignal, error) {
	var signals []models.SalesSignal
	err := r.db.WithContext(ctx).
		Where("company_id = ?", companyID).
		Order("detected_at DESC").
		Find(&signals).Error
	return signals, err
}
