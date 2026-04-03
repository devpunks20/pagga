package controller

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"time"

	"pagga_backend/app/internal/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// APIKeyController handles API key management and agent budget endpoints
type APIKeyController struct {
	db *gorm.DB
}

// NewAPIKeyController creates a new API key controller
func NewAPIKeyController(db *gorm.DB) *APIKeyController {
	return &APIKeyController{db: db}
}

// GenerateAPIKey creates a new API key and returns the raw key once.
// POST /api-keys
func (ctrl *APIKeyController) GenerateAPIKey(c *gin.Context) {
	var req struct {
		Name string `json:"name" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name is required"})
		return
	}

	companyID := getCompanyIDFromContext(c)

	// Generate 32-byte cryptographically random key
	rawBytes := make([]byte, 32)
	if _, err := rand.Read(rawBytes); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to generate key"})
		return
	}
	rawKey := "pgk_" + hex.EncodeToString(rawBytes)

	// Store SHA-256 hash only
	hash := sha256.Sum256([]byte(rawKey))
	keyHash := hex.EncodeToString(hash[:])

	apiKey := models.APIKey{
		KeyHash:     keyHash,
		KeyPrefix:   rawKey[:12] + "...",
		Name:        req.Name,
		BalanceUSDC: 10.00, // Devnet: start with $10 free credit
		RateLimit:   60,
	}
	if companyID != 0 {
		apiKey.CompanyID = &companyID
	}

	if err := ctrl.db.Create(&apiKey).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create API key"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"key":          rawKey, // Only shown once
		"id":           apiKey.ID,
		"key_prefix":   apiKey.KeyPrefix,
		"name":         apiKey.Name,
		"balance_usdc": apiKey.BalanceUSDC,
		"rate_limit":   apiKey.RateLimit,
		"created_at":   apiKey.CreatedAt,
		"warning":      "Save this key now. It cannot be retrieved again.",
	})
}

// ListAPIKeys returns all API keys for the authenticated company.
// GET /api-keys
func (ctrl *APIKeyController) ListAPIKeys(c *gin.Context) {
	companyID := getCompanyIDFromContext(c)

	var keys []models.APIKey
	query := ctrl.db.Where("revoked_at IS NULL")
	if companyID != 0 {
		query = query.Where("company_id = ?", companyID)
	}
	query.Order("created_at DESC").Find(&keys)

	c.JSON(http.StatusOK, gin.H{"keys": keys})
}

// RevokeAPIKey soft-deletes an API key.
// DELETE /api-keys/:id
func (ctrl *APIKeyController) RevokeAPIKey(c *gin.Context) {
	id := c.Param("id")
	now := time.Now()

	result := ctrl.db.Model(&models.APIKey{}).
		Where("id = ? AND revoked_at IS NULL", id).
		Update("revoked_at", now)

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "API key not found or already revoked"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "API key revoked"})
}

// TopUpAPIKey adds USDC balance to an API key.
// POST /api-keys/:id/topup
func (ctrl *APIKeyController) TopUpAPIKey(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		AmountUSDC float64 `json:"amount_usdc" binding:"required,gt=0"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "valid amount_usdc required"})
		return
	}

	// On devnet: direct top-up. On mainnet: would require x402 payment verification.
	result := ctrl.db.Exec(
		"UPDATE api_keys SET balance_usdc = balance_usdc + ? WHERE id = ? AND revoked_at IS NULL",
		req.AmountUSDC, id,
	)

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "API key not found"})
		return
	}

	var key models.APIKey
	ctrl.db.First(&key, "id = ?", id)

	c.JSON(http.StatusOK, gin.H{
		"id":           key.ID,
		"balance_usdc": key.BalanceUSDC,
		"message":      fmt.Sprintf("Added $%.2f USDC", req.AmountUSDC),
	})
}

