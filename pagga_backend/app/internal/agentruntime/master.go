package agentruntime

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// HubAgent is the central orchestrator — it receives user messages, reasons
// about what to do, delegates to specialist subagents via tool calls, and
// synthesizes results into a unified response.
type HubAgent struct {
	db       *gorm.DB
	executor *Executor
	claude   *ClaudeClient
	memory   *Memory
	registry *AgentRegistry
	config   HubConfig

	// Subagent tool definitions generated from the registry
	subagentTools []ToolDefinition
}

// NewHubAgent creates a new hub agent that delegates to subagents.
func NewHubAgent(db *gorm.DB, apiKey string) *HubAgent {
	registry := NewAgentRegistry()
	return &HubAgent{
		db:            db,
		executor:      NewExecutor(db, apiKey),
		claude:        NewClaudeClient(apiKey),
		memory:        NewMemory(db),
		registry:      registry,
		config:        DefaultHubConfig(),
		subagentTools: registry.BuildSubagentTools(),
	}
}

// HandleMessage is the hub agent's entry point. It receives the user's message,
// reasons about what to do, delegates to specialists, and returns a unified response.
func (h *HubAgent) HandleMessage(
	ctx context.Context,
	companyID, userID, message string,
	frontendContext map[string]interface{},
) (*HandleMessageResult, error) {
	startTime := time.Now()
	requestID := uuid.New().String()

	// Build the system prompt with company context
	systemPrompt := h.buildSystemPrompt(frontendContext)

	// Load chat history for multi-turn conversation
	chatLimit := 20
	history, err := h.memory.GetChatMessages(ctx, companyID, chatLimit)
	if err != nil {
		history = nil
	}

	// If DB history is empty, use frontend-supplied conversation history as fallback
	if len(history) <= 1 {
		if fh := extractConversationHistory(frontendContext); len(fh) > 0 {
			history = fh
		}
	}

	// Assemble non-chat context (wallets, transactions, institutional memory, knowledge base)
	contextText, err := h.memory.AssembleAgentContext(ctx, companyID, []MemoryScope{
		{Table: "company_wallet", Limit: 1, TokenCap: 500},
		{Table: "treasury_transactions", OrderBy: "created_at DESC", Limit: 20, TokenCap: 1000},
		{Table: "company_memory", Filters: []string{"shared"}, Limit: 10, TokenCap: 800},
		{Table: "knowledge_base", Limit: 5, TokenCap: 1500},
	}, message)
	if err != nil {
		contextText = ""
	}

	// Build messages from chat history
	messages := h.buildMessages(history, message, contextText)

	// Track subagent results for metadata
	var agentsUsed []string
	var allToolsCalled []string // tracks all tools called across all subagents (for post-hooks)
	totalTokens := 0
	delegationCount := 0

	// Tool-calling loop: Hub agent reasons and delegates
	for i := 0; i < h.config.MaxIterations; i++ {
		resp, toolCalls, tokens, err := h.claude.SendWithTools(
			ctx,
			systemPrompt,
			messages,
			h.subagentTools,
			1, // tool_choice: auto
			h.config.Model,
		)

		totalTokens += tokens

		if err != nil {
			return nil, fmt.Errorf("hub agent LLM call failed: %w", err)
		}

		// No tool calls — hub agent is done reasoning, extract final response
		if len(toolCalls) == 0 {
			response := extractText(resp.Content)
			return &HandleMessageResult{
				Response:        response,
				AgentsUsed:      agentsUsed,
				TasksExecuted:   delegationCount,
				PrimaryAgent:    "hub",
				Complexity:      h.classifyComplexity(delegationCount),
				FastPath:        false,
				ExecutionTimeMs: time.Since(startTime).Milliseconds(),
				TokensUsed:      totalTokens,
				ToolsExecuted:   allToolsCalled,
			}, nil
		}

		// Process delegate_to_* tool calls
		toolResults := []ToolResult{}
		for _, tc := range toolCalls {
			agentID := strings.TrimPrefix(tc.Name, "delegate_to_")

			// Extract task from tool input
			task, _ := tc.Input["task"].(string)
			extraContext, _ := tc.Input["context"].(string)
			if task == "" {
				task = message // Fallback to original message
			}

			// Add extra context to the task if provided
			if extraContext != "" {
				task = task + "\n\nAdditional context: " + extraContext
			}

			fmt.Printf("[hub] delegating to %s: %s\n", agentID, truncate(task, 100))

			// Execute the subagent
			subResult := h.executeSubagent(ctx, companyID, agentID, task, requestID, frontendContext)

			agentsUsed = append(agentsUsed, agentID)
			allToolsCalled = append(allToolsCalled, subResult.ToolsCalled...)
			delegationCount++
			totalTokens += subResult.TokensUsed

			// Return subagent result to the hub agent
			resultContent := subResult.Output
			if subResult.Status == StatusFailed {
				resultContent = fmt.Sprintf("ERROR: %s agent failed: %s", agentID, subResult.Error)
			}

			toolResults = append(toolResults, ToolResult{
				ToolUseID: tc.ID,
				Content:   resultContent,
				IsError:   subResult.Status == StatusFailed,
			})
		}

		// Add assistant message (with tool_use blocks) to conversation
		messages = append(messages, ClaudeMessage{
			Role:    "assistant",
			Content: resp.Content,
		})

		// Continue with tool results
		contResp, contToolCalls, contTokens, err := h.claude.ContinueWithToolResults(
			ctx,
			systemPrompt,
			messages,
			h.subagentTools,
			toolResults,
			h.config.Model,
		)

		totalTokens += contTokens

		if err != nil {
			return nil, fmt.Errorf("hub agent continuation failed: %w", err)
		}

		// No more tool calls — extract final synthesized response
		if len(contToolCalls) == 0 {
			response := extractText(contResp.Content)
			return &HandleMessageResult{
				Response:        response,
				AgentsUsed:      agentsUsed,
				TasksExecuted:   delegationCount,
				PrimaryAgent:    "hub",
				Complexity:      h.classifyComplexity(delegationCount),
				FastPath:        false,
				ExecutionTimeMs: time.Since(startTime).Milliseconds(),
				TokensUsed:      totalTokens,
				ToolsExecuted:   allToolsCalled,
			}, nil
		}

		// More tool calls — update messages for next iteration
		messages = append(messages, ClaudeMessage{
			Role:    "assistant",
			Content: contResp.Content,
		})
	}

	// Max iterations reached
	return &HandleMessageResult{
		Response:        "I've been working on this but it's taking longer than expected. Could you try simplifying your request?",
		AgentsUsed:      agentsUsed,
		TasksExecuted:   delegationCount,
		PrimaryAgent:    "hub",
		ExecutionTimeMs: time.Since(startTime).Milliseconds(),
		TokensUsed:      totalTokens,
		ToolsExecuted:   allToolsCalled,
	}, nil
}

