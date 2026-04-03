package controller

import (
	"net/http"
	"strconv"

	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// PaggaOrderController handles admin endpoints for Pagga wholesale orders.
type PaggaOrderController struct {
	paggaService *services.PaggaService
	log          *logging.Logger
}

// NewPaggaOrderController creates a new controller.
func NewPaggaOrderController(paggaSvc *services.PaggaService, log *logging.Logger) *PaggaOrderController {
	return &PaggaOrderController{paggaService: paggaSvc, log: log}
}

// CreateOrder creates a manual Pagga wholesale order.
func (pc *PaggaOrderController) CreateOrder(c *gin.Context) {
	var req services.CreatePaggaOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	order, err := pc.paggaService.CreateManualOrder(c.Request.Context(), req)
	if err != nil {
		pc.log.Errorf("Failed to create pagga order: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "order_creation_failed"})
		return
	}

	c.JSON(http.StatusOK, order)
}

// ListOrders returns a filtered, paginated list of Pagga orders.
func (pc *PaggaOrderController) ListOrders(c *gin.Context) {
	filters := map[string]interface{}{}
	if status := c.Query("status"); status != "" {
		filters["status"] = status
	}
	if orderType := c.Query("order_type"); orderType != "" {
		filters["order_type"] = orderType
	}
	if jurisdiction := c.Query("jurisdiction"); jurisdiction != "" {
		filters["jurisdiction"] = jurisdiction
	}
	if search := c.Query("search"); search != "" {
		filters["search"] = search
	}

	limit := 50
	offset := 0
	if l, err := strconv.Atoi(c.Query("limit")); err == nil && l > 0 {
		limit = l
	}
	if o, err := strconv.Atoi(c.Query("offset")); err == nil && o >= 0 {
		offset = o
	}

	orders, total, err := pc.paggaService.ListOrders(c.Request.Context(), filters, limit, offset)
	if err != nil {
		pc.log.Errorf("Failed to list pagga orders: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "list_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"orders": orders,
		"total":  total,
		"limit":  limit,
		"offset": offset,
	})
}

// GetPendingOrders returns all orders waiting to be submitted to Pagga portal.
func (pc *PaggaOrderController) GetPendingOrders(c *gin.Context) {
	orders, err := pc.paggaService.GetPendingOrders(c.Request.Context())
	if err != nil {
		pc.log.Errorf("Failed to get pending pagga orders: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "fetch_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"orders": orders, "count": len(orders)})
}

// GetOrderStats returns aggregate Pagga order statistics.
func (pc *PaggaOrderController) GetOrderStats(c *gin.Context) {
	stats, err := pc.paggaService.GetOrderStats(c.Request.Context())
	if err != nil {
		pc.log.Errorf("Failed to get pagga order stats: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "stats_failed"})
		return
	}

	c.JSON(http.StatusOK, stats)
}

// GetOrder returns a single Pagga order by ID.
func (pc *PaggaOrderController) GetOrder(c *gin.Context) {
	id := c.Param("id")

	order, err := pc.paggaService.GetOrder(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "order_not_found"})
		return
	}

	c.JSON(http.StatusOK, order)
}

// UpdateOrderStatus updates the status of a Pagga order (submitted, completed, rejected, etc).
func (pc *PaggaOrderController) UpdateOrderStatus(c *gin.Context) {
	id := c.Param("id")

	var req services.UpdatePaggaOrderStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	order, err := pc.paggaService.UpdateOrderStatus(c.Request.Context(), id, req)
	if err != nil {
		pc.log.Errorf("Failed to update pagga order %s: %v", id, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "update_failed"})
		return
	}

	c.JSON(http.StatusOK, order)
}

// GetPricing returns the full Pagga wholesale pricing sheet.
func (pc *PaggaOrderController) GetPricing(c *gin.Context) {
	c.JSON(http.StatusOK, pc.paggaService.GetPricingSheet())
}

// RegisterPaggaOrderRoutes registers all Pagga admin routes on the given router group.
func RegisterPaggaOrderRoutes(router *gin.RouterGroup, paggaSvc *services.PaggaService, log *logging.Logger) {
	ctrl := NewPaggaOrderController(paggaSvc, log)

	pagga := router.Group("/admin/pagga")
	{
		pagga.POST("/orders", ctrl.CreateOrder)
		pagga.GET("/orders", ctrl.ListOrders)
		pagga.GET("/orders/pending", ctrl.GetPendingOrders)
		pagga.GET("/orders/stats", ctrl.GetOrderStats)
		pagga.GET("/orders/:id", ctrl.GetOrder)
		pagga.PUT("/orders/:id/status", ctrl.UpdateOrderStatus)
		pagga.GET("/pricing", ctrl.GetPricing)
	}
}
