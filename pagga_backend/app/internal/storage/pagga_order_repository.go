package storage

import (
	"context"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// PaggaOrderStats holds aggregate counts and totals for Pagga orders.
type PaggaOrderStats struct {
	TotalOrders         int64 `json:"total_orders"`
	PendingOrders       int64 `json:"pending_orders"`
	SubmittedOrders     int64 `json:"submitted_orders"`
	ProcessingOrders    int64 `json:"processing_orders"`
	CompletedOrders     int64 `json:"completed_orders"`
	RejectedOrders      int64 `json:"rejected_orders"`
	TotalWholesaleCents int64 `json:"total_wholesale_cents"`
	TotalStateFeeCents  int64 `json:"total_state_fee_cents"`
	TotalCents          int64 `json:"total_cents"`
}

// PaggaOrderRepository defines data-access methods for Pagga orders.
type PaggaOrderRepository interface {
	Create(ctx context.Context, order *models.PaggaOrder) error
	Update(ctx context.Context, order *models.PaggaOrder) error
	GetByID(ctx context.Context, id string) (*models.PaggaOrder, error)
	GetByStatus(ctx context.Context, status models.PaggaOrderStatus) ([]models.PaggaOrder, error)
	GetByEntityID(ctx context.Context, entityID uint) ([]models.PaggaOrder, error)
	List(ctx context.Context, filters map[string]interface{}, limit, offset int) ([]models.PaggaOrder, int64, error)
	GetStats(ctx context.Context) (*PaggaOrderStats, error)
	Delete(ctx context.Context, id string) error
}

type paggaOrderRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewPaggaOrderRepository creates a new repository backed by the given DB.
func NewPaggaOrderRepository(db *gorm.DB, log logging.Logger) PaggaOrderRepository {
	return &paggaOrderRepository{db: db, log: log}
}

func (r *paggaOrderRepository) Create(ctx context.Context, order *models.PaggaOrder) error {
	return r.db.WithContext(ctx).Create(order).Error
}

func (r *paggaOrderRepository) Update(ctx context.Context, order *models.PaggaOrder) error {
	return r.db.WithContext(ctx).Save(order).Error
}

func (r *paggaOrderRepository) GetByID(ctx context.Context, id string) (*models.PaggaOrder, error) {
	var order models.PaggaOrder
	err := r.db.WithContext(ctx).Where("id = ?", id).First(&order).Error
	if err != nil {
		return nil, err
	}
	return &order, nil
}

func (r *paggaOrderRepository) GetByStatus(ctx context.Context, status models.PaggaOrderStatus) ([]models.PaggaOrder, error) {
	var orders []models.PaggaOrder
	err := r.db.WithContext(ctx).
		Where("status = ?", status).
		Order("created_at DESC").
		Find(&orders).Error
	return orders, err
}

func (r *paggaOrderRepository) GetByEntityID(ctx context.Context, entityID uint) ([]models.PaggaOrder, error) {
	var orders []models.PaggaOrder
	err := r.db.WithContext(ctx).
		Where("entity_id = ?", entityID).
		Order("created_at DESC").
		Find(&orders).Error
	return orders, err
}

func (r *paggaOrderRepository) List(ctx context.Context, filters map[string]interface{}, limit, offset int) ([]models.PaggaOrder, int64, error) {
	query := r.db.WithContext(ctx).Model(&models.PaggaOrder{})

	if status, ok := filters["status"].(string); ok && status != "" {
		query = query.Where("status = ?", status)
	}
	if orderType, ok := filters["order_type"].(string); ok && orderType != "" {
		query = query.Where("order_type = ?", orderType)
	}
	if jurisdiction, ok := filters["jurisdiction"].(string); ok && jurisdiction != "" {
		query = query.Where("jurisdiction = ?", jurisdiction)
	}
	if search, ok := filters["search"].(string); ok && search != "" {
		query = query.Where("company_name ILIKE ?", "%"+search+"%")
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	var orders []models.PaggaOrder
	err := query.
		Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&orders).Error

	return orders, total, err
}

func (r *paggaOrderRepository) GetStats(ctx context.Context) (*PaggaOrderStats, error) {
	stats := &PaggaOrderStats{}

	// Total count
	r.db.WithContext(ctx).Model(&models.PaggaOrder{}).Count(&stats.TotalOrders)

	// Counts by status
	type statusCount struct {
		Status string
		Count  int64
	}
	var counts []statusCount
	r.db.WithContext(ctx).Model(&models.PaggaOrder{}).
		Select("status, count(*) as count").
		Group("status").
		Scan(&counts)

	for _, c := range counts {
		switch models.PaggaOrderStatus(c.Status) {
		case models.PaggaOrderStatusPending:
			stats.PendingOrders = c.Count
		case models.PaggaOrderStatusSubmitted:
			stats.SubmittedOrders = c.Count
		case models.PaggaOrderStatusProcessing:
			stats.ProcessingOrders = c.Count
		case models.PaggaOrderStatusCompleted:
			stats.CompletedOrders = c.Count
		case models.PaggaOrderStatusRejected:
			stats.RejectedOrders = c.Count
		}
	}

	// Revenue totals
	r.db.WithContext(ctx).Model(&models.PaggaOrder{}).
		Select("COALESCE(SUM(wholesale_cents), 0)").
		Scan(&stats.TotalWholesaleCents)
	r.db.WithContext(ctx).Model(&models.PaggaOrder{}).
		Select("COALESCE(SUM(state_fee_cents), 0)").
		Scan(&stats.TotalStateFeeCents)
	r.db.WithContext(ctx).Model(&models.PaggaOrder{}).
		Select("COALESCE(SUM(total_cents), 0)").
		Scan(&stats.TotalCents)

	return stats, nil
}

func (r *paggaOrderRepository) Delete(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Delete(&models.PaggaOrder{}, "id = ?", id).Error
}
