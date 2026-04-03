package controller

import (
	"net/http"
	"strconv"
	"time"

	"pagga_backend/app/internal/models"

	"github.com/gin-gonic/gin"
)

// CreateInvoiceRequest for POST /invoices
type CreateInvoiceRequest struct {
	CompanyID     *uint                     `json:"companyId"`
	ContractID    *uint                     `json:"contractId"`
	CustomerName  string                    `json:"customerName" binding:"required"`
	CustomerEmail string                    `json:"customerEmail"`
	Amount        float64                   `json:"amount" binding:"required"`
	Currency      string                    `json:"currency" binding:"required"`
	DueDate       string                    `json:"dueDate" binding:"required"` // ISO date
	IssueDate     string                    `json:"issueDate"`                  // ISO date
	Items         []models.InvoiceLineItem  `json:"items"`
	Notes         string                    `json:"notes"`
}

// UpdateInvoiceRequest for PUT /invoices/:id
type UpdateInvoiceRequest struct {
	CompanyID     *uint                     `json:"companyId"`
	ContractID    *uint                     `json:"contractId"`
	CustomerName  *string                   `json:"customerName"`
	CustomerEmail *string                   `json:"customerEmail"`
	Amount        *float64                  `json:"amount"`
	Currency      *string                   `json:"currency"`
	DueDate       *string                   `json:"dueDate"`
	IssueDate     *string                   `json:"issueDate"`
	Status        *string                   `json:"status"`
	Items         []models.InvoiceLineItem  `json:"items"`
	Notes         *string                   `json:"notes"`
}

// UpdateInvoiceStatusRequest for PUT /invoices/:id/status
type UpdateInvoiceStatusRequest struct {
	Status models.InvoiceStatus `json:"status" binding:"required"`
}

// GetInvoices returns all invoices for current user.
// @Summary Get user's invoices
// @Description Get list of invoices owned by the authenticated user
// @Tags Invoices
// @Accept json
// @Produce json
// @Success 200 {array} models.Invoice
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /invoices [get]
func (c *Controller) GetInvoices(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	// Filter by company if provided
	companyIDStr := ctx.Query("companyId")
	if companyIDStr != "" {
		if companyID, err := strconv.ParseUint(companyIDStr, 10, 64); err == nil {
			invoices, err := c.storage.Invoice.GetByCompanyID(ctx, uint(companyID))
			if err != nil {
				c.log.Errorf("error getting invoices by company: %v", err)
				ctx.JSON(http.StatusInternalServerError, gin.H{"error": "invoices_get_failed"})
				return
			}
			ctx.JSON(http.StatusOK, gin.H{"invoices": invoices})
			return
		}
	}

	// Filter by contract if provided
	contractIDStr := ctx.Query("contractId")
	if contractIDStr != "" {
		if contractID, err := strconv.ParseUint(contractIDStr, 10, 64); err == nil {
			invoices, err := c.storage.Invoice.GetByContractID(ctx, uint(contractID))
			if err != nil {
				c.log.Errorf("error getting invoices by contract: %v", err)
				ctx.JSON(http.StatusInternalServerError, gin.H{"error": "invoices_get_failed"})
				return
			}
			ctx.JSON(http.StatusOK, gin.H{"invoices": invoices})
			return
		}
	}

	invoices, err := c.storage.Invoice.GetByUserID(ctx, userID)
	if err != nil {
		c.log.Errorf("error getting invoices: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "invoices_get_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"invoices": invoices})
}

// GetInvoiceByID returns invoice details by ID.
// @Summary Get invoice by ID
// @Description Get invoice details (owner only)
// @Tags Invoices
// @Accept json
// @Produce json
// @Param id path string true "Invoice ID (external or numeric)"
// @Success 200 {object} models.Invoice
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /invoices/{id} [get]
func (c *Controller) GetInvoiceByID(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	invoiceID := ctx.Param("id")
	if invoiceID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_invoice_id"})
		return
	}

	invoice, err := c.resolveInvoice(ctx, invoiceID)
	if err != nil || invoice == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "invoice_not_found"})
		return
	}

	// Check ownership
	if invoice.UserID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "access_denied"})
		return
	}

	ctx.JSON(http.StatusOK, invoice)
}

// CreateInvoice creates a new invoice.
// @Summary Create invoice
// @Description Create a new invoice owned by the authenticated user
// @Tags Invoices
// @Accept json
// @Produce json
// @Param request body CreateInvoiceRequest true "Invoice data"
// @Success 201 {object} models.Invoice
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /invoices [post]
func (c *Controller) CreateInvoice(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req CreateInvoiceRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "details": err.Error()})
		return
	}

	// Parse dates
	dueDate, err := time.Parse(time.RFC3339, req.DueDate)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_due_date", "details": err.Error()})
		return
	}

	issueDate := time.Now()
	if req.IssueDate != "" {
		issueDate, err = time.Parse(time.RFC3339, req.IssueDate)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_issue_date", "details": err.Error()})
			return
		}
	}

	// Convert items to JSONB
	itemsData := make([]interface{}, len(req.Items))
	for i, item := range req.Items {
		itemsData[i] = item
	}

	invoice := &models.Invoice{
		CompanyID:     req.CompanyID,
		ContractID:    req.ContractID,
		CustomerName:  req.CustomerName,
		CustomerEmail: req.CustomerEmail,
		Amount:        req.Amount,
		Currency:      req.Currency,
		DueDate:       dueDate,
		IssueDate:     issueDate,
		Status:        models.InvoiceStatusDraft,
		Items:         models.JSONB{"items": itemsData},
		Notes:         req.Notes,
		UserID:        userID,
	}

	if err := c.storage.Invoice.Create(ctx, invoice); err != nil {
		c.log.Errorf("error creating invoice: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "invoice_creation_failed"})
		return
	}

	ctx.JSON(http.StatusCreated, invoice)
}

