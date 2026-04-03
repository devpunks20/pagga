package controller

import (
	"fmt"
	"net/http"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/network"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"gorm.io/gorm"
)

// NetworkController handles all agent network endpoints
type NetworkController struct {
	service       *network.NetworkService
	orchestrator  *network.NegotiationOrchestrator
	wsHub         *network.WebSocketHub
	log           *logging.Logger
	upgrader      websocket.Upgrader
}

// NewNetworkController creates a new network controller
func NewNetworkController(db *gorm.DB, claudeAPIKey string, log *logging.Logger) *NetworkController {
	ns := network.NewNetworkService(db, claudeAPIKey, log)
	wsHub := network.NewWebSocketHub(log)
	orch := network.NewNegotiationOrchestrator(ns, wsHub)

	return &NetworkController{
		service:      ns,
		orchestrator: orch,
		wsHub:        wsHub,
		log:          log,
		upgrader: websocket.Upgrader{
			ReadBufferSize:  1024,
			WriteBufferSize: 1024,
			CheckOrigin: func(r *http.Request) bool {
				return true // Allow all origins for demo (restrict in production)
			},
		},
	}
}

// RegisterNode handles POST /api/v1/network/node/register
func (c *NetworkController) RegisterNode(ctx *gin.Context) {
	var req RegisterNodeRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request body"})
		return
	}

	node, err := c.service.RegisterNode(req.CompanyID, req.AgentType, req.Capabilities, req.WalletAddress)
	if err != nil {
		c.log.Errorf("Failed to register node: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to register node"})
		return
	}

	ctx.JSON(http.StatusOK, node)
}

// DiscoverNodes handles GET /api/v1/network/node/discover
func (c *NetworkController) DiscoverNodes(ctx *gin.Context) {
	capability := ctx.Query("capability")
	excludeCompanyID := uint(0)

	// Parse exclude_company_id if provided
	if excludeStr := ctx.Query("exclude_company_id"); excludeStr != "" {
		var exclude uint
		if _, err := fmt.Sscanf(excludeStr, "%d", &exclude); err == nil {
			excludeCompanyID = exclude
		}
	}

	nodes, err := c.service.DiscoverNodes(capability, excludeCompanyID)
	if err != nil {
		c.log.Errorf("Failed to discover nodes: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to discover nodes"})
		return
	}

	ctx.JSON(http.StatusOK, DiscoverNodesResponse{
		Nodes: nodes,
		Total: len(nodes),
	})
}

// GetNodeCard handles GET /api/v1/network/node/:id/card
func (c *NetworkController) GetNodeCard(ctx *gin.Context) {
	nodeID := ctx.Param("id")

	node, err := c.service.GetNodeByID(nodeID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse{Error: "Node not found"})
		return
	}

	ctx.JSON(http.StatusOK, node)
}

// CreateSession handles POST /api/v1/network/session/create
func (c *NetworkController) CreateSession(ctx *gin.Context) {
	var req CreateSessionRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request body"})
		return
	}

	session, err := c.service.CreateSession(req.InitiatorNodeID, req.ReceiverNodeID, req.Purpose)
	if err != nil {
		c.log.Errorf("Failed to create session: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to create session"})
		return
	}

	ctx.JSON(http.StatusOK, session)
}

// SendNetworkMessage handles POST /api/v1/network/message/send
func (c *NetworkController) SendNetworkMessage(ctx *gin.Context) {
	var req NetworkMessageRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request body"})
		return
	}

	message, err := c.service.SendMessage(
		req.SessionID,
		req.FromNodeID,
		req.Content,
		req.MessageType,
		req.InternalReasoning,
		req.Action,
		req.ProposedTerms,
	)
	if err != nil {
		c.log.Errorf("Failed to send message: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, message)
}

// GetSessionMessages handles GET /api/v1/network/session/:id/messages
func (c *NetworkController) GetSessionMessages(ctx *gin.Context) {
	sessionID := ctx.Param("id")

	messages, err := c.service.GetSessionMessages(sessionID)
	if err != nil {
		c.log.Errorf("Failed to get messages: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to get messages"})
		return
	}

	ctx.JSON(http.StatusOK, NetworkMessagesResponse{
		Messages: messages,
		Total:    len(messages),
	})
}

// InitiateSettlement handles POST /api/v1/network/settle
func (c *NetworkController) InitiateSettlement(ctx *gin.Context) {
	var req SettlementRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request body"})
		return
	}

	settlement, err := c.service.InitiateSettlement(req.SessionID, req.Amount, req.FromNodeID, req.ToNodeID)
	if err != nil {
		c.log.Errorf("Failed to initiate settlement: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to initiate settlement"})
		return
	}

	ctx.JSON(http.StatusOK, settlement)
}

// GetSettlement handles GET /api/v1/network/settlement/:id
func (c *NetworkController) GetSettlement(ctx *gin.Context) {
	settlementID := ctx.Param("id")

	settlement, err := c.service.GetSettlement(settlementID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse{Error: "Settlement not found"})
		return
	}

	ctx.JSON(http.StatusOK, settlement)
}

// GetReport handles GET /api/v1/network/report/:session_id
func (c *NetworkController) GetReport(ctx *gin.Context) {
	sessionID := ctx.Param("session_id")

	report, err := c.service.GetReportBySession(sessionID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse{Error: "Report not found"})
		return
	}

	ctx.JSON(http.StatusOK, report)
}

