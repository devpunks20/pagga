package controller

import (
	"net/http"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
)

// StartIncorporationRequest contains data to start incorporation
type StartIncorporationRequest struct {
	EntityType       string `json:"entityType" binding:"required"`
	StateOfFormation string `json:"stateOfFormation" binding:"required"`
	CompanyName      string `json:"companyName"`
	FiscalYearEnd    string `json:"fiscalYearEnd"`
	AuthorizedShares string `json:"authorizedShares"`
	ParValue         string `json:"parValue"`
	ManagementType   string `json:"managementType"`
}

// UpdateIncorporationRequest contains fields that can be updated
type UpdateIncorporationRequest struct {
	CurrentStep int `json:"currentStep"`

	// Step 1 fields
	CompanyName      *string `json:"companyName,omitempty"`
	FiscalYearEnd    *string `json:"fiscalYearEnd,omitempty"`
	AuthorizedShares *string `json:"authorizedShares,omitempty"`
	ParValue         *string `json:"parValue,omitempty"`
	ManagementType   *string `json:"managementType,omitempty"`

	// Step 2 fields
	IncorporatorName    *string                    `json:"incorporatorName,omitempty"`
	IncorporatorEmail   *string                    `json:"incorporatorEmail,omitempty"`
	IncorporatorAddress *string                    `json:"incorporatorAddress,omitempty"`
	Directors           *[]DirectorInput  `json:"directors,omitempty"`
	CEOName             *string                    `json:"ceoName,omitempty"`
	SecretaryName       *string                    `json:"secretaryName,omitempty"`
	TreasurerName       *string                    `json:"treasurerName,omitempty"`
}

// DirectorInput for API requests
type DirectorInput struct {
	Name    string `json:"name"`
	Email   string `json:"email"`
	Address string `json:"address"`
}

// SignIncorporationRequest contains signature data
type SignIncorporationRequest struct {
	SignatureName  string `json:"signatureName" binding:"required"`
	SignatureImage string `json:"signatureImage"`
	AgreedToTerms  bool   `json:"agreedToTerms" binding:"required"`
}

// StartIncorporation starts a new incorporation process
// @Summary Start incorporation
// @Tags Incorporations
// @Param id path string true "Partner ID"
// @Param request body StartIncorporationRequest true "Incorporation data"
// @Success 200 {object} gin.H
// @Failure 400 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/{id}/incorporate [post]
func (c *Controller) StartIncorporation(ctx *gin.Context) {
	partnerID := ctx.Param("id")
	if partnerID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "partner_id_required"})
		return
	}

	var req StartIncorporationRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	// Check if incorporation already exists
	existing, err := c.services.Incorporation.GetIncorporationByPartner(ctx, partnerID)
	if err == nil && existing != nil {
		// Return existing incorporation
		ctx.JSON(http.StatusOK, gin.H{
			"id":        existing.ID,
			"partnerId": existing.PartnerID,
			"status":    existing.Status,
			"step":      existing.CurrentStep,
		})
		return
	}

	// Create new incorporation
	data := &services.IncorporationData{
		EntityType:       req.EntityType,
		StateOfFormation: req.StateOfFormation,
		CompanyName:      req.CompanyName,
		FiscalYearEnd:    req.FiscalYearEnd,
		AuthorizedShares: req.AuthorizedShares,
		ParValue:         req.ParValue,
		ManagementType:   req.ManagementType,
	}

	// Set defaults if not provided
	if data.FiscalYearEnd == "" {
		data.FiscalYearEnd = "December 31"
	}
	if data.AuthorizedShares == "" {
		data.AuthorizedShares = "10,000,000"
	}
	if data.ParValue == "" {
		data.ParValue = "$0.00001"
	}

	incorporation, err := c.services.Incorporation.CreateIncorporation(ctx, partnerID, data)
	if err != nil {
		c.log.Errorf("failed to create incorporation: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "incorporation_creation_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"id":        incorporation.ID,
		"partnerId": incorporation.PartnerID,
		"status":    incorporation.Status,
		"step":      incorporation.CurrentStep,
	})
}

// GetIncorporation retrieves incorporation data
// @Summary Get incorporation
// @Tags Incorporations
// @Param id path string true "Partner ID"
// @Success 200 {object} models.Incorporation
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/{id}/incorporate [get]
func (c *Controller) GetIncorporation(ctx *gin.Context) {
	partnerID := ctx.Param("id")
	if partnerID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "partner_id_required"})
		return
	}

	incorporation, err := c.services.Incorporation.GetIncorporationByPartner(ctx, partnerID)
	if err != nil || incorporation == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "incorporation_not_found"})
		return
	}

	ctx.JSON(http.StatusOK, incorporation)
}

