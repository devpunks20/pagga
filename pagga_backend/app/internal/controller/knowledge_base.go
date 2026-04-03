package controller

import (
	"net/http"
	"strconv"

	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// KBController handles knowledge base HTTP endpoints.
type KBController struct {
	service *services.KBService
	log     *logging.Logger
}

// NewKBController creates a new knowledge base controller.
func NewKBController(svc *services.KBService, log *logging.Logger) *KBController {
	return &KBController{service: svc, log: log}
}

// RegisterKBRoutes registers all knowledge base routes.
func RegisterKBRoutes(router *gin.RouterGroup, svc *services.KBService, log *logging.Logger) {
	ctrl := NewKBController(svc, log)

	kb := router.Group("/knowledge-base")
	{
		kb.POST("/upload", ctrl.UploadDocument)
		kb.GET("", ctrl.ListDocuments)
		kb.GET("/:id", ctrl.GetDocument)
		kb.DELETE("/:id", ctrl.DeleteDocument)
		kb.GET("/:id/chunks", ctrl.ListChunks)
	}
}

// UploadDocument handles document upload with multipart form data.
func (k *KBController) UploadDocument(c *gin.Context) {
	companyID := k.extractCompanyID(c)
	if companyID == "" {
		return
	}
	userID := k.extractUserID(c)

	file, header, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "file_required", "details": "No file was uploaded"})
		return
	}
	defer file.Close()

	title := c.PostForm("title")
	if title == "" {
		title = header.Filename
	}

	doc, err := k.service.UploadDocument(c.Request.Context(), companyID, userID, title, file, header)
	if err != nil {
		k.log.Errorf("KB upload failed: %v", err)
		status := http.StatusInternalServerError
		errMsg := "upload_failed"
		if err.Error() == "file too large" || err.Error() == "invalid file type" {
			status = http.StatusBadRequest
			errMsg = err.Error()
		}
		c.JSON(status, gin.H{"error": errMsg, "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"document": doc})
}

// ListDocuments returns paginated documents for the authenticated company.
func (k *KBController) ListDocuments(c *gin.Context) {
	companyID := k.extractCompanyID(c)
	if companyID == "" {
		return
	}

	limit := 50
	offset := 0
	if l := c.Query("limit"); l != "" {
		if v, err := strconv.Atoi(l); err == nil && v > 0 && v <= 100 {
			limit = v
		}
	}
	if o := c.Query("offset"); o != "" {
		if v, err := strconv.Atoi(o); err == nil && v >= 0 {
			offset = v
		}
	}

	docs, total, err := k.service.ListDocuments(c.Request.Context(), companyID, limit, offset)
	if err != nil {
		k.log.Errorf("Failed to list KB documents: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_list_documents"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"documents": docs,
		"total":     total,
		"limit":     limit,
		"offset":    offset,
	})
}

// GetDocument returns a single document by ID.
func (k *KBController) GetDocument(c *gin.Context) {
	id := c.Param("id")
	doc, err := k.service.GetDocument(c.Request.Context(), id)
	if err != nil {
		k.log.Errorf("Failed to get KB document: %v", err)
		c.JSON(http.StatusNotFound, gin.H{"error": "document_not_found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"document": doc})
}

// DeleteDocument removes a document and all its chunks.
func (k *KBController) DeleteDocument(c *gin.Context) {
	id := c.Param("id")
	if err := k.service.DeleteDocument(c.Request.Context(), id); err != nil {
		k.log.Errorf("Failed to delete KB document: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_delete_document"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "deleted"})
}

// ListChunks returns chunks for a document.
func (k *KBController) ListChunks(c *gin.Context) {
	docID := c.Param("id")

	limit := 50
	offset := 0
	if l := c.Query("limit"); l != "" {
		if v, err := strconv.Atoi(l); err == nil && v > 0 && v <= 200 {
			limit = v
		}
	}
	if o := c.Query("offset"); o != "" {
		if v, err := strconv.Atoi(o); err == nil && v >= 0 {
			offset = v
		}
	}

	chunks, total, err := k.service.ListChunks(c.Request.Context(), docID, limit, offset)
	if err != nil {
		k.log.Errorf("Failed to list KB chunks: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_list_chunks"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"chunks": chunks,
		"total":  total,
		"limit":  limit,
		"offset": offset,
	})
}

// extractCompanyID gets the company ID from the auth context.
func (k *KBController) extractCompanyID(c *gin.Context) string {
	companyID, exists := c.Get("company_id")
	if !exists {
		userID, _ := c.Get("user_id")
		if userIDStr, ok := userID.(string); ok {
			return userIDStr
		}
		c.JSON(http.StatusUnauthorized, gin.H{"error": "not_authenticated"})
		return ""
	}
	if companyIDStr, ok := companyID.(string); ok {
		return companyIDStr
	}
	c.JSON(http.StatusUnauthorized, gin.H{"error": "not_authenticated"})
	return ""
}

// extractUserID gets the user ID from the auth context.
func (k *KBController) extractUserID(c *gin.Context) string {
	userID, exists := c.Get("user_id")
	if !exists {
		return ""
	}
	if userIDStr, ok := userID.(string); ok {
		return userIDStr
	}
	return ""
}
