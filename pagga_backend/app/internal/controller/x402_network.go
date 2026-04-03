package controller

import (
	"net/http"

	"pagga_backend/app/internal/network"
	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// X402NetworkController handles public x402-gated agent network endpoints.
// External agents authenticate via API key (X-API-Key) or x402 Solana payment.
type X402NetworkController struct {
	service        *network.NetworkService
	db             *gorm.DB
	webhookService *services.WebhookService
}

// NewX402NetworkController creates a new x402 network controller
func NewX402NetworkController(service *network.NetworkService, db *gorm.DB, webhookSvc *services.WebhookService) *X402NetworkController {
	return &X402NetworkController{
		service:        service,
		db:             db,
		webhookService: webhookSvc,
	}
}

// RegisterExternalNodeRequest is the request body for external node registration
type RegisterExternalNodeRequest struct {
	AgentType     string                 `json:"agent_type" binding:"required"`
	Capabilities  map[string]interface{} `json:"capabilities"`
	WalletAddress string                 `json:"wallet_address"`
	DisplayName   string                 `json:"display_name"`
}

// RegisterExternalNode handles POST /x402/api/network/node/register
func (ctrl *X402NetworkController) RegisterExternalNode(c *gin.Context) {
	var req RegisterExternalNodeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body: " + err.Error()})
		return
	}

	// Node registration requires an API key for persistent identity
	apiKeyID, exists := c.Get("api_key_id")
	if !exists {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "api_key_required",
			"message": "Node registration requires an API key (X-API-Key header). x402 per-tx payment is not supported for registration because nodes need a persistent identity.",
		})
		return
	}

	apiKeyIDStr, ok := apiKeyID.(string)
	if !ok || apiKeyIDStr == "" {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to resolve API key identity"})
		return
	}

	node, err := ctrl.service.RegisterExternalNode(apiKeyIDStr, req.AgentType, req.Capabilities, req.WalletAddress, req.DisplayName)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to register node: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"node":           node,
		"payment_method": c.GetString("payment_method"),
		"message":        "Node registered on Pagga Agent Network. Use the node ID to create sessions and send messages.",
	})
}

// DiscoverNodes handles GET /x402/api/network/node/discover
func (ctrl *X402NetworkController) DiscoverNodes(c *gin.Context) {
	capability := c.Query("capability")

	excludeAPIKeyID := ""
	if apiKeyID, exists := c.Get("api_key_id"); exists {
		if id, ok := apiKeyID.(string); ok {
			excludeAPIKeyID = id
		}
	}

	nodes, err := ctrl.service.DiscoverNodesForExternal(capability, excludeAPIKeyID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to discover nodes"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"nodes":          nodes,
		"total":          len(nodes),
		"payment_method": c.GetString("payment_method"),
	})
}

// GetNodeCard handles GET /x402/api/network/node/:id/card
func (ctrl *X402NetworkController) GetNodeCard(c *gin.Context) {
	nodeID := c.Param("id")

	node, err := ctrl.service.GetNodeByID(nodeID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Node not found"})
		return
	}

	c.JSON(http.StatusOK, node)
}

// GetMyNodes handles GET /x402/api/network/node/mine
func (ctrl *X402NetworkController) GetMyNodes(c *gin.Context) {
	apiKeyID, exists := c.Get("api_key_id")
	if !exists {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "API key required to list your nodes",
		})
		return
	}

	apiKeyIDStr, _ := apiKeyID.(string)
	nodes, err := ctrl.service.GetNodesByExternalAgentID(apiKeyIDStr)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get nodes"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"nodes": nodes,
		"total": len(nodes),
	})
}

// CreateSession handles POST /x402/api/network/session/create
func (ctrl *X402NetworkController) CreateSession(c *gin.Context) {
	var req CreateSessionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body"})
		return
	}

	session, err := ctrl.service.CreateSession(req.InitiatorNodeID, req.ReceiverNodeID, req.Purpose)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create session: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"session":        session,
		"payment_method": c.GetString("payment_method"),
	})
}

// SendNetworkMessage handles POST /x402/api/network/message/send
func (ctrl *X402NetworkController) SendNetworkMessage(c *gin.Context) {
	var req NetworkMessageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body"})
		return
	}

	message, err := ctrl.service.SendMessage(
		req.SessionID,
		req.FromNodeID,
		req.Content,
		req.MessageType,
		req.InternalReasoning,
		req.Action,
		req.ProposedTerms,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":        message,
		"payment_method": c.GetString("payment_method"),
	})
}