// UpdateIncorporation updates incorporation data (auto-save)
// @Summary Update incorporation
// @Tags Incorporations
// @Param id path string true "Partner ID"
// @Param request body UpdateIncorporationRequest true "Update data"
// @Success 200 {object} gin.H
// @Failure 400 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/{id}/incorporate [put]
func (c *Controller) UpdateIncorporation(ctx *gin.Context) {
	partnerID := ctx.Param("id")
	if partnerID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "partner_id_required"})
		return
	}

	var req UpdateIncorporationRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	// Get existing incorporation
	incorporation, err := c.services.Incorporation.GetIncorporationByPartner(ctx, partnerID)
	if err != nil || incorporation == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "incorporation_not_found"})
		return
	}

	// Convert DirectorInput to models.Director if provided
	var updateData services.UpdateIncorporationData
	updateData.CurrentStep = req.CurrentStep
	updateData.CompanyName = req.CompanyName
	updateData.FiscalYearEnd = req.FiscalYearEnd
	updateData.AuthorizedShares = req.AuthorizedShares
	updateData.ParValue = req.ParValue
	updateData.ManagementType = req.ManagementType
	updateData.IncorporatorName = req.IncorporatorName
	updateData.IncorporatorEmail = req.IncorporatorEmail
	updateData.IncorporatorAddress = req.IncorporatorAddress
	updateData.CEOName = req.CEOName
	updateData.SecretaryName = req.SecretaryName
	updateData.TreasurerName = req.TreasurerName

	if req.Directors != nil {
		directors := make([]models.Director, len(*req.Directors))
		for i, d := range *req.Directors {
			directors[i] = models.Director{
				Name:    d.Name,
				Email:   d.Email,
				Address: d.Address,
			}
		}
		updateData.Directors = &directors
	}

	if err := c.services.Incorporation.UpdateIncorporation(ctx, incorporation.ID, &updateData); err != nil {
		c.log.Errorf("failed to update incorporation: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "incorporation_update_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"status": "updated"})
}

// SignIncorporation signs and generates documents
// @Summary Sign incorporation
// @Tags Incorporations
// @Param id path string true "Partner ID"
// @Param request body SignIncorporationRequest true "Signature data"
// @Success 200 {object} gin.H
// @Failure 400 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/{id}/incorporate/sign [post]
func (c *Controller) SignIncorporation(ctx *gin.Context) {
	partnerID := ctx.Param("id")
	if partnerID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "partner_id_required"})
		return
	}

	var req SignIncorporationRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	if !req.AgreedToTerms {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "must_agree_to_terms"})
		return
	}

	// Get incorporation
	incorporation, err := c.services.Incorporation.GetIncorporationByPartner(ctx, partnerID)
	if err != nil || incorporation == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "incorporation_not_found"})
		return
	}

	// Get client IP and user agent
	ipAddress := ctx.ClientIP()
	userAgent := ctx.GetHeader("User-Agent")

	signature := &services.SignatureData{
		SignatureName:  req.SignatureName,
		SignatureImage: req.SignatureImage,
		AgreedToTerms:  req.AgreedToTerms,
	}

	result, err := c.services.Incorporation.SignAndGenerateDocuments(ctx, incorporation.ID, signature, ipAddress, userAgent)
	if err != nil {
		c.log.Errorf("failed to sign and generate documents: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "document_generation_failed", "details": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"status":    result.Status,
		"message":   result.Message,
		"documents": result.Documents,
	})
}

// GetIncorporationDocuments lists all generated documents
// @Summary Get incorporation documents
// @Tags Incorporations
// @Param id path string true "Partner ID"
// @Success 200 {object} gin.H
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/{id}/incorporate/documents [get]
func (c *Controller) GetIncorporationDocuments(ctx *gin.Context) {
	partnerID := ctx.Param("id")
	if partnerID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "partner_id_required"})
		return
	}

	incorporation, err := c.services.Incorporation.GetIncorporationByPartner(ctx, partnerID)
	if err != nil || incorporation == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "incorporation_not_found"})
		return
	}

	documents, err := c.services.Incorporation.GetDocuments(ctx, incorporation.ID)
	if err != nil {
		c.log.Errorf("failed to get documents: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "documents_fetch_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"documents": documents})
}

// DownloadIncorporationDocument downloads a specific document
// @Summary Download document
// @Tags Incorporations
// @Param id path string true "Partner ID"
// @Param docId path string true "Document ID"
// @Success 200
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/{id}/incorporate/documents/{docId}/download [get]
func (c *Controller) DownloadIncorporationDocument(ctx *gin.Context) {
	docID := ctx.Param("docId")
	if docID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "document_id_required"})
		return
	}

	document, err := c.services.Incorporation.GetDocument(ctx, docID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "document_not_found"})
		return
	}

	ctx.FileAttachment(document.StoragePath, document.Filename)
}

// PreviewIncorporationDocument generates HTML preview
// @Summary Preview document
// @Tags Incorporations
// @Param id path string true "Partner ID"
// @Param docType query string true "Document type (certificate, bylaws, board_consent, ss4)"
// @Success 200 {string} html
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/{id}/incorporate/documents/preview [get]
func (c *Controller) PreviewIncorporationDocument(ctx *gin.Context) {
	partnerID := ctx.Param("id")
	docType := ctx.Query("docType")

	if partnerID == "" || docType == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "partner_id_and_doc_type_required"})
		return
	}

	incorporation, err := c.services.Incorporation.GetIncorporationByPartner(ctx, partnerID)
	if err != nil || incorporation == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "incorporation_not_found"})
		return
	}

	html, err := c.services.Incorporation.GenerateDocumentPreview(ctx, incorporation.ID, docType)
	if err != nil {
		c.log.Errorf("failed to generate preview: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "preview_generation_failed"})
		return
	}

	ctx.Data(http.StatusOK, "text/html; charset=utf-8", []byte(html))
}
