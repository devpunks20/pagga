package services

import (
	"context"
	"fmt"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// CreatePaggaOrderRequest is the DTO for manually creating an order.
type CreatePaggaOrderRequest struct {
	OrderType    string  `json:"order_type" binding:"required"`
	CompanyName  string  `json:"company_name" binding:"required"`
	Jurisdiction string  `json:"jurisdiction" binding:"required"`
	EntityType   string  `json:"entity_type"`
	HasSSN       bool    `json:"has_ssn"`
	EntityID     *uint   `json:"entity_id"`
	PartnerID    *string `json:"partner_id"`
	Notes        string  `json:"notes"`
}

// UpdatePaggaOrderStatusRequest is the DTO for updating order status.
type UpdatePaggaOrderStatusRequest struct {
	Status            string `json:"status" binding:"required"`
	PaggaReference    string `json:"pagga_reference"`
	SubmittedBy       string `json:"submitted_by"`
	StateFilingNumber string `json:"state_filing_number"`
	EINNumber         string `json:"ein_number"`
	RejectionReason   string `json:"rejection_reason"`
	Notes             string `json:"notes"`
}

// PaggaService handles business logic for Pagga wholesale orders.
type PaggaService struct {
	db           *gorm.DB
	repo         storage.PaggaOrderRepository
	log          *logging.Logger
	actionQueue  *ActionQueueService
}

// NewPaggaService creates a new PaggaService.
func NewPaggaService(db *gorm.DB, repo storage.PaggaOrderRepository, log *logging.Logger) *PaggaService {
	return &PaggaService{db: db, repo: repo, log: log}
}

// SetActionQueue sets the ActionQueueService for post-formation provisioning.
// Called after both services are initialized to avoid circular dependency.
func (s *PaggaService) SetActionQueue(aq *ActionQueueService) {
	s.actionQueue = aq
}

// CreateOrderFromWorkflow creates a Pagga order when the formation workflow
// reaches the filing step. Typically creates a formation_bundle order.
func (s *PaggaService) CreateOrderFromWorkflow(ctx context.Context, entityID, workflowID, filingID uint) (*models.PaggaOrder, error) {
	var entity models.Entity
	if err := s.db.WithContext(ctx).First(&entity, entityID).Error; err != nil {
		return nil, fmt.Errorf("failed to load entity: %w", err)
	}

	orderType := models.PaggaOrderTypeFormationBundle
	wholesaleCents, stateFeeCents := CalculatePaggaOrderPrice(orderType, entity.Jurisdiction, false)

	order := &models.PaggaOrder{
		EntityID:       &entityID,
		WorkflowID:     &workflowID,
		FilingID:       &filingID,
		OrderType:      orderType,
		Status:         models.PaggaOrderStatusPending,
		CompanyName:    entity.CompanyName,
		EntityType:     entity.EntityType,
		Jurisdiction:   entity.Jurisdiction,
		WholesaleCents: wholesaleCents,
		StateFeeCents:  stateFeeCents,
		TotalCents:     wholesaleCents + stateFeeCents,
	}

	if err := s.repo.Create(ctx, order); err != nil {
		return nil, fmt.Errorf("failed to create pagga order: %w", err)
	}

	s.log.Infof("Created Pagga order %s for entity %s (%s in %s) — $%.2f wholesale + $%.2f state fees",
		order.ID, entity.CompanyName, entity.EntityType, entity.Jurisdiction,
		float64(wholesaleCents)/100, float64(stateFeeCents)/100)

	return order, nil
}

// CreateManualOrder allows an admin to create a standalone Pagga order.
func (s *PaggaService) CreateManualOrder(ctx context.Context, req CreatePaggaOrderRequest) (*models.PaggaOrder, error) {
	orderType := models.PaggaOrderType(req.OrderType)
	wholesaleCents, stateFeeCents := CalculatePaggaOrderPrice(orderType, req.Jurisdiction, req.HasSSN)

	order := &models.PaggaOrder{
		EntityID:       req.EntityID,
		PartnerID:      req.PartnerID,
		OrderType:      orderType,
		Status:         models.PaggaOrderStatusPending,
		CompanyName:    req.CompanyName,
		EntityType:     req.EntityType,
		Jurisdiction:   req.Jurisdiction,
		HasSSN:         req.HasSSN,
		WholesaleCents: wholesaleCents,
		StateFeeCents:  stateFeeCents,
		TotalCents:     wholesaleCents + stateFeeCents,
		Notes:          req.Notes,
	}

	if err := s.repo.Create(ctx, order); err != nil {
		return nil, fmt.Errorf("failed to create pagga order: %w", err)
	}

	return order, nil
}

// UpdateOrderStatus transitions an order's status and propagates results.
func (s *PaggaService) UpdateOrderStatus(ctx context.Context, orderID string, req UpdatePaggaOrderStatusRequest) (*models.PaggaOrder, error) {
	order, err := s.repo.GetByID(ctx, orderID)
	if err != nil {
		return nil, fmt.Errorf("order not found: %w", err)
	}

	newStatus := models.PaggaOrderStatus(req.Status)

	// Apply fields based on transition
	order.Status = newStatus

	if req.PaggaReference != "" {
		order.PaggaReference = req.PaggaReference
	}
	if req.SubmittedBy != "" {
		order.SubmittedBy = req.SubmittedBy
	}
	if req.StateFilingNumber != "" {
		order.StateFilingNumber = req.StateFilingNumber
	}
	if req.EINNumber != "" {
		order.EINNumber = req.EINNumber
	}
	if req.RejectionReason != "" {
		order.RejectionReason = req.RejectionReason
	}
	if req.Notes != "" {
		order.Notes = req.Notes
	}

	now := time.Now()
	switch newStatus {
	case models.PaggaOrderStatusSubmitted:
		order.SubmittedAt = &now
	case models.PaggaOrderStatusCompleted:
		order.CompletedAt = &now
		s.propagateCompletion(ctx, order)
	}

	if err := s.repo.Update(ctx, order); err != nil {
		return nil, fmt.Errorf("failed to update order: %w", err)
	}

	return order, nil
}

// propagateCompletion updates the linked Entity and Workflow when an order completes.
func (s *PaggaService) propagateCompletion(ctx context.Context, order *models.PaggaOrder) {
	if order.EntityID == nil {
		return
	}

	var entity models.Entity
	if err := s.db.WithContext(ctx).First(&entity, *order.EntityID).Error; err != nil {
		s.log.Errorf("Failed to load entity %d for order completion: %v", *order.EntityID, err)
		return
	}

	updated := false
	if order.StateFilingNumber != "" {
		entity.StateFilingNumber = order.StateFilingNumber
		entity.Status = "active"
		now := time.Now()
		entity.FormationDate = &now
		updated = true
	}
	if order.EINNumber != "" {
		entity.EIN = order.EINNumber
		updated = true
	}
	if updated {
		if err := s.db.WithContext(ctx).Save(&entity).Error; err != nil {
			s.log.Errorf("Failed to update entity %d: %v", entity.ID, err)
		}
	}

	// Advance workflow if linked
	if order.WorkflowID != nil {
		var workflow models.Workflow
		if err := s.db.WithContext(ctx).First(&workflow, *order.WorkflowID).Error; err == nil {
			if workflow.CurrentStep == "filing" || workflow.CurrentStep == "ein_application" {
				workflow.CurrentStep = "post_formation_setup"
				workflow.StepsCompleted = append(workflow.StepsCompleted, "filing", "ein_application")
				s.db.WithContext(ctx).Save(&workflow)

				// Trigger post-formation provisioning with default features
				if s.actionQueue != nil && order.EntityID != nil {
					companyID := entity.UserID // Entity.UserID links to the owning user/company
					entityID := fmt.Sprintf("%d", *order.EntityID)
					workflowID := fmt.Sprintf("%d", *order.WorkflowID)
					defaultFeatures := models.DefaultFeatures(entity.EntityType)

					go func() {
						plan, err := s.actionQueue.CreateProvisioningPlan(
							context.Background(),
							companyID, entityID, workflowID,
							"post_formation",
							defaultFeatures,
						)
						if err != nil {
							s.log.Errorf("Failed to create provisioning plan for entity %d: %v", *order.EntityID, err)
						} else {
							s.log.Infof("✅ Provisioning plan %s created for entity %d (%d actions, %d pending approval)",
								plan.ID, *order.EntityID, plan.TotalActions, plan.PendingApproval)
						}
					}()
				}
			}
		}
	}
}

// GetOrder returns a single order by ID.
func (s *PaggaService) GetOrder(ctx context.Context, id string) (*models.PaggaOrder, error) {
	return s.repo.GetByID(ctx, id)
}

// ListOrders returns a filtered, paginated list of orders.
func (s *PaggaService) ListOrders(ctx context.Context, filters map[string]interface{}, limit, offset int) ([]models.PaggaOrder, int64, error) {
	return s.repo.List(ctx, filters, limit, offset)
}

// GetPendingOrders returns all orders with "pending" status — the admin work queue.
func (s *PaggaService) GetPendingOrders(ctx context.Context) ([]models.PaggaOrder, error) {
	return s.repo.GetByStatus(ctx, models.PaggaOrderStatusPending)
}

// GetOrderStats returns aggregate order statistics.
func (s *PaggaService) GetOrderStats(ctx context.Context) (*storage.PaggaOrderStats, error) {
	return s.repo.GetStats(ctx)
}

// GetPricingSheet returns the full Pagga wholesale pricing as a map.
func (s *PaggaService) GetPricingSheet() map[string]interface{} {
	return map[string]interface{}{
		"individual": map[string]interface{}{
			"registered_agent":   fmt.Sprintf("$%.2f/entity/state/year", float64(PaggaPriceRegisteredAgentCents)/100),
			"formation":          fmt.Sprintf("$%.2f + state fees", float64(PaggaPriceFormationCents)/100),
			"annual_report":      fmt.Sprintf("$%.2f + state fees", float64(PaggaPriceAnnualReportCents)/100),
			"amendment":          fmt.Sprintf("$%.2f + state fees", float64(PaggaPriceAmendmentCents)/100),
			"ein_with_ssn":       fmt.Sprintf("$%.2f", float64(PaggaPriceEINWithSSNCents)/100),
			"ein_without_ssn":    fmt.Sprintf("$%.2f", float64(PaggaPriceEINWithoutSSNCents)/100),
			"change_of_ra":       "state fees only",
			"resignation":        fmt.Sprintf("$%.2f + state fees", float64(PaggaPriceResignationCents)/100),
			"good_standing":      fmt.Sprintf("$%.2f + state fees", float64(PaggaPriceGoodStandingCents)/100),
			"mail_forwarding":    fmt.Sprintf("$%.2f/month", float64(PaggaPriceMailForwardingCents)/100),
		},
		"bundles": map[string]interface{}{
			"formation_ein_ra_with_ssn":    fmt.Sprintf("$%.2f + state fees", float64(PaggaBundleFormationWithSSNCents)/100),
			"formation_ein_ra_without_ssn": fmt.Sprintf("$%.2f + state fees", float64(PaggaBundleFormationWithoutSSNCents)/100),
		},
		"state_fees": PaggaStateFees,
	}
}
