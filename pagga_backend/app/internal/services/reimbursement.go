package services

import (
	"context"
	"errors"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"
)

var (
	ErrUnauthorizedAction      = errors.New("unauthorized to perform this action")
	ErrAlreadyProcessed        = errors.New("reimbursement already processed")
	ErrInvalidReimbursementData = errors.New("invalid reimbursement data")
)

// ReimbursementService handles business logic for expense reimbursements.
type ReimbursementService interface {
	// Reimbursement operations
	GetReimbursements(ctx context.Context, companyID uint, filters map[string]interface{}) ([]models.Reimbursement, int64, error)
	GetReimbursementByID(ctx context.Context, externalID string) (*models.Reimbursement, error)
	GetMyReimbursements(ctx context.Context, employeeID uint, filters map[string]interface{}) ([]models.Reimbursement, int64, error)
	CreateReimbursement(ctx context.Context, req *CreateReimbursementRequest, employeeID uint) (*models.Reimbursement, error)
	UpdateReimbursement(ctx context.Context, externalID string, req *UpdateReimbursementRequest, userID uint) (*models.Reimbursement, error)
	DeleteReimbursement(ctx context.Context, externalID string, userID uint) error

	// Approval workflow
	ApproveReimbursement(ctx context.Context, externalID string, approverID uint, notes string) (*models.Reimbursement, error)
	RejectReimbursement(ctx context.Context, externalID string, rejecterID uint, notes string) (*models.Reimbursement, error)
	MarkAsPaid(ctx context.Context, externalID string, adminID uint) (*models.Reimbursement, error)

	// Statistics
	GetStatistics(ctx context.Context, companyID uint, startDate, endDate time.Time) (map[string]interface{}, error)
}

type reimbursementService struct {
	storage      *storage.Storage
	notification NotificationService
	log          *logging.Logger
}

// NewReimbursementService creates a new reimbursement service.
func NewReimbursementService(st *storage.Storage, notification NotificationService, log *logging.Logger) ReimbursementService {
	return &reimbursementService{
		storage:      st,
		notification: notification,
		log:          log,
	}
}

// CreateReimbursementRequest represents the request to create a reimbursement.
type CreateReimbursementRequest struct {
	CompanyID      uint                          `json:"companyId" binding:"required"`
	Amount         float64                       `json:"amount" binding:"required,gt=0"`
	Currency       string                        `json:"currency" binding:"required"`
	Category       models.ReimbursementCategory  `json:"category" binding:"required"`
	Description    string                        `json:"description" binding:"required,min=5"`
	ExpenseDate    time.Time                     `json:"expenseDate"`
	ReceiptFileKey *string                       `json:"receiptFileKey"`
}

// UpdateReimbursementRequest represents the request to update a reimbursement.
type UpdateReimbursementRequest struct {
	Amount         *float64                      `json:"amount" binding:"omitempty,gt=0"`
	Currency       *string                       `json:"currency"`
	Category       *models.ReimbursementCategory `json:"category"`
	Description    *string                       `json:"description" binding:"omitempty,min=5"`
	ExpenseDate    *time.Time                    `json:"expenseDate"`
	ReceiptFileKey *string                       `json:"receiptFileKey"`
}

// GetReimbursements retrieves all reimbursements for a company with filters.
func (s *reimbursementService) GetReimbursements(ctx context.Context, companyID uint, filters map[string]interface{}) ([]models.Reimbursement, int64, error) {
	return s.storage.Reimbursement.GetByCompanyID(ctx, companyID, filters)
}

// GetReimbursementByID retrieves a reimbursement by external ID.
func (s *reimbursementService) GetReimbursementByID(ctx context.Context, externalID string) (*models.Reimbursement, error) {
	return s.storage.Reimbursement.GetByID(ctx, externalID)
}

// GetMyReimbursements retrieves all reimbursements for an employee.
func (s *reimbursementService) GetMyReimbursements(ctx context.Context, employeeID uint, filters map[string]interface{}) ([]models.Reimbursement, int64, error) {
	return s.storage.Reimbursement.GetByEmployeeID(ctx, employeeID, filters)
}

