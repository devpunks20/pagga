package controller

import (
	"net/http"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// X402APIController handles public x402-gated API endpoints.
// These endpoints require payment (x402) or API key — no JWT needed.
type X402APIController struct {
	agentRuntime  *agentruntime.Router
	solanaService *services.SolanaService
	pricing       *services.PricingConfig
	db            *gorm.DB
}

// NewX402APIController creates a new public API controller
func NewX402APIController(
	agentRuntime *agentruntime.Router,
	solana *services.SolanaService,
	pricing *services.PricingConfig,
	db *gorm.DB,
) *X402APIController {
	return &X402APIController{
		agentRuntime:  agentRuntime,
		solanaService: solana,
		pricing:       pricing,
		db:            db,
	}
}

// PublicChatRequest is the request body for the public chat API
type PublicChatRequest struct {
	Message string `json:"message" binding:"required"`
	Agent   string `json:"agent,omitempty"` // optional: "cfo", "legal", etc.
}

// HandlePublicChat handles POST /x402/api/chat/message
// @Summary Chat with Pagga AI agents via x402 payment
// @Description Send a message to Pagga's AI agent system. Requires x402 payment or API key.
// @Tags x402-api
// @Accept json
// @Produce json
// @Param request body PublicChatRequest true "Chat request"
// @Success 200 {object} map[string]interface{} "Agent response"
// @Failure 402 {object} map[string]interface{} "Payment required"
// @Router /x402/api/chat/message [post]
func (ctrl *X402APIController) HandlePublicChat(c *gin.Context) {
	var req PublicChatRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request: " + err.Error()})
		return
	}

	// Use a dedicated company/user ID for public API calls
	companyID := "x402-public-api"
	userID := "x402-api-caller"

	// Build frontend context with agent hint if provided
	frontendCtx := map[string]interface{}{
		"api_mode": true,
	}
	if req.Agent != "" {
		frontendCtx["agent_type"] = req.Agent
	}

	// Extract payment metadata from middleware context
	if paymentMethod, exists := c.Get("payment_method"); exists {
		frontendCtx["payment_method"] = paymentMethod
	}
	if paymentTx, exists := c.Get("payment_tx"); exists {
		frontendCtx["payment_tx"] = paymentTx
	}

	response, err := ctrl.agentRuntime.HandleMessage(
		c.Request.Context(),
		companyID,
		userID,
		req.Message,
		frontendCtx,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "agent_processing_failed",
			"message": "Failed to process message through agent runtime",
		})
		return
	}

	paymentMethod, _ := c.Get("payment_method")
	paymentCost, _ := c.Get("payment_cost")

	c.JSON(http.StatusOK, gin.H{
		"response":       response,
		"payment_method": paymentMethod,
		"payment_cost":   paymentCost,
		"model":          "claude-sonnet-4-5-20250929",
	})
}

// HandlePublicWalletAnalysis handles POST /x402/api/wallets/:address/analyze
// @Summary Analyze a Solana wallet via x402 payment
// @Description Generate a comprehensive wallet analysis report. Requires x402 payment or API key.
// @Tags x402-api
// @Produce json
// @Param address path string true "Solana wallet address"
// @Success 200 {object} map[string]interface{} "Wallet analysis report"
// @Failure 402 {object} map[string]interface{} "Payment required"
// @Router /x402/api/wallets/{address}/analyze [post]
func (ctrl *X402APIController) HandlePublicWalletAnalysis(c *gin.Context) {
	address := c.Param("address")
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "wallet address required"})
		return
	}

	if !ctrl.solanaService.ValidateAddress(address) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid Solana address"})
		return
	}

	analysis, err := ctrl.solanaService.AnalyzeWallet(c.Request.Context(), address)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "analysis_failed",
			"message": "Wallet analysis failed: " + err.Error(),
		})
		return
	}

	paymentMethod, _ := c.Get("payment_method")
	paymentCost, _ := c.Get("payment_cost")

	c.JSON(http.StatusOK, gin.H{
		"analysis":       analysis,
		"payment_method": paymentMethod,
		"payment_cost":   paymentCost,
	})
}

// HandleGetPricing handles GET /x402/api/pricing
// @Summary Get public API pricing
// @Description Returns all available services with their USDC prices. No payment required.
// @Tags x402-api
// @Produce json
// @Success 200 {object} map[string]interface{} "Pricing information"
// @Router /x402/api/pricing [get]
func (ctrl *X402APIController) HandleGetPricing(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"services":        ctrl.pricing.GetAllPrices(),
		"network":         ctrl.pricing.Network,
		"currency":        "USDC",
		"platform_wallet": ctrl.pricing.PlatformWallet,
		"x402_version":    2,
		"payment_flow": gin.H{
			"step_1": "POST to any endpoint without X-Payment header → receive 402 with payment details",
			"step_2": "Send USDC to the platform_wallet on Solana (devnet or mainnet)",
			"step_3": "Re-send the request with X-Payment: <solana_tx_signature> header",
		},
		"alternative": "Use X-API-Key header with a prepaid API key for instant access (no on-chain verification delay)",
	})
}