// HandleMessageStream is the streaming variant of HandleMessage.
// It sends status events during delegation and streams the final synthesis response.
// The caller must NOT close the events channel — this method owns it.
func (h *HubAgent) HandleMessageStream(
	ctx context.Context,
	companyID, userID, message string,
	frontendContext map[string]interface{},
	events StreamChan,
) {
	defer close(events)

	requestID := uuid.New().String()

	// Send initial status
	events <- StreamEvent{Type: StreamEventStatus, StatusType: "thinking", Message: "Analyzing your request..."}

	// Build the system prompt with company context
	systemPrompt := h.buildSystemPrompt(frontendContext)

	// Load chat history from DB
	chatLimit := 20
	history, err := h.memory.GetChatMessages(ctx, companyID, chatLimit)
	if err != nil {
		history = nil
	}

	// If DB history is empty, use frontend-supplied conversation history as fallback
	if len(history) <= 1 {
		if fh := extractConversationHistory(frontendContext); len(fh) > 0 {
			history = fh
		}
	}

	// Assemble non-chat context
	contextText, err := h.memory.AssembleAgentContext(ctx, companyID, []MemoryScope{
		{Table: "company_wallet", Limit: 1, TokenCap: 500},
		{Table: "treasury_transactions", OrderBy: "created_at DESC", Limit: 20, TokenCap: 1000},
		{Table: "company_memory", Filters: []string{"shared"}, Limit: 10, TokenCap: 800},
		{Table: "knowledge_base", Limit: 5, TokenCap: 1500},
	}, message)
	if err != nil {
		contextText = ""
	}

	// Build messages from chat history
	messages := h.buildMessages(history, message, contextText)

	// Track subagent results for metadata
	var agentsUsed []string
	totalTokens := 0
	delegationCount := 0

	// Tool-calling loop with streaming
	for i := 0; i < h.config.MaxIterations; i++ {
		resp, toolCalls, tokens, err := h.claude.SendWithTools(
			ctx, systemPrompt, messages, h.subagentTools, 1, h.config.Model,
		)
		totalTokens += tokens

		if err != nil {
			events <- StreamEvent{Type: StreamEventError, Error: fmt.Sprintf("Hub agent failed: %v", err)}
			return
		}

		// No tool calls — this is the final response, stream it
		if len(toolCalls) == 0 {
			// If we already have a non-streaming response (direct answer with no delegation),
			// chunk the pre-built text into delta events
			responseText := extractText(resp.Content)
			h.sendTextAsDeltas(events, responseText)

			events <- StreamEvent{
				Type:       StreamEventDone,
				AgentsUsed: agentsUsed,
				TokensUsed: totalTokens,
			}
			return
		}

		// Process delegate_to_* tool calls
		toolResults := []ToolResult{}
		for _, tc := range toolCalls {
			agentID := strings.TrimPrefix(tc.Name, "delegate_to_")
			task, _ := tc.Input["task"].(string)
			extraContext, _ := tc.Input["context"].(string)
			if task == "" {
				task = message
			}
			if extraContext != "" {
				task = task + "\n\nAdditional context: " + extraContext
			}

			// Send delegation status
			events <- StreamEvent{
				Type:       StreamEventStatus,
				StatusType: "delegating",
				Agent:      agentID,
				Message:    fmt.Sprintf("Consulting %s agent...", agentID),
			}

			fmt.Printf("[hub-stream] delegating to %s: %s\n", agentID, truncate(task, 100))

			// Execute the subagent (non-streaming)
			subResult := h.executeSubagent(ctx, companyID, agentID, task, requestID, frontendContext)

			agentsUsed = append(agentsUsed, agentID)
			delegationCount++
			totalTokens += subResult.TokensUsed

			resultContent := subResult.Output
			if subResult.Status == StatusFailed {
				resultContent = fmt.Sprintf("ERROR: %s agent failed: %s", agentID, subResult.Error)
			}

			toolResults = append(toolResults, ToolResult{
				ToolUseID: tc.ID,
				Content:   resultContent,
				IsError:   subResult.Status == StatusFailed,
			})
		}

		// Add assistant message (with tool_use blocks) to conversation
		messages = append(messages, ClaudeMessage{Role: "assistant", Content: resp.Content})

		// Add tool results as user message
		toolResultContent := make([]interface{}, len(toolResults))
		for j, result := range toolResults {
			toolResultContent[j] = map[string]interface{}{
				"type":        "tool_result",
				"tool_use_id": result.ToolUseID,
				"content":     result.Content,
				"is_error":    result.IsError,
			}
		}
		messages = append(messages, ClaudeMessage{Role: "user", Content: toolResultContent})

		// Final synthesis — STREAM this call
		events <- StreamEvent{Type: StreamEventStatus, StatusType: "synthesizing", Message: "Preparing your response..."}

		synthReq := ClaudeRequest{
			Model:       resolveModel(h.config.Model),
			MaxTokens:   DefaultMaxTokens,
			Temperature: h.config.Temperature,
			System:      systemPrompt,
			Messages:    messages,
			Tools:       h.subagentTools,
		}

		synthResp, synthTokens, err := h.claude.StreamFinalResponse(ctx, synthReq, events)
		totalTokens += synthTokens

		if err != nil {
			events <- StreamEvent{Type: StreamEventError, Error: fmt.Sprintf("Synthesis failed: %v", err)}
			return
		}

		// Check if the streamed response wants more tool calls (edge case)
		synthToolCalls := extractToolCalls(synthResp.Content)
		if len(synthToolCalls) == 0 {
			// Done — final response was streamed via deltas
			events <- StreamEvent{
				Type:       StreamEventDone,
				AgentsUsed: agentsUsed,
				TokensUsed: totalTokens,
			}
			return
		}

		// Unexpected: streamed response wants more tools. Continue the loop.
		messages = append(messages, ClaudeMessage{Role: "assistant", Content: synthResp.Content})
		// The next iteration will process these tool calls
		// We need to manually handle them since SendWithTools wasn't used
		// Rewrite resp/toolCalls so the next iteration processes them properly
		// Actually, just let the for loop continue with a fresh SendWithTools call
	}

	// Max iterations reached
	events <- StreamEvent{
		Type:       StreamEventDone,
		AgentsUsed: agentsUsed,
		TokensUsed: totalTokens,
	}
}

