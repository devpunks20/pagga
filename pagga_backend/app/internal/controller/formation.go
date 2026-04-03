package controller

import (
	"net/http"
	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// FormationController handles formation agent API endpoints
type FormationController struct {
	formationAgent *services.FormationAgent
	workflowEngine *services.WorkflowEngine
}

// NewFormationController creates a new formation controller
func NewFormationController(db *gorm.DB, paggaService *services.PaggaService) *FormationController {
	return &FormationController{
		formationAgent: services.NewFormationAgent(db, paggaService),
		workflowEngine: services.NewWorkflowEngine(db),
	}
}

// StartIncorporation initiates incorporation workflow
// POST /api/v1/formation/incorporate
func (fc *FormationController) StartIncorporation(c *gin.Context) {
	var req services.FormationIntakeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request",
			"details": err.Error(),
		})
		return
	}

	// Get user ID from auth context (either JWT or API key)
	userID := c.GetString("user_id") // From JWT middleware
	if userID == "" {
		// Check if authenticated via API key instead
		userID = c.GetString("api_key_id") // From X402 gateway middleware
	}
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "unauthorized",
		})
		return
	}

	response, err := fc.formationAgent.StartIncorporation(userID, req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to start incorporation",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, response)
}

// GetWorkflowStatus returns current workflow status
// GET /api/v1/formation/workflow/:workflowId
func (fc *FormationController) GetWorkflowStatus(c *gin.Context) {
	workflowID := c.Param("workflowId")
	if workflowID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "workflowId is required",
		})
		return
	}

	response, err := fc.formationAgent.GetWorkflowStatus(workflowID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error":   "Workflow not found",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, response)
}

// GetWorkflowProgress returns detailed progress information
// GET /api/v1/formation/workflow/:workflowId/progress
func (fc *FormationController) GetWorkflowProgress(c *gin.Context) {
	// workflowID := c.Param("workflowId") // TODO: Implement workflow progress tracking

	// Convert external ID to internal ID
	// TODO: Add proper lookup

	progress, err := fc.workflowEngine.GetWorkflowProgress(1) // Placeholder
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error":   "Workflow not found",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, progress)
}

// ApproveDocuments approves generated formation documents
// POST /api/v1/formation/workflow/:workflowId/approve
func (fc *FormationController) ApproveDocuments(c *gin.Context) {
	workflowID := c.Param("workflowId")
	userID := c.GetString("user_id")

	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "Unauthorized",
		})
		return
	}

	response, err := fc.formationAgent.ApproveDocuments(workflowID, userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Failed to approve documents",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, response)
}

// CheckNameAvailability checks if company name is available
// POST /api/v1/formation/check-name
func (fc *FormationController) CheckNameAvailability(c *gin.Context) {
	var req struct {
		CompanyName  string `json:"company_name" binding:"required"`
		Jurisdiction string `json:"jurisdiction" binding:"required,oneof=DE WY"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request",
			"details": err.Error(),
		})
		return
	}

	stateAPI := services.NewStateAPIService()
	available, err := stateAPI.CheckNameAvailability(req.CompanyName, req.Jurisdiction)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to check name availability",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"company_name": req.CompanyName,
		"jurisdiction": req.Jurisdiction,
		"available":    available,
		"alternatives": fc.generateNameAlternatives(req.CompanyName),
	})
}

// generateNameAlternatives generates alternative names if unavailable
func (fc *FormationController) generateNameAlternatives(companyName string) []string {
	// Simple alternatives - in production, use AI to generate better alternatives
	return []string{
		companyName + " Group",
		companyName + " Ventures",
		companyName + " Labs",
	}
}

// RegisterFormationRoutes registers formation routes
func RegisterFormationRoutes(router *gin.RouterGroup, db *gorm.DB, paggaService *services.PaggaService) {
	controller := NewFormationController(db, paggaService)

	formation := router.Group("/formation")
	{
		formation.POST("/incorporate", controller.StartIncorporation)
		formation.POST("/check-name", controller.CheckNameAvailability)
		formation.GET("/workflow/:workflowId", controller.GetWorkflowStatus)
		formation.GET("/workflow/:workflowId/progress", controller.GetWorkflowProgress)
		formation.POST("/workflow/:workflowId/approve", controller.ApproveDocuments)
	}
}