// HandleWebSocket handles GET /api/v1/network/ws/:session_code
func (c *NetworkController) HandleWebSocket(ctx *gin.Context) {
	sessionCode := ctx.Param("session_code")

	// Upgrade connection to WebSocket
	conn, err := c.upgrader.Upgrade(ctx.Writer, ctx.Request, nil)
	if err != nil {
		c.log.Errorf("Failed to upgrade to WebSocket: %v", err)
		return
	}
	defer conn.Close()

	// Subscribe to session
	c.wsHub.Subscribe(sessionCode, conn)
	defer c.wsHub.Unsubscribe(sessionCode, conn)

	c.log.Infof("📡 WebSocket connected: session=%s", sessionCode)

	// Send initial connection confirmation
	conn.WriteJSON(map[string]interface{}{
		"type":    "connected",
		"session": sessionCode,
		"message": "Connected to Pagga Agent Network",
	})

	// Keep connection alive and handle incoming messages
	for {
		_, _, err := conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				c.log.Warnf("WebSocket error: %v", err)
			}
			break
		}
		// We don't expect messages from client in this demo, but handle gracefully
	}

	c.log.Infof("📡 WebSocket disconnected: session=%s", sessionCode)
}

// StartDemo handles POST /api/v1/network/demo/start
func (c *NetworkController) StartDemo(ctx *gin.Context) {
	c.log.Infof("🎬 Starting demo negotiation...")

	// Seed demo data (idempotent)
	demoData, err := c.service.SeedDemoData()
	if err != nil {
		c.log.Errorf("Failed to seed demo data: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to seed demo data"})
		return
	}

	// Create session
	purpose := "Smart contract audit procurement - Demo"
	session, err := c.service.CreateSession(demoData.InitiatorNodeID, demoData.ReceiverNodeID, purpose)
	if err != nil {
		c.log.Errorf("Failed to create session: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to create session"})
		return
	}

	// Return session info immediately
	ctx.JSON(http.StatusOK, StartDemoResponse{
		SessionID:   session.ID,
		SessionCode: session.SessionCode,
		Initiator:   demoData.InitiatorName,
		Receiver:    demoData.ReceiverName,
		Status:      "negotiating",
		Message:     "Negotiation started! Connect to WebSocket for live updates.",
	})

	// Start negotiation in background
	go func() {
		time.Sleep(2 * time.Second) // Give frontend time to connect to WebSocket

		demoContext := network.GetDefaultDemoContext()
		if err := c.orchestrator.RunNegotiation(session.ID, demoContext); err != nil {
			c.log.Errorf("Negotiation failed: %v", err)
		}
	}()
}

// GetNetworkStats handles GET /api/v1/network/stats
func (c *NetworkController) GetNetworkStats(ctx *gin.Context) {
	stats, err := c.service.GetNetworkStats()
	if err != nil {
		c.log.Errorf("Failed to get network stats: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to get network stats"})
		return
	}
	ctx.JSON(http.StatusOK, stats)
}

// GetDemoStatus handles GET /api/v1/network/demo/status/:id
func (c *NetworkController) GetDemoStatus(ctx *gin.Context) {
	sessionID := ctx.Param("id")

	session, err := c.service.GetSessionByCode(sessionID)
	if err != nil {
		// Try by ID instead of code
		var sessionModel models.AgentNetworkSession
		if err := c.service.DB.First(&sessionModel, "id = ?", sessionID).Error; err != nil {
			ctx.JSON(http.StatusNotFound, ErrorResponse{Error: "Session not found"})
			return
		}
		ctx.JSON(http.StatusOK, sessionModel)
		return
	}

	ctx.JSON(http.StatusOK, session)
}

// Request/Response Types

type RegisterNodeRequest struct {
	CompanyID     uint                   `json:"company_id" binding:"required"`
	AgentType     string                 `json:"agent_type" binding:"required"`
	Capabilities  map[string]interface{} `json:"capabilities"`
	WalletAddress string                 `json:"wallet_address"`
}

type DiscoverNodesResponse struct {
	Nodes []models.AgentNetworkNode `json:"nodes"`
	Total int                       `json:"total"`
}

type CreateSessionRequest struct {
	InitiatorNodeID string `json:"initiator_node_id" binding:"required"`
	ReceiverNodeID  string `json:"receiver_node_id" binding:"required"`
	Purpose         string `json:"purpose"`
}

type NetworkMessageRequest struct {
	SessionID         string                 `json:"session_id" binding:"required"`
	FromNodeID        string                 `json:"from_node_id" binding:"required"`
	Content           string                 `json:"content" binding:"required"`
	MessageType       string                 `json:"message_type" binding:"required"`
	InternalReasoning string                 `json:"internal_reasoning"`
	Action            string                 `json:"action"`
	ProposedTerms     map[string]interface{} `json:"proposed_terms"`
}

type NetworkMessagesResponse struct {
	Messages []models.AgentNetworkMessage `json:"messages"`
	Total    int                          `json:"total"`
}

type SettlementRequest struct {
	SessionID  string  `json:"session_id" binding:"required"`
	Amount     float64 `json:"amount" binding:"required"`
	FromNodeID string  `json:"from_node_id" binding:"required"`
	ToNodeID   string  `json:"to_node_id" binding:"required"`
}

type StartDemoResponse struct {
	SessionID   string `json:"session_id"`
	SessionCode string `json:"session_code"`
	Initiator   string `json:"initiator"`
	Receiver    string `json:"receiver"`
	Status      string `json:"status"`
	Message     string `json:"message"`
}