// sendTextAsDeltas chunks a pre-built text into delta events (~80 char chunks).
func (h *HubAgent) sendTextAsDeltas(events StreamChan, text string) {
	chunkSize := 80
	for i := 0; i < len(text); i += chunkSize {
		end := i + chunkSize
		if end > len(text) {
			end = len(text)
		}
		events <- StreamEvent{Type: StreamEventDelta, Text: text[i:end]}
	}
}

// executeSubagent runs a specialist agent and returns the result.
func (h *HubAgent) executeSubagent(
	ctx context.Context,
	companyID, agentID, task, requestID string,
	frontendContext map[string]interface{},
) SubagentResult {
	startTime := time.Now()

	step := TaskStep{
		StepID:    fmt.Sprintf("hub-%s-%s", agentID, requestID[:8]),
		AgentID:   agentID,
		Action:    "chat",
		Input:     map[string]interface{}{"message": task},
		DependsOn: []string{},
		Blocking:  false,
		Priority:  1,
	}

	result := h.executor.ExecuteAgent(ctx, companyID, step, frontendContext)

	subResult := SubagentResult{
		AgentID:    agentID,
		TokensUsed: result.TokensUsed,
		DurationMs: time.Since(startTime).Milliseconds(),
		Status:     result.Status,
	}

	// Extract response text
	if response, ok := result.Output["response"].(string); ok {
		subResult.Output = response
	} else {
		outputJSON, _ := json.Marshal(result.Output)
		subResult.Output = string(outputJSON)
	}

	// Extract tool names from audit trail
	for _, audit := range result.AuditTrail {
		subResult.ToolsCalled = append(subResult.ToolsCalled, audit.ToolName)
	}

	if result.Status == StatusFailed {
		subResult.Error = result.Error
	}

	// Persist the subagent execution
	plan := &TaskPlan{
		RequestID:   requestID,
		CompanyID:   companyID,
		UserMessage: task,
		Classification: Classification{
			Primary:    IntentComposite,
			Complexity: ComplexitySingle,
			Confidence: 1.0,
		},
		Steps: []TaskStep{step},
	}
	h.persistExecution(ctx, plan, []TaskResult{result})

	return subResult
}

