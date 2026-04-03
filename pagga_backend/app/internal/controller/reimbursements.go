package controller

import (
	"net/http"
	"strconv"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
)

// GetReimbursements returns all reimbursements with optional filters.
// @Summary Get reimbursements
// @Description Get list of reimbursements for company or employee
// @Tags Reimbursements
// @Accept json
// @Produce json
// @Param status query string false "Filter by status (PENDING, APPROVED, REJECTED, PAID)"
// @Param category query string false "Filter by category"
// @Param employee_id query int false "Filter by employee ID"
// @Param page query int false "Page number" default(1)
// @Param limit query int false "Items per page" default(50)
// @Success 200 {object} map[string]interface{} "reimbursements, total, page, limit, hasMore"
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /reimbursements [get]
func (c *Controller) GetReimbursements(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	companyIDStr := ctx.GetString("company_id")
	companyID, err := strconv.ParseUint(companyIDStr, 10, 32)
	if err != nil || companyID == 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "no_company_selected"})
		return
	}

	// Parse query parameters
	filters := make(map[string]interface{})
	if status := ctx.Query("status"); status != "" {
		filters["status"] = status
	}
	if category := ctx.Query("category"); category != "" {
		filters["category"] = category
	}
	if employeeIDStr := ctx.Query("employee_id"); employeeIDStr != "" {
		if empID, err := strconv.ParseUint(employeeIDStr, 10, 32); err == nil {
			filters["employee_id"] = uint(empID)
		}
	}

	page := 1
	if pageStr := ctx.Query("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}
	filters["page"] = page

	limit := 50
	if limitStr := ctx.Query("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}
	filters["limit"] = limit

	// Check if user wants only their reimbursements
	myOnly := ctx.Query("my") == "true"
	var reimbursements []models.Reimbursement
	var total int64

	if myOnly {
		reimbursements, total, err = c.services.Reimbursement.GetMyReimbursements(ctx, userID, filters)
	} else {
		// For all company reimbursements, user should be admin
		reimbursements, total, err = c.services.Reimbursement.GetReimbursements(ctx, uint(companyID), filters)
	}

	if err != nil {
		c.log.Errorf("error getting reimbursements: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_get_reimbursements"})
		return
	}

	hasMore := (page * limit) < int(total)

	ctx.JSON(http.StatusOK, gin.H{
		"reimbursements": reimbursements,
		"total":          total,
		"page":           page,
		"limit":          limit,
		"hasMore":        hasMore,
	})
}

// GetReimbursementByID returns a specific reimbursement.
// @Summary Get reimbursement by ID
// @Description Get reimbursement details
// @Tags Reimbursements
// @Accept json
// @Produce json
// @Param id path string true "Reimbursement External ID"
// @Success 200 {object} models.Reimbursement
// @Failure 401 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /reimbursements/{id} [get]
func (c *Controller) GetReimbursementByID(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	reimbursementID := ctx.Param("id")
	if reimbursementID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_reimbursement_id"})
		return
	}

	reimbursement, err := c.services.Reimbursement.GetReimbursementByID(ctx, reimbursementID)
	if err != nil {
		c.log.Errorf("error getting reimbursement: %v", err)
		ctx.JSON(http.StatusNotFound, gin.H{"error": "reimbursement_not_found"})
		return
	}

	// Add receipt file URL if exists
	if reimbursement.ReceiptFileKey != nil {
		url := c.services.FileStorage.GetFileURL(*reimbursement.ReceiptFileKey)
		reimbursement.ReceiptFileURL = &url
	}

	ctx.JSON(http.StatusOK, reimbursement)
}

// CreateReimbursement creates a new reimbursement request.
// @Summary Create reimbursement
// @Description Submit a new expense reimbursement request
// @Tags Reimbursements
// @Accept json
// @Produce json
// @Param request body services.CreateReimbursementRequest true "Reimbursement details"
// @Success 201 {object} models.Reimbursement
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /reimbursements [post]
func (c *Controller) CreateReimbursement(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	var req services.CreateReimbursementRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	reimbursement, err := c.services.Reimbursement.CreateReimbursement(ctx, &req, userID)
	if err != nil {
		c.log.Errorf("error creating reimbursement: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_create_reimbursement"})
		return
	}

	ctx.JSON(http.StatusCreated, reimbursement)
}

// UpdateReimbursement updates a reimbursement request.
// @Summary Update reimbursement
// @Description Update reimbursement details (only if pending)
// @Tags Reimbursements
// @Accept json
// @Produce json
// @Param id path string true "Reimbursement External ID"
// @Param request body services.UpdateReimbursementRequest true "Update details"
// @Success 200 {object} models.Reimbursement
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /reimbursements/{id} [put]
func (c *Controller) UpdateReimbursement(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	reimbursementID := ctx.Param("id")
	if reimbursementID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_reimbursement_id"})
		return
	}

	var req services.UpdateReimbursementRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	reimbursement, err := c.services.Reimbursement.UpdateReimbursement(ctx, reimbursementID, &req, userID)
	if err != nil {
		c.log.Errorf("error updating reimbursement: %v", err)
		if err.Error() == "unauthorized to perform this action" {
			ctx.JSON(http.StatusForbidden, gin.H{"error": "forbidden"})
		} else if err.Error() == "cannot modify approved/rejected request" {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "cannot_modify_processed_request"})
		} else {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_update_reimbursement"})
		}
		return
	}

	ctx.JSON(http.StatusOK, reimbursement)
}

