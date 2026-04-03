package controller

import (
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
)

// SendAgentMessage handles POST /api/v1/chat/agent/message
// @Summary Send message to agent runtime
// @Description Process a natural language request through the agent system
// @Tags chat
// @Accept json
// @Produce json
// @Param request body SendAgentMessageRequest true "Message request"
// @Success 200 {object} SendAgentMessageResponse
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /chat/agent/message [post]
func (c *Controller) SendAgentMessage(ctx *gin.Context) {
	var req SendAgentMessageRequest

	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request body"})
		return
	}

	// Get user ID from JWT context (set by middleware)
	userID, exists := ctx.Get("user_id")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse{Error: "User not authenticated"})
		return
	}

	userIDStr, ok := userID.(string)
	if !ok {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Invalid user ID format"})
		return
	}

	// Use company_id from request, then gin context (API key auth), then user_id fallback
	companyID := req.CompanyID
	if companyID == "" {
		if ctxCID, exists := ctx.Get("company_id"); exists {
			if cid, ok := ctxCID.(string); ok {
				companyID = cid
			}
		}
	}
	if companyID == "" {
		companyID = userIDStr
	}

	// Process message through agent runtime
	result, err := c.services.AgentRuntime.HandleMessage(ctx, companyID, userIDStr, req.Message, req.Context)
	if err != nil {
		c.log.Errorf("Agent runtime error: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to process message"})
		return
	}

	ctx.JSON(http.StatusOK, SendAgentMessageResponse{
		Response:      result.Response,
		MessageID:     result.MessageID,
		AgentsUsed:    result.AgentsUsed,
		TasksExecuted: result.TasksExecuted,
		TokensUsed:    result.TokensUsed,
		Metadata: &ResponseMetadata{
			PrimaryAgent:  result.PrimaryAgent,
			Complexity:    result.Complexity,
			FastPath:      result.FastPath,
			ExecutionTime: result.ExecutionTimeMs,
		},
	})
}

// SendAgentMessageStream handles POST /api/v1/chat/agent/message/stream
// Returns a Server-Sent Events stream with progressive status updates and text deltas.
func (c *Controller) SendAgentMessageStream(ctx *gin.Context) {
	var req SendAgentMessageRequest

	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{Error: "Invalid request body"})
		return
	}

	userID, exists := ctx.Get("user_id")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse{Error: "User not authenticated"})
		return
	}

	userIDStr, ok := userID.(string)
	if !ok {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Invalid user ID format"})
		return
	}

	companyID := req.CompanyID
	if companyID == "" {
		if ctxCID, exists := ctx.Get("company_id"); exists {
			if cid, ok := ctxCID.(string); ok {
				companyID = cid
			}
		}
	}
	if companyID == "" {
		companyID = userIDStr
	}

	// Set SSE headers
	ctx.Header("Content-Type", "text/event-stream")
	ctx.Header("Cache-Control", "no-cache")
	ctx.Header("Connection", "keep-alive")
	ctx.Header("X-Accel-Buffering", "no")

	// Get the http.Flusher
	flusher, ok := ctx.Writer.(http.Flusher)
	if !ok {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Streaming not supported"})
		return
	}

	// Inject conversation history into context for frontend-supplied history
	if len(req.ConversationHistory) > 0 && req.Context == nil {
		req.Context = make(map[string]interface{})
	}
	if len(req.ConversationHistory) > 0 {
		req.Context["conversation_history"] = req.ConversationHistory
	}

	// Start streaming
	events := c.services.AgentRuntime.HandleMessageStream(ctx.Request.Context(), companyID, userIDStr, req.Message, req.Context)

	for evt := range events {
		data, err := json.Marshal(evt)
		if err != nil {
			continue
		}

		eventType := string(evt.Type)
		fmt.Fprintf(ctx.Writer, "event: %s\ndata: %s\n\n", eventType, data)
		flusher.Flush()

		// Check if client disconnected
		select {
		case <-ctx.Request.Context().Done():
			return
		default:
		}
	}
}