// buildSystemPrompt assembles the full system prompt with frontend context.
func (h *HubAgent) buildSystemPrompt(frontendContext map[string]interface{}) string {
	prompt := HubAgentSystemPrompt

	if len(frontendContext) > 0 {
		contextBlock := formatFrontendContext(frontendContext)
		if contextBlock != "" {
			prompt += "\n\n---\n\n## Live Context\n\n" +
				"Below is the authenticated user's company data. Use this data directly. " +
				"NEVER ask for company ID, company name, or any identifier.\n\n" +
				contextBlock
		}
	}

	return prompt
}

// buildMessages constructs the message list from chat history.
func (h *HubAgent) buildMessages(
	history []ChatMessageRecord,
	currentMessage string,
	contextText string,
) []ClaudeMessage {
	if len(history) == 0 {
		content := currentMessage
		if contextText != "" {
			content = "## Company Context\n" + contextText + "\n\n---\n\n" + content
		}
		return []ClaudeMessage{{
			Role:    "user",
			Content: []interface{}{map[string]string{"type": "text", "text": content}},
		}}
	}

	// Sanitize history (merge consecutive same-role messages)
	history = sanitizeChatHistory(history)

	// Find first user message
	startIdx := 0
	for startIdx < len(history) && history[startIdx].Role != "user" {
		startIdx++
	}
	if startIdx >= len(history) {
		content := currentMessage
		if contextText != "" {
			content = "## Company Context\n" + contextText + "\n\n---\n\n" + content
		}
		return []ClaudeMessage{{
			Role:    "user",
			Content: []interface{}{map[string]string{"type": "text", "text": content}},
		}}
	}

	var messages []ClaudeMessage

	// First user message: prepend context
	firstContent := history[startIdx].Content
	if contextText != "" {
		firstContent = "## Company Context\n" + contextText + "\n\n---\n\n" + firstContent
	}
	messages = append(messages, ClaudeMessage{
		Role:    "user",
		Content: []interface{}{map[string]string{"type": "text", "text": firstContent}},
	})

	// Rest of history
	for i := startIdx + 1; i < len(history); i++ {
		role := history[i].Role
		if role != "user" && role != "assistant" {
			continue
		}
		messages = append(messages, ClaudeMessage{
			Role:    role,
			Content: []interface{}{map[string]string{"type": "text", "text": history[i].Content}},
		})
	}

	// Ensure the last message is the current user message
	// (it may already be in history if it was saved before calling HandleMessage)
	lastMsg := ""
	if len(messages) > 0 {
		textBlocks := messages[len(messages)-1].Content
		if len(textBlocks) > 0 {
			if textMap, ok := textBlocks[0].(map[string]string); ok {
				lastMsg = textMap["text"]
			}
		}
	}
	if lastMsg != currentMessage {
		// If the last message in history isn't the current message, append it
		if len(messages) > 0 && messages[len(messages)-1].Role == "assistant" {
			messages = append(messages, ClaudeMessage{
				Role:    "user",
				Content: []interface{}{map[string]string{"type": "text", "text": currentMessage}},
			})
		}
	}

	return messages
}