// CreateReimbursement creates a new reimbursement request.
func (s *reimbursementService) CreateReimbursement(ctx context.Context, req *CreateReimbursementRequest, employeeID uint) (*models.Reimbursement, error) {
	// Validate category
	if !isValidCategory(req.Category) {
		return nil, ErrInvalidReimbursementData
	}

	// Default expense date to today if not provided
	expenseDate := req.ExpenseDate
	if expenseDate.IsZero() {
		expenseDate = time.Now()
	}

	// Create reimbursement
	reimbursement := &models.Reimbursement{
		CompanyID:      req.CompanyID,
		EmployeeID:     employeeID,
		Amount:         req.Amount,
		Currency:       req.Currency,
		Category:       req.Category,
		Description:    req.Description,
		ExpenseDate:    expenseDate,
		ReceiptFileKey: req.ReceiptFileKey,
		Status:         models.ReimbursementStatusPending,
	}

	if err := s.storage.Reimbursement.Create(ctx, reimbursement); err != nil {
		return nil, err
	}

	s.log.Infof("Reimbursement created: id=%s, amount=%.2f %s, employee=%d",
		reimbursement.ExternalID, reimbursement.Amount, reimbursement.Currency, employeeID)

	// TODO: Notify company admins about new reimbursement request

	return reimbursement, nil
}

// UpdateReimbursement updates a reimbursement (only if pending).
func (s *reimbursementService) UpdateReimbursement(ctx context.Context, externalID string, req *UpdateReimbursementRequest, userID uint) (*models.Reimbursement, error) {
	reimbursement, err := s.storage.Reimbursement.GetByID(ctx, externalID)
	if err != nil {
		return nil, err
	}

	// Only the employee who created it can update
	if reimbursement.EmployeeID != userID {
		return nil, ErrUnauthorizedAction
	}

	// Cannot update if already processed
	if !reimbursement.IsPending() {
		return nil, storage.ErrCannotModifyApprovedRequest
	}

	// Update fields
	if req.Amount != nil {
		reimbursement.Amount = *req.Amount
	}
	if req.Currency != nil {
		reimbursement.Currency = *req.Currency
	}
	if req.Category != nil {
		if !isValidCategory(*req.Category) {
			return nil, ErrInvalidReimbursementData
		}
		reimbursement.Category = *req.Category
	}
	if req.Description != nil {
		reimbursement.Description = *req.Description
	}
	if req.ExpenseDate != nil {
		reimbursement.ExpenseDate = *req.ExpenseDate
	}
	if req.ReceiptFileKey != nil {
		reimbursement.ReceiptFileKey = req.ReceiptFileKey
	}

	if err := s.storage.Reimbursement.Update(ctx, reimbursement); err != nil {
		return nil, err
	}

	return reimbursement, nil
}

// DeleteReimbursement deletes a reimbursement (only if pending).
func (s *reimbursementService) DeleteReimbursement(ctx context.Context, externalID string, userID uint) error {
	reimbursement, err := s.storage.Reimbursement.GetByID(ctx, externalID)
	if err != nil {
		return err
	}

	// Only the employee who created it can delete, and only if pending
	if reimbursement.EmployeeID != userID {
		return ErrUnauthorizedAction
	}

	if !reimbursement.IsPending() {
		return storage.ErrCannotModifyApprovedRequest
	}

	return s.storage.Reimbursement.Delete(ctx, externalID)
}