// UpdateInvoice updates an existing invoice.
// @Summary Update invoice
// @Description Update invoice details (owner only)
// @Tags Invoices
// @Accept json
// @Produce json
// @Param id path string true "Invoice ID (external or numeric)"
// @Param request body UpdateInvoiceRequest true "Invoice update data"
// @Success 200 {object} models.Invoice
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /invoices/{id} [put]
func (c *Controller) UpdateInvoice(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	invoiceID := ctx.Param("id")
	invoice, err := c.resolveInvoice(ctx, invoiceID)
	if err != nil || invoice == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "invoice_not_found"})
		return
	}

	// Check ownership
	if invoice.UserID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_owner_can_update"})
		return
	}

	var req UpdateInvoiceRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "details": err.Error()})
		return
	}

	// Update fields if provided
	if req.CompanyID != nil {
		invoice.CompanyID = req.CompanyID
	}
	if req.ContractID != nil {
		invoice.ContractID = req.ContractID
	}
	if req.CustomerName != nil {
		invoice.CustomerName = *req.CustomerName
	}
	if req.CustomerEmail != nil {
		invoice.CustomerEmail = *req.CustomerEmail
	}
	if req.Amount != nil {
		invoice.Amount = *req.Amount
	}
	if req.Currency != nil {
		invoice.Currency = *req.Currency
	}
	if req.DueDate != nil {
		dueDate, err := time.Parse(time.RFC3339, *req.DueDate)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_due_date", "details": err.Error()})
			return
		}
		invoice.DueDate = dueDate
	}
	if req.IssueDate != nil {
		issueDate, err := time.Parse(time.RFC3339, *req.IssueDate)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_issue_date", "details": err.Error()})
			return
		}
		invoice.IssueDate = issueDate
	}
	if req.Status != nil {
		invoice.Status = models.InvoiceStatus(*req.Status)
	}
	if req.Items != nil {
		itemsData := make([]interface{}, len(req.Items))
		for i, item := range req.Items {
			itemsData[i] = item
		}
		invoice.Items = models.JSONB{"items": itemsData}
	}
	if req.Notes != nil {
		invoice.Notes = *req.Notes
	}

	if err := c.storage.Invoice.Update(ctx, invoice); err != nil {
		c.log.Errorf("error updating invoice: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "invoice_update_failed"})
		return
	}

	ctx.JSON(http.StatusOK, invoice)
}

// UpdateInvoiceStatus updates only invoice status.
// @Summary Update invoice status
// @Description Update invoice status (owner only)
// @Tags Invoices
// @Accept json
// @Produce json
// @Param id path string true "Invoice ID (external or numeric)"
// @Param request body UpdateInvoiceStatusRequest true "Status update"
// @Success 200 {object} models.Invoice
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /invoices/{id}/status [put]
func (c *Controller) UpdateInvoiceStatus(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	invoiceID := ctx.Param("id")
	invoice, err := c.resolveInvoice(ctx, invoiceID)
	if err != nil || invoice == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "invoice_not_found"})
		return
	}

	// Check ownership
	if invoice.UserID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_owner_can_update_status"})
		return
	}

	var req UpdateInvoiceStatusRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "details": err.Error()})
		return
	}

	if err := c.storage.Invoice.UpdateStatus(ctx, invoice.ExternalID, req.Status); err != nil {
		c.log.Errorf("error updating invoice status: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "status_update_failed"})
		return
	}

	invoice.Status = req.Status
	if req.Status == models.InvoiceStatusPaid {
		now := time.Now()
		invoice.PaidAt = &now
		_ = c.storage.Invoice.Update(ctx, invoice)
	}

	ctx.JSON(http.StatusOK, invoice)
}

// DeleteInvoice deletes an invoice.
// @Summary Delete invoice
// @Description Delete invoice (owner only)
// @Tags Invoices
// @Accept json
// @Produce json
// @Param id path string true "Invoice ID (external or numeric)"
// @Success 200 {object} SuccessResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /invoices/{id} [delete]
func (c *Controller) DeleteInvoice(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	invoiceID := ctx.Param("id")
	invoice, err := c.resolveInvoice(ctx, invoiceID)
	if err != nil || invoice == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "invoice_not_found"})
		return
	}

	// Check ownership
	if invoice.UserID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only_owner_can_delete"})
		return
	}

	if err := c.storage.Invoice.Delete(ctx, invoice.ExternalID); err != nil {
		c.log.Errorf("error deleting invoice: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "invoice_delete_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"status": "deleted"})
}

// resolveInvoice finds invoice either by numeric DB ID or by external ID.
func (c *Controller) resolveInvoice(ctx *gin.Context, id string) (*models.Invoice, error) {
	if id == "" {
		return nil, nil
	}
	// Try numeric ID first
	if num, err := strconv.ParseUint(id, 10, 64); err == nil {
		return c.storage.Invoice.GetByDBID(ctx, uint(num))
	}
	// Fallback to external ID
	return c.storage.Invoice.GetByID(ctx, id)
}