// GetUsageSummary returns aggregated API usage stats.
// GET /api-keys/usage
func (ctrl *APIKeyController) GetUsageSummary(c *gin.Context) {
	companyID := getCompanyIDFromContext(c)

	// Total stats
	var totalCalls int64
	var totalCost float64

	query := ctrl.db.Table("api_usage_logs")
	if companyID != 0 {
		query = query.Where("company_id = ?", fmt.Sprintf("%d", companyID))
	}

	query.Count(&totalCalls)
	query.Select("COALESCE(SUM(cost_usdc), 0)").Row().Scan(&totalCost)

	// By endpoint
	type EndpointStats struct {
		Endpoint string  `json:"endpoint"`
		Calls    int64   `json:"calls"`
		Cost     float64 `json:"cost_usdc"`
	}
	var byEndpoint []EndpointStats
	ctrl.db.Table("api_usage_logs").
		Select("endpoint, COUNT(*) as calls, COALESCE(SUM(cost_usdc), 0) as cost").
		Group("endpoint").
		Order("calls DESC").
		Scan(&byEndpoint)

	// By day (last 30 days)
	type DayStats struct {
		Date  string  `json:"date"`
		Calls int64   `json:"calls"`
		Cost  float64 `json:"cost_usdc"`
	}
	var byDay []DayStats
	ctrl.db.Table("api_usage_logs").
		Select("DATE(created_at) as date, COUNT(*) as calls, COALESCE(SUM(cost_usdc), 0) as cost").
		Where("created_at >= NOW() - INTERVAL '30 days'").
		Group("DATE(created_at)").
		Order("date DESC").
		Scan(&byDay)

	c.JSON(http.StatusOK, gin.H{
		"total_calls":    totalCalls,
		"total_cost_usdc": totalCost,
		"by_endpoint":    byEndpoint,
		"by_day":         byDay,
	})
}

// GetAgentBudgets returns agent budgets for the company.
// GET /agent-budgets
func (ctrl *APIKeyController) GetAgentBudgets(c *gin.Context) {
	companyID := getCompanyIDFromContext(c)

	var budgets []models.AgentBudget
	ctrl.db.Where("company_id = ?", fmt.Sprintf("%d", companyID)).
		Order("agent_id").
		Find(&budgets)

	c.JSON(http.StatusOK, gin.H{"budgets": budgets})
}

// GetAgentPayments returns inter-agent payment log.
// GET /agent-payments
func (ctrl *APIKeyController) GetAgentPayments(c *gin.Context) {
	companyID := getCompanyIDFromContext(c)

	var payments []models.AgentPayment
	ctrl.db.Where("company_id = ?", fmt.Sprintf("%d", companyID)).
		Order("created_at DESC").
		Limit(100).
		Find(&payments)

	c.JSON(http.StatusOK, gin.H{"payments": payments})
}

// GeneratePublicAPIKey creates an API key for external developers without JWT auth.
// POST /x402/api/keys/create
func (ctrl *APIKeyController) GeneratePublicAPIKey(c *gin.Context) {
	var req struct {
		Name  string `json:"name" binding:"required"`
		Email string `json:"email" binding:"required,email"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name and valid email are required"})
		return
	}

	// Limit 3 active keys per email to prevent abuse
	var existingCount int64
	ctrl.db.Model(&models.APIKey{}).Where("name LIKE ? AND revoked_at IS NULL", "%"+req.Email+"%").Count(&existingCount)
	if existingCount >= 3 {
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "maximum 3 API keys per email"})
		return
	}

	rawBytes := make([]byte, 32)
	if _, err := rand.Read(rawBytes); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to generate key"})
		return
	}
	rawKey := "pgk_" + hex.EncodeToString(rawBytes)

	hash := sha256.Sum256([]byte(rawKey))
	keyHash := hex.EncodeToString(hash[:])

	apiKey := models.APIKey{
		KeyHash:     keyHash,
		KeyPrefix:   rawKey[:12] + "...",
		Name:        fmt.Sprintf("%s (%s)", req.Name, req.Email),
		CompanyID:   nil, // external developer — no company
		BalanceUSDC: 10.00,
		RateLimit:   60,
	}

	if err := ctrl.db.Create(&apiKey).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create API key"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"key":          rawKey,
		"id":           apiKey.ID,
		"key_prefix":   apiKey.KeyPrefix,
		"name":         apiKey.Name,
		"balance_usdc": apiKey.BalanceUSDC,
		"rate_limit":   apiKey.RateLimit,
		"created_at":   apiKey.CreatedAt,
		"warning":      "Save this key now. It cannot be retrieved again.",
		"next_steps": gin.H{
			"1_register_node":  "POST /x402/api/network/node/register with X-API-Key header",
			"2_discover":       "GET /x402/api/network/node/discover?capability=audit",
			"3_create_session": "POST /x402/api/network/session/create",
			"4_send_message":   "POST /x402/api/network/message/send",
		},
	})
}

// getCompanyIDFromContext extracts company_id from JWT middleware context
func getCompanyIDFromContext(c *gin.Context) uint {
	if val, exists := c.Get("company_id"); exists {
		switch v := val.(type) {
		case uint:
			return v
		case float64:
			return uint(v)
		}
	}
	return 0
}