// classifyComplexity returns complexity label based on delegation count.
func (h *HubAgent) classifyComplexity(delegations int) string {
	switch {
	case delegations == 0:
		return "direct" // Hub answered directly
	case delegations == 1:
		return string(ComplexitySingle)
	case delegations == 2:
		return string(ComplexityTwoAgent)
	default:
		return string(ComplexityMulti)
	}
}

// persistExecution saves execution data to the database (mirrors Router.persistExecution).
func (h *HubAgent) persistExecution(ctx context.Context, plan *TaskPlan, results []TaskResult) {
	for i, step := range plan.Steps {
		if i >= len(results) {
			break
		}

		result := results[i]
		inputJSON, _ := json.Marshal(step.Input)
		outputJSON, _ := json.Marshal(result.Output)
		depsJSON, _ := json.Marshal(step.DependsOn)

		var completedAt *time.Time
		if result.Status == StatusCompleted || result.Status == StatusFailed {
			now := time.Now()
			completedAt = &now
		}

		h.db.WithContext(ctx).Exec(`
			INSERT INTO agent_runtime_tasks (
				id, company_id, request_id, agent_id, action, input, depends_on, blocking, priority,
				status, output, error, tokens_used, duration_ms, created_at, completed_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)
		`, step.StepID, plan.CompanyID, plan.RequestID, step.AgentID, step.Action, inputJSON,
			depsJSON, step.Blocking, step.Priority, result.Status, outputJSON,
			result.Error, result.TokensUsed, result.DurationMs, completedAt)

		for _, audit := range result.AuditTrail {
			paramsJSON, _ := json.Marshal(audit.Parameters)
			resultJSON, _ := json.Marshal(audit.Result)
			h.db.WithContext(ctx).Exec(`
				INSERT INTO agent_audit_log (
					id, company_id, task_id, agent_id, tool_name, parameters, result, approved, approval_reason, created_at
				) VALUES (gen_random_uuid(), ?, ?, ?, ?, ?, ?, ?, ?, ?)
			`, plan.CompanyID, step.StepID, step.AgentID, audit.ToolName, paramsJSON, resultJSON,
				audit.Approved, audit.Reason, audit.Timestamp)
		}
	}
}

// extractConversationHistory reads frontend-supplied conversation history
// from the frontendContext map. Used as a fallback when DB history is empty.
func extractConversationHistory(frontendContext map[string]interface{}) []ChatMessageRecord {
	raw, ok := frontendContext["conversation_history"]
	if !ok {
		return nil
	}

	items, ok := raw.([]interface{})
	if !ok {
		return nil
	}

	var records []ChatMessageRecord
	for _, item := range items {
		m, ok := item.(map[string]interface{})
		if !ok {
			continue
		}
		role, _ := m["role"].(string)
		content, _ := m["content"].(string)
		if role != "" && content != "" {
			records = append(records, ChatMessageRecord{Role: role, Content: content})
		}
	}
	return records
}

// truncate shortens a string to maxLen with ellipsis.
func truncate(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}
	return s[:maxLen] + "..."
}
