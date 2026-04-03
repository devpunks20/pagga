package controller

import (
	"net/http"

	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// GridController exposes Squads Grid treasury operations.
type GridController struct {
	grid *services.GridService
	log  *logging.Logger
}

// NewGridController creates a new Grid controller.
func NewGridController(grid *services.GridService, log *logging.Logger) *GridController {
	return &GridController{grid: grid, log: log}
}

// CreateAccount creates a new Grid smart account for the company.
// POST /api/v1/grid/accounts
func (gc *GridController) CreateAccount(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	var req services.GridCreateAccountRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body", "details": err.Error()})
		return
	}

	account, err := gc.grid.CreateAccount(c.Request.Context(), &req)
	if err != nil {
		gc.log.Errorf("Grid create account failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"account": account,
	})
}

// GetBalances returns token balances for a Grid account.
// GET /api/v1/grid/accounts/:address/balances
func (gc *GridController) GetBalances(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	address := c.Param("address")
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "address is required"})
		return
	}

	balances, err := gc.grid.GetBalances(c.Request.Context(), address)
	if err != nil {
		gc.log.Errorf("Grid get balances failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, balances)
}

// GetTransfers returns transfer history for a Grid account.
// GET /api/v1/grid/accounts/:address/transfers
func (gc *GridController) GetTransfers(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	address := c.Param("address")
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "address is required"})
		return
	}

	transfers, err := gc.grid.GetTransfers(c.Request.Context(), address)
	if err != nil {
		gc.log.Errorf("Grid get transfers failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, transfers)
}

// CreatePaymentIntent creates a payment intent to move funds.
// POST /api/v1/grid/accounts/:address/payment-intent
func (gc *GridController) CreatePaymentIntent(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	address := c.Param("address")
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "address is required"})
		return
	}

	var req services.GridPaymentIntentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body", "details": err.Error()})
		return
	}

	intent, err := gc.grid.CreatePaymentIntent(c.Request.Context(), address, &req)
	if err != nil {
		gc.log.Errorf("Grid create payment intent failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"payment_intent": intent,
	})
}

// CreateSpendingLimit sets a spending limit on a Grid account.
// POST /api/v1/grid/accounts/:address/spending-limits
func (gc *GridController) CreateSpendingLimit(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	address := c.Param("address")
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "address is required"})
		return
	}

	var req services.GridSpendingLimitRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body", "details": err.Error()})
		return
	}

	limit, err := gc.grid.CreateSpendingLimit(c.Request.Context(), address, &req)
	if err != nil {
		gc.log.Errorf("Grid create spending limit failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"spending_limit": limit,
	})
}

// GetSpendingLimits returns all spending limits for a Grid account.
// GET /api/v1/grid/accounts/:address/spending-limits
func (gc *GridController) GetSpendingLimits(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	address := c.Param("address")
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "address is required"})
		return
	}

	limits, err := gc.grid.GetSpendingLimits(c.Request.Context(), address)
	if err != nil {
		gc.log.Errorf("Grid get spending limits failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"spending_limits": limits,
	})
}

// CreateStandingOrder sets up a recurring payment.
// POST /api/v1/grid/accounts/:address/standing-orders
func (gc *GridController) CreateStandingOrder(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	address := c.Param("address")
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "address is required"})
		return
	}

	var req services.GridStandingOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body", "details": err.Error()})
		return
	}

	order, err := gc.grid.CreateStandingOrder(c.Request.Context(), address, &req)
	if err != nil {
		gc.log.Errorf("Grid create standing order failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"standing_order": order,
	})
}

// GetStandingOrders returns all standing orders for a Grid account.
// GET /api/v1/grid/accounts/:address/standing-orders
func (gc *GridController) GetStandingOrders(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	address := c.Param("address")
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "address is required"})
		return
	}

	orders, err := gc.grid.GetStandingOrders(c.Request.Context(), address)
	if err != nil {
		gc.log.Errorf("Grid get standing orders failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"standing_orders": orders,
	})
}

// CancelStandingOrder cancels a standing order.
// DELETE /api/v1/grid/accounts/:address/standing-orders/:orderId
func (gc *GridController) CancelStandingOrder(c *gin.Context) {
	if !gc.grid.Configured() {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Grid API not configured"})
		return
	}

	address := c.Param("address")
	orderID := c.Param("orderId")
	if address == "" || orderID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "address and orderId are required"})
		return
	}

	if err := gc.grid.CancelStandingOrder(c.Request.Context(), address, orderID); err != nil {
		gc.log.Errorf("Grid cancel standing order failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "grid_api_error", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "cancelled"})
}