// ApproveReimbursement approves a reimbursement request.
func (s *reimbursementService) ApproveReimbursement(ctx context.Context, externalID string, approverID uint, notes string) (*models.Reimbursement, error) {
	reimbursement, err := s.storage.Reimbursement.GetByID(ctx, externalID)
	if err != nil {
		return nil, err
	}

	// Check if can be approved
	if !reimbursement.CanBeApproved() {
		return nil, ErrAlreadyProcessed
	}

	// Check if approver has permissions (admin/owner check should be done in controller)
	if reimbursement.EmployeeID == approverID {
		return nil, errors.New("cannot approve your own reimbursement")
	}

	// Update reimbursement
	now := time.Now()
	reimbursement.Status = models.ReimbursementStatusApproved
	reimbursement.ApprovedBy = &approverID
	reimbursement.ApprovedAt = &now
	reimbursement.ApprovalNotes = notes

	if err := s.storage.Reimbursement.Update(ctx, reimbursement); err != nil {
		return nil, err
	}

	s.log.Infof("Reimbursement approved: id=%s, approver=%d, amount=%.2f",
		reimbursement.ExternalID, approverID, reimbursement.Amount)

	// Notify employee about approval
	go func() {
		employeeIDStr := string(rune(reimbursement.EmployeeID))
		_ = s.notification.NotifyReimbursementApproved(
			context.Background(),
			reimbursement.ExternalID,
			reimbursement.Amount,
			reimbursement.Currency,
			[]string{employeeIDStr},
		)
	}()

	return reimbursement, nil
}

// RejectReimbursement rejects a reimbursement request.
func (s *reimbursementService) RejectReimbursement(ctx context.Context, externalID string, rejecterID uint, notes string) (*models.Reimbursement, error) {
	reimbursement, err := s.storage.Reimbursement.GetByID(ctx, externalID)
	if err != nil {
		return nil, err
	}

	// Check if can be rejected
	if !reimbursement.CanBeRejected() {
		return nil, ErrAlreadyProcessed
	}

	// Update reimbursement
	now := time.Now()
	reimbursement.Status = models.ReimbursementStatusRejected
	reimbursement.RejectedBy = &rejecterID
	reimbursement.RejectedAt = &now
	reimbursement.RejectionNotes = notes

	if err := s.storage.Reimbursement.Update(ctx, reimbursement); err != nil {
		return nil, err
	}

	s.log.Infof("Reimbursement rejected: id=%s, rejecter=%d, reason=%s",
		reimbursement.ExternalID, rejecterID, notes)

	// Notify employee about rejection
	go func() {
		employeeIDStr := string(rune(reimbursement.EmployeeID))
		_ = s.notification.NotifyReimbursementRejected(
			context.Background(),
			reimbursement.ExternalID,
			reimbursement.Amount,
			reimbursement.Currency,
			[]string{employeeIDStr},
			notes,
		)
	}()

	return reimbursement, nil
}

// MarkAsPaid marks a reimbursement as paid.
func (s *reimbursementService) MarkAsPaid(ctx context.Context, externalID string, adminID uint) (*models.Reimbursement, error) {
	reimbursement, err := s.storage.Reimbursement.GetByID(ctx, externalID)
	if err != nil {
		return nil, err
	}

	// Check if can be paid
	if !reimbursement.CanBePaid() {
		return nil, errors.New("only approved reimbursements can be marked as paid")
	}

	// Update reimbursement
	now := time.Now()
	reimbursement.Status = models.ReimbursementStatusPaid
	reimbursement.PaidAt = &now

	if err := s.storage.Reimbursement.Update(ctx, reimbursement); err != nil {
		return nil, err
	}

	s.log.Infof("Reimbursement marked as paid: id=%s, amount=%.2f",
		reimbursement.ExternalID, reimbursement.Amount)

	return reimbursement, nil
}

// GetStatistics retrieves reimbursement statistics.
func (s *reimbursementService) GetStatistics(ctx context.Context, companyID uint, startDate, endDate time.Time) (map[string]interface{}, error) {
	return s.storage.Reimbursement.GetStatistics(ctx, companyID, startDate, endDate)
}

// Helper functions

// isValidCategory checks if a category is valid.
func isValidCategory(category models.ReimbursementCategory) bool {
	switch category {
	case models.ReimbursementCategoryTravel,
		models.ReimbursementCategoryMeals,
		models.ReimbursementCategoryAccommodation,
		models.ReimbursementCategoryOfficeSupplies,
		models.ReimbursementCategoryEquipment,
		models.ReimbursementCategoryClient,
		models.ReimbursementCategoryOther:
		return true
	}
	return false
}
