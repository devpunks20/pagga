package controller

import (
	"net/http"
	"pagga_backend/app/internal/services"
	"path/filepath"

	"github.com/gin-gonic/gin"
)

// AnalyticsController handles analytics agent API endpoints
type AnalyticsController struct {
	agent *services.AnalyticsAgent
}

// NewAnalyticsController creates a new analytics controller
func NewAnalyticsController(dataFilePath string) (*AnalyticsController, error) {
	// Load Sp3nd data from JSON file
	dataStore, err := services.LoadDataFromJSON(dataFilePath)
	if err != nil {
		return nil, err
	}

	// Create agent with loaded data
	agent := services.NewAnalyticsAgent(dataStore)

	return &AnalyticsController{
		agent: agent,
	}, nil
}

// AskRequest represents a natural language query from the frontend
type AskRequest struct {
	Question string `json:"question" binding:"required"`
	UserID   string `json:"userId,omitempty"`
	Context  string `json:"context,omitempty"`
}

// Ask handles natural language analytics queries
// POST /api/v1/analytics/ask
func (ac *AnalyticsController) Ask(c *gin.Context) {
	var req AskRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "Invalid request",
			"details": err.Error(),
		})
		return
	}

	query := services.AnalyticsQuery{
		Question: req.Question,
		UserID:   req.UserID,
		Context:  req.Context,
	}

	response, err := ac.agent.Query(query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to process query",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, response)
}

// GetDashboard returns pre-formatted dashboard data
// GET /api/v1/analytics/dashboard/:userId
func (ac *AnalyticsController) GetDashboard(c *gin.Context) {
	userID := c.Param("userId")
	if userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "userId is required",
		})
		return
	}

	response, err := ac.agent.GetDashboardData(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to get dashboard data",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, response)
}

// GenerateInsights generates AI insights for a user
// POST /api/v1/analytics/insights/:userId
func (ac *AnalyticsController) GenerateInsights(c *gin.Context) {
	userID := c.Param("userId")
	if userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "userId is required",
		})
		return
	}

	insights, err := ac.agent.GenerateInsights(userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to generate insights",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"userId":   userID,
		"insights": insights,
	})
}

// RegisterRoutes registers analytics routes
func RegisterAnalyticsRoutes(router *gin.RouterGroup, dataFilePath string) error {
	// If no path provided, use default
	if dataFilePath == "" {
		dataFilePath = filepath.Join("data", "sp3nd_data.json")
	}

	controller, err := NewAnalyticsController(dataFilePath)
	if err != nil {
		return err
	}

	analytics := router.Group("/analytics")
	{
		analytics.POST("/ask", controller.Ask)
		analytics.GET("/dashboard/:userId", controller.GetDashboard)
		analytics.POST("/insights/:userId", controller.GenerateInsights)
	}

	return nil
}
