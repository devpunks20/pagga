package storage

import (
	"context"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// InvoiceRepository handles database operations for invoices.
type InvoiceRepository interface {
	Create(ctx context.Context, invoice *models.Invoice) error
	GetByID(ctx context.Context, externalID string) (*models.Invoice, error)
	GetByDBID(ctx context.Context, id uint) (*models.Invoice, error)
	GetByUserID(ctx context.Context, userID string) ([]models.Invoice, error)
	GetByCompanyID(ctx context.Context, companyID uint) ([]models.Invoice, error)
	GetByContractID(ctx context.Context, contractID uint) ([]models.Invoice, error)
	Update(ctx context.Context, invoice *models.Invoice) error
	Delete(ctx context.Context, externalID string) error
	UpdateStatus(ctx context.Context, externalID string, status models.InvoiceStatus) error
}

type invoiceRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewInvoiceRepository creates a new invoice repository.
func NewInvoiceRepository(db *gorm.DB, log logging.Logger) InvoiceRepository {
	return &invoiceRepository{db: db, log: log}
}

// Create creates a new invoice.
func (r *invoiceRepository) Create(ctx context.Context, invoice *models.Invoice) error {
	return r.db.WithContext(ctx).Create(invoice).Error
}

// GetByID retrieves an invoice by its external ID.
func (r *invoiceRepository) GetByID(ctx context.Context, externalID string) (*models.Invoice, error) {
	var invoice models.Invoice
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("Contract").
		Where("external_id = ?", externalID).
		First(&invoice).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &invoice, nil
}

// GetByDBID retrieves an invoice by its database ID.
func (r *invoiceRepository) GetByDBID(ctx context.Context, id uint) (*models.Invoice, error) {
	var invoice models.Invoice
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("Contract").
		Where("id = ?", id).
		First(&invoice).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &invoice, nil
}

// GetByUserID retrieves all invoices owned by a user.
func (r *invoiceRepository) GetByUserID(ctx context.Context, userID string) ([]models.Invoice, error) {
	var invoices []models.Invoice
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("Contract").
		Where("user_id = ?", userID).
		Order("created_at DESC").
		Find(&invoices).Error
	if err != nil {
		return nil, err
	}
	return invoices, nil
}

// GetByCompanyID retrieves all invoices for a company.
func (r *invoiceRepository) GetByCompanyID(ctx context.Context, companyID uint) ([]models.Invoice, error) {
	var invoices []models.Invoice
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("Contract").
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Find(&invoices).Error
	if err != nil {
		return nil, err
	}
	return invoices, nil
}

// GetByContractID retrieves all invoices linked to a contract.
func (r *invoiceRepository) GetByContractID(ctx context.Context, contractID uint) ([]models.Invoice, error) {
	var invoices []models.Invoice
	err := r.db.WithContext(ctx).
		Preload("Company").
		Preload("Contract").
		Where("contract_id = ?", contractID).
		Order("created_at DESC").
		Find(&invoices).Error
	if err != nil {
		return nil, err
	}
	return invoices, nil
}

// Update updates an existing invoice.
func (r *invoiceRepository) Update(ctx context.Context, invoice *models.Invoice) error {
	return r.db.WithContext(ctx).Save(invoice).Error
}

// Delete deletes an invoice by external ID.
func (r *invoiceRepository) Delete(ctx context.Context, externalID string) error {
	return r.db.WithContext(ctx).Where("external_id = ?", externalID).Delete(&models.Invoice{}).Error
}

// UpdateStatus updates the status of an invoice.
func (r *invoiceRepository) UpdateStatus(ctx context.Context, externalID string, status models.InvoiceStatus) error {
	return r.db.WithContext(ctx).
		Model(&models.Invoice{}).
		Where("external_id = ?", externalID).
		Update("status", status).Error
}