// GetChatHistory handles GET /api/v1/chat/agent/history
// @Summary Get chat history
// @Description Retrieve conversation history for a company
// @Tags chat
// @Produce json
// @Param company_id query string false "Company ID"
// @Param limit query int false "Number of messages to retrieve" default(50)
// @Success 200 {object} ChatHistoryResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /chat/agent/history [get]
func (c *Controller) GetChatHistory(ctx *gin.Context) {
	companyID := ctx.Query("company_id")
	limitStr := ctx.DefaultQuery("limit", "50")

	// If no company_id provided, use user_id
	if companyID == "" {
		userID, _ := ctx.Get("user_id")
		if uid, ok := userID.(string); ok {
			companyID = uid
		}
	}

	// Get history from database
	var messages []ChatMessageDTO
	limit := 50
	if _, err := fmt.Sscanf(limitStr, "%d", &limit); err == nil {
		if limit > 200 {
			limit = 200
		}
	}

	err := c.db.Table("chat_messages").
		Select("id, role, content, created_at").
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Limit(limit).
		Find(&messages).Error

	if err != nil {
		c.log.Errorf("Failed to fetch chat history: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch history"})
		return
	}

	// Reverse to show oldest first
	for i, j := 0, len(messages)-1; i < j; i, j = i+1, j-1 {
		messages[i], messages[j] = messages[j], messages[i]
	}

	ctx.JSON(http.StatusOK, ChatHistoryResponse{
		Messages: messages,
		Total:    len(messages),
	})
}

// GetAgentAuditLog handles GET /api/v1/chat/agent/audit
// @Summary Get agent audit log
// @Description Retrieve audit trail of agent actions
// @Tags chat
// @Produce json
// @Param company_id query string false "Company ID"
// @Param limit query int false "Number of entries to retrieve" default(100)
// @Success 200 {object} AuditLogResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /chat/agent/audit [get]
func (c *Controller) GetAgentAuditLog(ctx *gin.Context) {
	companyID := ctx.Query("company_id")
	limitStr := ctx.DefaultQuery("limit", "100")

	if companyID == "" {
		userID, _ := ctx.Get("user_id")
		if uid, ok := userID.(string); ok {
			companyID = uid
		}
	}

	var entries []AuditLogEntryDTO
	limit := 100
	if _, err := fmt.Sscanf(limitStr, "%d", &limit); err == nil {
		if limit > 500 {
			limit = 500
		}
	}

	err := c.db.Table("agent_audit_log").
		Select("id, agent_id, tool_name, approved, approval_reason, created_at").
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Limit(limit).
		Find(&entries).Error

	if err != nil {
		c.log.Errorf("Failed to fetch audit log: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch audit log"})
		return
	}

	ctx.JSON(http.StatusOK, AuditLogResponse{
		Entries: entries,
		Total:   len(entries),
	})
}

// Request/Response types

type SendAgentMessageRequest struct {
	CompanyID           string                 `json:"company_id,omitempty"`
	Message             string                 `json:"message" binding:"required"`
	AgentType           string                 `json:"agent_type,omitempty"`
	Context             map[string]interface{} `json:"context,omitempty"`
	ConversationHistory []ConversationMessage  `json:"conversation_history,omitempty"`
}

type ConversationMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type SendAgentMessageResponse struct {
	Response      string              `json:"response"`
	MessageID     string              `json:"message_id,omitempty"`
	AgentsUsed    []string            `json:"agents_used,omitempty"`
	TasksExecuted int                 `json:"tasks_executed,omitempty"`
	TokensUsed    int                 `json:"tokens_used,omitempty"`
	Metadata      *ResponseMetadata   `json:"metadata,omitempty"`
}

type ResponseMetadata struct {
	PrimaryAgent   string `json:"primary_agent,omitempty"`
	Complexity     string `json:"complexity,omitempty"`
	FastPath       bool   `json:"fast_path,omitempty"`
	ExecutionTime  int64  `json:"execution_time_ms,omitempty"`
}

type ChatHistoryResponse struct {
	Messages []ChatMessageDTO `json:"messages"`
	Total    int              `json:"total"`
}

type ChatMessageDTO struct {
	ID        string `json:"id"`
	Role      string `json:"role"`
	Content   string `json:"content"`
	CreatedAt string `json:"created_at"`
}

type AuditLogResponse struct {
	Entries []AuditLogEntryDTO `json:"entries"`
	Total   int                `json:"total"`
}

type AuditLogEntryDTO struct {
	ID             string `json:"id"`
	AgentID        string `json:"agent_id"`
	ToolName       string `json:"tool_name"`
	Approved       bool   `json:"approved"`
	ApprovalReason string `json:"approval_reason,omitempty"`
	CreatedAt      string `json:"created_at"`
}
