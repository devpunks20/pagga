package controller

import (
	"net/http"

	"pagga_backend/app/internal/agentruntime"

	"github.com/gin-gonic/gin"
)

// AgentsAPIController handles direct agent access endpoints.
// These allow humans (department directors, power users) and other agents
// to bypass the hub and talk to specialist agents directly.
type AgentsAPIController struct {
	runtime *agentruntime.Router
}

// NewAgentsAPIController creates a new agents API controller.
func NewAgentsAPIController(runtime *agentruntime.Router) *AgentsAPIController {
	return &AgentsAPIController{runtime: runtime}
}

// ListRuntimeAgents handles GET /agent-runtime/agents
// Returns all available specialist agents with their capabilities.
func (c *AgentsAPIController) ListRuntimeAgents(ctx *gin.Context) {
	registry := c.runtime.GetRegistry()
	infos := registry.ListAgentInfos()

	ctx.JSON(http.StatusOK, gin.H{
		"agents": infos,
		"total":  len(infos),
	})
}

// GetRuntimeAgent handles GET /agent-runtime/agents/:agent_id
// Returns detailed info about a specific agent.
func (c *AgentsAPIController) GetRuntimeAgent(ctx *gin.Context) {
	agentID := ctx.Param("agent_id")

	registry := c.runtime.GetRegistry()
	spec, exists := registry.Get(agentID)
	if !exists {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "Agent not found: " + agentID})
		return
	}

	// Build tool list
	var tools []gin.H
	for _, tool := range spec.Tools {
		tools = append(tools, gin.H{
			"name":        tool.Name,
			"description": tool.Description,
		})
	}

	ctx.JSON(http.StatusOK, gin.H{
		"id":        spec.ID,
		"name":      spec.Name,
		"model":     spec.Model,
		"tools":     tools,
		"max_tokens": spec.MaxTokens,
	})
}

// DirectAgentMessage handles POST /agent-runtime/agents/:agent_id/message
// Sends a message directly to a specific agent, bypassing the hub.
func (c *AgentsAPIController) DirectAgentMessage(ctx *gin.Context) {
	agentID := ctx.Param("agent_id")

	var req struct {
		Message   string                 `json:"message" binding:"required"`
		CompanyID string                 `json:"company_id,omitempty"`
		Context   map[string]interface{} `json:"context,omitempty"`
	}

	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body"})
		return
	}

	// Get user ID from JWT
	userID, exists := ctx.Get("user_id")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}
	userIDStr, _ := userID.(string)

	companyID := req.CompanyID
	if companyID == "" {
		companyID = userIDStr
	}

	// Verify agent exists
	registry := c.runtime.GetRegistry()
	_, agentExists := registry.Get(agentID)
	if !agentExists {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "Agent not found: " + agentID})
		return
	}

	// Execute the agent directly via the executor
	executor := c.runtime.GetExecutor()
	step := agentruntime.TaskStep{
		StepID:    "direct-" + agentID,
		AgentID:   agentID,
		Action:    "chat",
		Input:     map[string]interface{}{"message": req.Message},
		DependsOn: []string{},
		Blocking:  false,
		Priority:  1,
	}

	result := executor.ExecuteAgent(ctx, companyID, step, req.Context)

	response := ""
	if resp, ok := result.Output["response"].(string); ok {
		response = resp
	}

	// Extract tool names from audit trail
	var toolsUsed []string
	for _, audit := range result.AuditTrail {
		toolsUsed = append(toolsUsed, audit.ToolName)
	}

	statusCode := http.StatusOK
	errorMsg := ""
	if result.Status == agentruntime.StatusFailed {
		statusCode = http.StatusInternalServerError
		// Include error message from result
		if result.Error != "" {
			errorMsg = result.Error
		} else if response == "" {
			errorMsg = "Agent execution failed"
		}
	}

	responseBody := gin.H{
		"response":    response,
		"agent_id":    agentID,
		"status":      string(result.Status),
		"tools_used":  toolsUsed,
		"tokens_used": result.TokensUsed,
		"duration_ms": result.DurationMs,
	}

	if errorMsg != "" {
		responseBody["error"] = errorMsg
	}

	ctx.JSON(statusCode, responseBody)
}
