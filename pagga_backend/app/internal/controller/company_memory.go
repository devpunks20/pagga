package controller

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// CompanyMemoryController handles memory-related HTTP endpoints.
type CompanyMemoryController struct {
	service *services.CompanyMemoryService
	log     *logging.Logger
}

// NewCompanyMemoryController creates a new company memory controller.
func NewCompanyMemoryController(svc *services.CompanyMemoryService, log *logging.Logger) *CompanyMemoryController {
	return &CompanyMemoryController{service: svc, log: log}
}

// RegisterMemoryRoutes registers all company memory routes.
func RegisterMemoryRoutes(router *gin.RouterGroup, svc *services.CompanyMemoryService, log *logging.Logger) {
	ctrl := NewCompanyMemoryController(svc, log)

	memories := router.Group("/memories")
	{
		memories.POST("", ctrl.CreateMemory)
		memories.GET("", ctrl.ListMemories)
		memories.GET("/stats", ctrl.GetStats)
		memories.GET("/export", ctrl.ExportMemories)
		memories.GET("/:id", ctrl.GetMemory)
		memories.PATCH("/:id", ctrl.UpdateMemory)
		memories.DELETE("/:id", ctrl.DeleteMemory)
	}
}

// ListMemories returns paginated memories for the authenticated company.
func (mc *CompanyMemoryController) ListMemories(c *gin.Context) {
	companyID := mc.extractCompanyID(c)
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

	memories, total, err := mc.service.ListByCompany(c.Request.Context(), companyID, limit, offset)
	if err != nil {
		mc.log.Errorf("Failed to list memories: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_list_memories"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"memories": memories,
		"total":    total,
		"limit":    limit,
		"offset":   offset,
	})
}

// GetStats returns memory count for the company.
func (mc *CompanyMemoryController) GetStats(c *gin.Context) {
	companyID := mc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	count, err := mc.service.CountByCompany(c.Request.Context(), companyID)
	if err != nil {
		mc.log.Errorf("Failed to count memories: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_count_memories"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"count": count})
}

// GetMemory returns a single memory by ID.
func (mc *CompanyMemoryController) GetMemory(c *gin.Context) {
	id := c.Param("id")
	memory, err := mc.service.GetByID(c.Request.Context(), id)
	if err != nil {
		mc.log.Errorf("Failed to get memory: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_get_memory"})
		return
	}
	if memory == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "memory_not_found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"memory": memory})
}

// UpdateMemory patches a memory's content or confidence.
func (mc *CompanyMemoryController) UpdateMemory(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Content    *string  `json:"content"`
		Confidence *float64 `json:"confidence"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	memory, err := mc.service.GetByID(c.Request.Context(), id)
	if err != nil || memory == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "memory_not_found"})
		return
	}

	if req.Content != nil {
		memory.Content = *req.Content
	}
	if req.Confidence != nil {
		memory.Confidence = *req.Confidence
	}
	memory.Source = "manual"

	if err := mc.service.Update(c.Request.Context(), memory); err != nil {
		mc.log.Errorf("Failed to update memory: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_update_memory"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"memory": memory})
}

// DeleteMemory removes a memory.
func (mc *CompanyMemoryController) DeleteMemory(c *gin.Context) {
	id := c.Param("id")
	if err := mc.service.Delete(c.Request.Context(), id); err != nil {
		mc.log.Errorf("Failed to delete memory: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_delete_memory"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "deleted"})
}

// CreateMemory creates a new manually-seeded memory.
func (mc *CompanyMemoryController) CreateMemory(c *gin.Context) {
	companyID := mc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	var req struct {
		Category string  `json:"category"`
		Topic    string  `json:"topic" binding:"required"`
		Content  string  `json:"content" binding:"required"`
		AgentID  string  `json:"agent_id"`
		Shared   *bool   `json:"shared"`
		Confidence float64 `json:"confidence"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	category := req.Category
	if category == "" {
		category = "fact"
	}
	agentID := req.AgentID
	shared := true
	if req.Shared != nil {
		shared = *req.Shared
	}
	if shared || agentID == "" {
		agentID = "shared"
	}
	confidence := req.Confidence
	if confidence < 0.5 || confidence > 1.0 {
		confidence = 0.90
	}

	memory := &models.CompanyMemory{
		CompanyID:  companyID,
		AgentID:    agentID,
		Category:   category,
		Topic:      req.Topic,
		Content:    req.Content,
		Confidence: confidence,
		Shared:     shared,
		Source:     "manual",
	}
	if err := mc.service.Create(c.Request.Context(), memory); err != nil {
		mc.log.Errorf("Failed to create memory: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_create_memory"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"memory": memory})
}

// ExportMemories returns all memories as a downloadable JSON file.
func (mc *CompanyMemoryController) ExportMemories(c *gin.Context) {
	companyID := mc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	memories, _, err := mc.service.ListByCompany(c.Request.Context(), companyID, 10000, 0)
	if err != nil {
		mc.log.Errorf("Failed to export memories: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_export_memories"})
		return
	}

	data, err := json.MarshalIndent(memories, "", "  ")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_marshal"})
		return
	}

	filename := fmt.Sprintf("memories-export-%s.json", time.Now().Format("2006-01-02"))
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s", filename))
	c.Data(http.StatusOK, "application/json", data)
}

// extractCompanyID gets the company ID from the auth context.
func (mc *CompanyMemoryController) extractCompanyID(c *gin.Context) string {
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