// ApproveReimbursement approves a reimbursement request.
// @Summary Approve reimbursement
// @Description Approve a pending reimbursement (admin/owner only)
// @Tags Reimbursements
// @Accept json
// @Produce json
// @Param id path string true "Reimbursement External ID"
// @Param request body map[string]string false "notes"
// @Success 200 {object} models.Reimbursement
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Security BearerAuth
// @Router /reimbursements/{id}/approve [post]
func (c *Controller) ApproveReimbursement(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	reimbursementID := ctx.Param("id")
	if reimbursementID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_reimbursement_id"})
		return
	}

	var req struct {
		Notes string `json:"notes"`
	}
	ctx.ShouldBindJSON(&req)

	reimbursement, err := c.services.Reimbursement.ApproveReimbursement(ctx, reimbursementID, userID, req.Notes)
	if err != nil {
		c.log.Errorf("error approving reimbursement: %v", err)
		if err.Error() == "reimbursement already processed" {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "already_processed"})
		} else if err.Error() == "cannot approve your own reimbursement" {
			ctx.JSON(http.StatusForbidden, gin.H{"error": "cannot_approve_own_request"})
		} else {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "approval_failed"})
		}
		return
	}

	ctx.JSON(http.StatusOK, reimbursement)
}

// RejectReimbursement rejects a reimbursement request.
// @Summary Reject reimbursement
// @Description Reject a pending reimbursement (admin/owner only)
// @Tags Reimbursements
// @Accept json
// @Produce json
// @Param id path string true "Reimbursement External ID"
// @Param request body map[string]string true "notes (required)"
// @Success 200 {object} models.Reimbursement
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Security BearerAuth
// @Router /reimbursements/{id}/reject [post]
func (c *Controller) RejectReimbursement(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	reimbursementID := ctx.Param("id")
	if reimbursementID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_reimbursement_id"})
		return
	}

	var req struct {
		Notes string `json:"notes" binding:"required"`
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "rejection_reason_required"})
		return
	}

	reimbursement, err := c.services.Reimbursement.RejectReimbursement(ctx, reimbursementID, userID, req.Notes)
	if err != nil {
		c.log.Errorf("error rejecting reimbursement: %v", err)
		if err.Error() == "reimbursement already processed" {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "already_processed"})
		} else {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "rejection_failed"})
		}
		return
	}

	ctx.JSON(http.StatusOK, reimbursement)
}

// UploadReceiptFile uploads a receipt file for a reimbursement.
// @Summary Upload receipt file
// @Description Upload a receipt image or PDF for a reimbursement
// @Tags Reimbursements
// @Accept multipart/form-data
// @Produce json
// @Param id path string true "Reimbursement External ID"
// @Param file formData file true "Receipt file (PDF, JPG, PNG, HEIC)"
// @Success 200 {object} map[string]interface{} "fileKey, fileURL"
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Failure 413 {object} ErrorResponse "File too large"
// @Security BearerAuth
// @Router /reimbursements/{id}/receipt/upload [post]
func (c *Controller) UploadReceiptFile(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	reimbursementID := ctx.Param("id")
	if reimbursementID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_reimbursement_id"})
		return
	}

	reimbursement, err := c.services.Reimbursement.GetReimbursementByID(ctx, reimbursementID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "reimbursement_not_found"})
		return
	}

	// Only the employee who created it can upload receipt
	if reimbursement.EmployeeID != userID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "access_denied"})
		return
	}

	// Get the uploaded file
	file, header, err := ctx.Request.FormFile("file")
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "file_required", "details": err.Error()})
		return
	}
	defer file.Close()

	// Upload file using file storage service
	fileKey, err := c.services.FileStorage.UploadReceiptFile(file, header, reimbursement.ExternalID, userIDStr)
	if err != nil {
		c.log.Errorf("error uploading receipt file: %v", err)
		if err.Error() == "file too large" {
			ctx.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "file_too_large", "max_size": "10MB"})
		} else if err.Error() == "invalid file type" {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_file_type", "allowed": "PDF, JPG, PNG, HEIC"})
		} else {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "upload_failed"})
		}
		return
	}

	// Update reimbursement with receipt file key
	reimbursement.ReceiptFileKey = &fileKey
	if err := c.storage.Reimbursement.Update(ctx, reimbursement); err != nil {
		c.log.Warnf("failed to update reimbursement with receipt file key: %v", err)
	}

	// Get the file URL
	fileURL := c.services.FileStorage.GetFileURL(fileKey)

	c.log.Infof("Receipt uploaded: reimbursement=%s, file=%s, size=%d", reimbursement.ExternalID, fileKey, header.Size)

	ctx.JSON(http.StatusOK, gin.H{
		"fileKey":  fileKey,
		"fileURL":  fileURL,
		"filename": header.Filename,
		"size":     header.Size,
	})
}