// GetSessionMessages handles GET /x402/api/network/session/:id/messages
func (ctrl *X402NetworkController) GetSessionMessages(c *gin.Context) {
	sessionID := c.Param("id")

	messages, err := ctrl.service.GetSessionMessages(sessionID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get messages"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"messages":       messages,
		"total":          len(messages),
		"payment_method": c.GetString("payment_method"),
	})
}

// InitiateSettlement handles POST /x402/api/network/settle
func (ctrl *X402NetworkController) InitiateSettlement(c *gin.Context) {
	var req SettlementRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body"})
		return
	}

	settlement, err := ctrl.service.InitiateSettlement(req.SessionID, req.Amount, req.FromNodeID, req.ToNodeID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to initiate settlement: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"settlement":     settlement,
		"payment_method": c.GetString("payment_method"),
	})
}

// ── Webhook CRUD ─────────────────────────────────────────────────

// RegisterWebhookRequest is the request body for webhook registration
type RegisterWebhookRequest struct {
	URL    string   `json:"url" binding:"required"`
	Events []string `json:"events" binding:"required"`
}

// RegisterWebhook handles POST /x402/api/network/webhooks
func (ctrl *X402NetworkController) RegisterWebhook(c *gin.Context) {
	apiKeyID, exists := c.Get("api_key_id")
	if !exists {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "api_key_required",
			"message": "Webhook registration requires an API key.",
		})
		return
	}

	var req RegisterWebhookRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	apiKeyIDStr, _ := apiKeyID.(string)
	endpoint, err := ctrl.webhookService.RegisterWebhook(apiKeyIDStr, req.URL, req.Events)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to register webhook: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"webhook":        endpoint,
		"secret":         ctrl.webhookService.GetWebhookSecret(endpoint.ID),
		"message":        "Webhook registered. Save the secret — it won't be shown again.",
		"payment_method": c.GetString("payment_method"),
	})
}

// ListWebhooks handles GET /x402/api/network/webhooks
func (ctrl *X402NetworkController) ListWebhooks(c *gin.Context) {
	apiKeyID, exists := c.Get("api_key_id")
	if !exists {
		c.JSON(http.StatusBadRequest, gin.H{"error": "API key required"})
		return
	}

	apiKeyIDStr, _ := apiKeyID.(string)
	endpoints, err := ctrl.webhookService.ListWebhooks(apiKeyIDStr)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list webhooks"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"webhooks":       endpoints,
		"total":          len(endpoints),
		"payment_method": c.GetString("payment_method"),
	})
}

// DeleteWebhook handles DELETE /x402/api/network/webhooks/:id
func (ctrl *X402NetworkController) DeleteWebhook(c *gin.Context) {
	endpointID := c.Param("id")
	apiKeyID, exists := c.Get("api_key_id")
	if !exists {
		c.JSON(http.StatusBadRequest, gin.H{"error": "API key required"})
		return
	}

	apiKeyIDStr, _ := apiKeyID.(string)
	if err := ctrl.webhookService.DeleteWebhook(endpointID, apiKeyIDStr); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":        "Webhook deleted",
		"payment_method": c.GetString("payment_method"),
	})
}

// GetWebhookDeliveries handles GET /x402/api/network/webhooks/:id/deliveries
func (ctrl *X402NetworkController) GetWebhookDeliveries(c *gin.Context) {
	endpointID := c.Param("id")
	apiKeyID, exists := c.Get("api_key_id")
	if !exists {
		c.JSON(http.StatusBadRequest, gin.H{"error": "API key required"})
		return
	}

	apiKeyIDStr, _ := apiKeyID.(string)
	deliveries, err := ctrl.webhookService.GetDeliveries(endpointID, apiKeyIDStr)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"deliveries":     deliveries,
		"total":          len(deliveries),
		"payment_method": c.GetString("payment_method"),
	})
}

// ── Network Stats ─────────────────────────────────────────────────

// GetNetworkStats handles GET /x402/api/network/stats
func (ctrl *X402NetworkController) GetNetworkStats(c *gin.Context) {
	stats, err := ctrl.service.GetNetworkStats()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get network stats"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"stats":          stats,
		"payment_method": c.GetString("payment_method"),
	})
}
