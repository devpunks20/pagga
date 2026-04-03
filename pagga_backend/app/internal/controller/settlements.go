package controller

import (
	"fmt"
	"net/http"
	"strconv"

	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// SettlementController handles x402 settlement HTTP endpoints.
type SettlementController struct {
	service *services.SettlementService
	log     *logging.Logger
}

// NewSettlementController creates a new settlement controller.
func NewSettlementController(svc *services.SettlementService, log *logging.Logger) *SettlementController {
	return &SettlementController{service: svc, log: log}
}

// RegisterSettlementRoutes registers all settlement-related routes.
func RegisterSettlementRoutes(router *gin.RouterGroup, svc *services.SettlementService, log *logging.Logger) {
	ctrl := NewSettlementController(svc, log)

	settlements := router.Group("/settlements")
	{
		settlements.GET("", ctrl.ListSettlements)
		settlements.GET("/stats", ctrl.GetStats)
		settlements.GET("/:id", ctrl.GetSettlement)
		settlements.POST("/:id/approve", ctrl.Approve)
		settlements.POST("/:id/reject", ctrl.Reject)
		settlements.POST("/:id/retry", ctrl.Retry)
	}
}

// ListSettlements returns paginated settlements for the authenticated company.
func (sc *SettlementController) ListSettlements(c *gin.Context) {
	companyID := sc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	filters := services.SettlementFilters{
		Status:       c.Query("status"),
		EscrowStatus: c.Query("escrow_status"),
		Search:       c.Query("search"),
	}

	limit, offset := sc.parsePagination(c)

	settlements, total, err := sc.service.ListSettlements(c.Request.Context(), companyID, filters, limit, offset)
	if err != nil {
		sc.log.Errorf("Failed to list settlements: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_list_settlements"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"settlements": settlements,
		"total":       total,
		"limit":       limit,
		"offset":      offset,
	})
}

// GetStats returns aggregate settlement statistics.
func (sc *SettlementController) GetStats(c *gin.Context) {
	companyID := sc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	stats, err := sc.service.GetStats(c.Request.Context(), companyID)
	if err != nil {
		sc.log.Errorf("Failed to get settlement stats: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_get_stats"})
		return
	}

	c.JSON(http.StatusOK, stats)
}

// GetSettlement returns a single settlement by ID.
func (sc *SettlementController) GetSettlement(c *gin.Context) {
	id := c.Param("id")

	settlement, err := sc.service.GetSettlement(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "settlement_not_found"})
		return
	}

	c.JSON(http.StatusOK, settlement)
}

// Approve approves a pending settlement and executes the transfer.
func (sc *SettlementController) Approve(c *gin.Context) {
	id := c.Param("id")
	companyID := sc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	settlement, err := sc.service.ApproveSettlement(c.Request.Context(), id, companyID)
	if err != nil {
		sc.log.Errorf("Failed to approve settlement: %v", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, settlement)
}

// Reject rejects a pending settlement.
func (sc *SettlementController) Reject(c *gin.Context) {
	id := c.Param("id")
	companyID := sc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	var body struct {
		Reason string `json:"reason"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "reason is required"})
		return
	}
	if body.Reason == "" {
		body.Reason = "Rejected by owner"
	}

	settlement, err := sc.service.RejectSettlement(c.Request.Context(), id, body.Reason, companyID)
	if err != nil {
		sc.log.Errorf("Failed to reject settlement: %v", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, settlement)
}

// Retry retries a failed settlement's transfer.
func (sc *SettlementController) Retry(c *gin.Context) {
	id := c.Param("id")

	settlement, err := sc.service.RetrySettlement(c.Request.Context(), id)
	if err != nil {
		sc.log.Errorf("Failed to retry settlement: %v", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, settlement)
}

func (sc *SettlementController) extractCompanyID(c *gin.Context) string {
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
	if companyIDUint, ok := companyID.(uint); ok {
		return fmt.Sprintf("%d", companyIDUint)
	}
	userID, _ := c.Get("user_id")
	if userIDStr, ok := userID.(string); ok {
		return userIDStr
	}
	c.JSON(http.StatusUnauthorized, gin.H{"error": "not_authenticated"})
	return ""
}

func (sc *SettlementController) parsePagination(c *gin.Context) (int, int) {
	limit := 20
	offset := 0
	if l, err := strconv.Atoi(c.Query("limit")); err == nil && l > 0 {
		limit = l
		if limit > 200 {
			limit = 200
		}
	}
	if o, err := strconv.Atoi(c.Query("offset")); err == nil && o >= 0 {
		offset = o
	}
	return limit, offset
}
