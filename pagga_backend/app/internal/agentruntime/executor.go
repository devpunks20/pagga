package agentruntime

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"

	"pagga_backend/app/internal/models"

	"gorm.io/gorm"
)

// Executor runs the dependency graph of tasks
type Executor struct {
	db            *gorm.DB
	claude        *ClaudeClient
	registry      *AgentRegistry
	tools         *ToolRegistry
	guardrails    *Guardrails
	memory        *Memory
}

// NewExecutor creates a new executor
func NewExecutor(db *gorm.DB, apiKey string) *Executor {
	return &Executor{
		db:         db,
		claude:     NewClaudeClient(apiKey),
		registry:   NewAgentRegistry(),
		tools:      NewToolRegistry(db),
		guardrails: NewGuardrails(db),
		memory:     NewMemory(db),
	}
}

// GetGuardrails returns the guardrails instance for external use (e.g., feedback controller).
func (e *Executor) GetGuardrails() *Guardrails {
	return e.guardrails
}

// ExecutePlan runs a complete task plan with dependency management
func (e *Executor) ExecutePlan(ctx context.Context, plan *TaskPlan) ([]TaskResult, error) {
	results := make([]TaskResult, len(plan.Steps))
	resultMap := make(map[string]TaskResult)
	cancelledSteps := make(map[string]bool)

	// Group steps by priority
	priorityGroups := e.groupByPriority(plan.Steps)

	// Execute each priority group in order
	for _, priority := range priorityGroups {
		steps := e.getStepsAtPriority(plan.Steps, priority)

		// Filter out cancelled steps
		var activeSteps []TaskStep
		for _, step := range steps {
			if !cancelledSteps[step.StepID] {
				activeSteps = append(activeSteps, step)
			}
		}

		if len(activeSteps) == 0 {
			continue
		}

		// Check dependencies for each step
		var readySteps []TaskStep
		for _, step := range activeSteps {
			if e.dependenciesMet(step, resultMap) {
				readySteps = append(readySteps, step)
			}
		}

		// Execute ready steps in parallel
		stepResults := e.executeParallel(ctx, plan.CompanyID, readySteps, plan.FrontendContext)

		// Process results
		for i, step := range readySteps {
			result := stepResults[i]
			resultMap[step.StepID] = result

			// If blocking step failed, cascade cancel dependents
			if step.Blocking && result.Status == StatusFailed {
				dependents := e.findDependents(plan.Steps, step.StepID)
				for _, depID := range dependents {
					cancelledSteps[depID] = true
				}
			}

			// Store in results array
			for j := range plan.Steps {
				if plan.Steps[j].StepID == step.StepID {
					results[j] = result
					break
				}
			}
		}
	}

	// Fill in cancelled steps
	for i, step := range plan.Steps {
		if cancelledSteps[step.StepID] {
			results[i] = TaskResult{
				StepID:  step.StepID,
				AgentID: step.AgentID,
				Action:  step.Action,
				Status:  StatusBlocked,
				Error:   "Cancelled due to blocking dependency failure",
			}
		}
	}

	return results, nil
}

// ExecuteAgent runs a single agent task with tool calling loop.
// frontendContext carries rich data from the frontend (wallets, partners, company info)
// that gets injected into the agent's system prompt so it doesn't ask for known information.
func (e *Executor) ExecuteAgent(
	ctx context.Context,
	companyID string,
	step TaskStep,
	frontendContext map[string]interface{},
) TaskResult {

	startTime := time.Now()
	result := TaskResult{
		StepID:     step.StepID,
		AgentID:    step.AgentID,
		Action:     step.Action,
		Status:     StatusRunning,
		Output:     make(map[string]interface{}),
		AuditTrail: []AuditEntry{},
	}

	// Get agent spec
	spec, exists := e.registry.Get(step.AgentID)
	if !exists {
		result.Status = StatusFailed
		result.Error = fmt.Sprintf("Unknown agent: %s", step.AgentID)
		return result
	}

	// Check and deduct agent budget before execution
	agentCost := getAgentCost(step.AgentID, spec.Model)
	if !e.checkAndDeductBudget(ctx, companyID, step.AgentID, agentCost) {
		result.Status = StatusFailed
		result.Error = fmt.Sprintf("Agent %s has exceeded its budget for this period", step.AgentID)
		return result
	}

	// Try to load DB prompt and context hint for this agent
	dbContextHint := e.loadDBContextHint(ctx, step.AgentID)

	// Inject frontend context into the system prompt
	if len(frontendContext) > 0 {
		contextBlock := formatFrontendContext(frontendContext)
		if contextBlock != "" {
			hint := dbContextHint
			if hint == "" {
				hint = "Below is the authenticated user's company data. This is THEIR company — you already know who they are. Use this data directly. NEVER ask for company ID, company name, or any identifier."
			}
			spec.SystemPrompt = spec.SystemPrompt + "\n\n---\n\n## Live Context\n\n" + hint + "\n\n" + contextBlock
		}
	}

	// Assemble non-chat context (wallet, transactions, entities, knowledge base)
	nonChatScopes := filterOutChatScopes(spec.MemoryScopes)
	userQuery := ""
	if msg, ok := step.Input["message"].(string); ok {
		userQuery = msg
	}
	contextText, err := e.memory.AssembleAgentContext(ctx, companyID, nonChatScopes, userQuery)
	if err != nil {
		contextText = ""
	}

	// Get chat history limit from chat scope (default 15)
	chatLimit := 15
	for _, s := range spec.MemoryScopes {
		if s.Table == "chat_messages" && s.Limit > 0 {
			chatLimit = s.Limit
		}
	}

	// Add company_id to input for tools
	step.Input["company_id"] = companyID

	// Build messages: multi-turn from history when available, single message otherwise
	messages := e.buildAgentMessages(ctx, companyID, step, contextText, chatLimit)

	totalTokens := 0

	maxIter := spec.MaxIterations
	if maxIter <= 0 {
		maxIter = 5
	}
	for i := 0; i < maxIter; i++ {
		resp, toolCalls, tokens, err := e.claude.SendWithTools(
			ctx,
			spec.SystemPrompt,
			messages,
			spec.Tools,
			1,
			spec.Model,
		)

		totalTokens += tokens

		if err != nil {
			result.Status = StatusFailed
			result.Error = fmt.Sprintf("LLM call failed: %v", err)
			result.TokensUsed = totalTokens
			return result
		}

		// If no tool calls, we're done
		if len(toolCalls) == 0 {
			text := extractText(resp.Content)
			result.Output["response"] = text
			result.Status = StatusCompleted
			result.TokensUsed = totalTokens
			result.DurationMs = time.Since(startTime).Milliseconds()
			return result
		}

		// Process tool calls
		toolResults := []ToolResult{}
		for _, tc := range toolCalls {
			// Inject company_id into every tool input so tools can scope to the right company.
			// Claude doesn't include it in tool_use blocks (it's not in schemas),
			// so we add it here before execution.
			if tc.Input == nil {
				tc.Input = make(map[string]interface{})
			}
			tc.Input["company_id"] = companyID

			// Check guardrails
			decision := e.guardrails.Check(ctx, companyID, step.AgentID, tc.Name, tc.Input)

			audit := AuditEntry{
				ToolName:   tc.Name,
				Parameters: tc.Input,
				Approved:   decision.Approved,
				Reason:     decision.Reason,
				Timestamp:  time.Now(),
			}

			if !decision.Approved {
				// Denied or needs approval
				if decision.Level == "hard" {
					// Hard denial - add error to conversation
					toolResults = append(toolResults, ToolResult{
						ToolUseID: tc.ID,
						Content:   fmt.Sprintf("ERROR: %s", decision.Reason),
						IsError:   true,
					})
					audit.Result = map[string]interface{}{"error": decision.Reason}
					result.AuditTrail = append(result.AuditTrail, audit)
					continue
				} else {
					// Needs approval - stop execution
					result.Status = StatusNeedsApproval
					result.Output["approval_required"] = map[string]interface{}{
						"tool":       tc.Name,
						"parameters": tc.Input,
						"reason":     decision.Reason,
					}
					result.TokensUsed = totalTokens
					result.AuditTrail = append(result.AuditTrail, audit)
					return result
				}
			}

			// Execute tool
			toolOutput, err := e.tools.Execute(ctx, tc.Name, tc.Input)
			if err != nil {
				toolResults = append(toolResults, ToolResult{
					ToolUseID: tc.ID,
					Content:   fmt.Sprintf("Tool execution error: %v", err),
					IsError:   true,
				})
				audit.Result = map[string]interface{}{"error": err.Error()}
			} else {
				toolResults = append(toolResults, ToolResult{
					ToolUseID: tc.ID,
					Content:   toolOutput,
					IsError:   false,
				})
				audit.Result = toolOutput
			}

			result.AuditTrail = append(result.AuditTrail, audit)
		}

		// Add assistant message with tool uses to conversation
		messages = append(messages, ClaudeMessage{
			Role:    "assistant",
			Content: resp.Content,
		})

		// Continue with tool results
		contResp, contToolCalls, contTokens, err := e.claude.ContinueWithToolResults(
			ctx,
			spec.SystemPrompt,
			messages,
			spec.Tools,
			toolResults,
			spec.Model,
		)

		totalTokens += contTokens

		if err != nil {
			result.Status = StatusFailed
			result.Error = fmt.Sprintf("Continuation failed: %v", err)
			result.TokensUsed = totalTokens
			return result
		}

		// If no more tool calls after continuation, extract final response
		if len(contToolCalls) == 0 {
			text := extractText(contResp.Content)
			result.Output["response"] = text
			result.Status = StatusCompleted
			result.TokensUsed = totalTokens
			result.DurationMs = time.Since(startTime).Milliseconds()
			return result
		}

		// Update messages for next iteration
		messages = append(messages, ClaudeMessage{
			Role:    "assistant",
			Content: contResp.Content,
		})
	}

	// Max iterations reached
	result.Status = StatusFailed
	result.Error = fmt.Sprintf("Max tool calling iterations (%d) reached", maxIter)
	result.TokensUsed = totalTokens
	result.DurationMs = time.Since(startTime).Milliseconds()

	return result
}

// buildAgentMessages constructs the message list for a Claude API call.
// When chat history exists, it builds proper multi-turn messages so the agent
// "experiences" the conversation rather than reading a text summary.
func (e *Executor) buildAgentMessages(
	ctx context.Context,
	companyID string,
	step TaskStep,
	contextText string,
	chatLimit int,
) []ClaudeMessage {
	history, err := e.memory.GetChatMessages(ctx, companyID, chatLimit)
	if err != nil || len(history) == 0 {
		return []ClaudeMessage{{
			Role:    "user",
			Content: []interface{}{map[string]string{"type": "text", "text": e.buildFallbackMessage(step, contextText)}},
		}}
	}

	// Sanitize: ensure messages alternate user/assistant, merge consecutive same-role
	history = sanitizeChatHistory(history)

	// Find the first user message (Claude requires starting with "user")
	startIdx := 0
	for startIdx < len(history) && history[startIdx].Role != "user" {
		startIdx++
	}
	if startIdx >= len(history) {
		return []ClaudeMessage{{
			Role:    "user",
			Content: []interface{}{map[string]string{"type": "text", "text": e.buildFallbackMessage(step, contextText)}},
		}}
	}

	var messages []ClaudeMessage

	// First user message: prepend non-chat context if available
	firstContent := history[startIdx].Content
	if contextText != "" {
		firstContent = "## Company Context\n" + contextText + "\n\n---\n\n" + firstContent
	}
	messages = append(messages, ClaudeMessage{
		Role:    "user",
		Content: []interface{}{map[string]string{"type": "text", "text": firstContent}},
	})

	// Remaining messages from history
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

	// For non-chat actions (tool-specific), append an explicit directive if last message is assistant
	if step.Action != "chat" && step.Action != "generate_document" {
		if len(messages) > 0 && messages[len(messages)-1].Role == "assistant" {
			directive := fmt.Sprintf("Please execute: %s", step.Action)
			for k, v := range step.Input {
				if k != "company_id" {
					directive += fmt.Sprintf("\n- %s: %v", k, v)
				}
			}
			messages = append(messages, ClaudeMessage{
				Role:    "user",
				Content: []interface{}{map[string]string{"type": "text", "text": directive}},
			})
		}
	}

	return messages
}

// buildFallbackMessage builds the legacy single-message format (used when no history exists)
func (e *Executor) buildFallbackMessage(step TaskStep, context string) string {
	message := ""
	if context != "" {
		message += "## Context\n" + context + "\n\n"
	}
	message += fmt.Sprintf("## Task\nAction: %s\n", step.Action)
	if len(step.Input) > 0 {
		message += "Parameters:\n"
		for k, v := range step.Input {
			if k != "company_id" {
				message += fmt.Sprintf("- %s: %v\n", k, v)
			}
		}
	}
	return message
}

// filterOutChatScopes returns memory scopes that are NOT chat history
func filterOutChatScopes(scopes []MemoryScope) []MemoryScope {
	var result []MemoryScope
	for _, s := range scopes {
		if s.Table != "chat_messages" {
			result = append(result, s)
		}
	}
	return result
}

// sanitizeChatHistory merges consecutive same-role messages so Claude API doesn't reject
func sanitizeChatHistory(history []ChatMessageRecord) []ChatMessageRecord {
	if len(history) == 0 {
		return history
	}
	result := []ChatMessageRecord{history[0]}
	for i := 1; i < len(history); i++ {
		last := &result[len(result)-1]
		if history[i].Role == last.Role {
			// Merge: append content separated by a newline
			last.Content += "\n\n" + history[i].Content
		} else {
			result = append(result, history[i])
		}
	}
	return result
}

// groupByPriority extracts unique priority levels
func (e *Executor) groupByPriority(steps []TaskStep) []int {
	prioritySet := make(map[int]bool)
	for _, step := range steps {
		prioritySet[step.Priority] = true
	}

	priorities := make([]int, 0, len(prioritySet))
	for p := range prioritySet {
		priorities = append(priorities, p)
	}

	sort.Ints(priorities)
	return priorities
}

// getStepsAtPriority filters steps by priority
func (e *Executor) getStepsAtPriority(steps []TaskStep, priority int) []TaskStep {
	var result []TaskStep
	for _, step := range steps {
		if step.Priority == priority {
			result = append(result, step)
		}
	}
	return result
}

// dependenciesMet checks if all dependencies are completed
func (e *Executor) dependenciesMet(step TaskStep, resultMap map[string]TaskResult) bool {
	for _, depID := range step.DependsOn {
		depResult, exists := resultMap[depID]
		if !exists || depResult.Status != StatusCompleted {
			return false
		}
	}
	return true
}

// findDependents finds all steps that transitively depend on a given step
func (e *Executor) findDependents(steps []TaskStep, stepID string) []string {
	dependents := []string{}
	visited := make(map[string]bool)

	var findDeps func(string)
	findDeps = func(id string) {
		for _, step := range steps {
			if visited[step.StepID] {
				continue
			}
			for _, dep := range step.DependsOn {
				if dep == id {
					visited[step.StepID] = true
					dependents = append(dependents, step.StepID)
					findDeps(step.StepID) // Recursive
					break
				}
			}
		}
	}

	findDeps(stepID)
	return dependents
}

// executeParallel runs multiple steps concurrently
func (e *Executor) executeParallel(ctx context.Context, companyID string, steps []TaskStep, frontendContext map[string]interface{}) []TaskResult {
	results := make([]TaskResult, len(steps))
	var wg sync.WaitGroup

	for i, step := range steps {
		wg.Add(1)
		go func(idx int, s TaskStep) {
			defer wg.Done()
			results[idx] = e.ExecuteAgent(ctx, companyID, s, frontendContext)
		}(i, step)
	}

	wg.Wait()
	return results
}

// loadDBContextHint loads the context_hint from the agent_prompts table for a given agent.
// Returns the hint string or empty if not found.
func (e *Executor) loadDBContextHint(ctx context.Context, agentID string) string {
	var prompt models.AgentPrompt
	err := e.db.WithContext(ctx).
		Where("agent_id = ? AND is_active = ?", agentID, true).
		First(&prompt).Error
	if err != nil {
		return ""
	}
	return prompt.ContextHint
}

// formatFrontendContext converts the frontend context map into a structured text block
// that gets injected into the agent's system prompt.
func formatFrontendContext(ctx map[string]interface{}) string {
	if ctx == nil || len(ctx) == 0 {
		return ""
	}

	var parts []string

	// Company info
	if company, ok := ctx["company"].(map[string]interface{}); ok {
		if name, ok := company["name"].(string); ok && name != "" {
			line := "**Company:** " + name
			if legalName, ok := company["legal_name"].(string); ok && legalName != "" && legalName != name {
				line += " (Legal: " + legalName + ")"
			}
			if state, ok := company["state"].(string); ok && state != "" {
				line += ", " + state
			}
			if country, ok := company["country"].(string); ok && country != "" {
				line += ", " + country
			}
			parts = append(parts, line)
		}
	}

	// Wallets
	if wallets, ok := ctx["wallets"].([]interface{}); ok && len(wallets) > 0 {
		var walletLines []string
		for _, w := range wallets {
			wallet, ok := w.(map[string]interface{})
			if !ok {
				continue
			}
			addr, _ := wallet["address"].(string)
			network, _ := wallet["network"].(string)
			if addr == "" {
				continue
			}
			line := fmt.Sprintf("  - %s: `%s`", network, addr)

			// Add token balances if available
			if balances, ok := wallet["balances"].([]interface{}); ok {
				var balParts []string
				for _, b := range balances {
					bal, ok := b.(map[string]interface{})
					if !ok {
						continue
					}
					symbol, _ := bal["symbol"].(string)
					amount, _ := bal["amount"].(float64)
					if symbol != "" {
						balParts = append(balParts, fmt.Sprintf("%.4f %s", amount, symbol))
					}
				}
				if len(balParts) > 0 {
					line += " (" + strings.Join(balParts, ", ") + ")"
				}
			}
			walletLines = append(walletLines, line)
		}
		if len(walletLines) > 0 {
			parts = append(parts, "**Connected Wallets:**\n"+strings.Join(walletLines, "\n"))
		}
	}

	// Total balance
	if totalBalance, ok := ctx["total_balance_usd"].(float64); ok && totalBalance > 0 {
		parts = append(parts, fmt.Sprintf("**Total Treasury Balance:** $%.2f USD", totalBalance))
	}

	// Partners
	if partners, ok := ctx["partners"].([]interface{}); ok && len(partners) > 0 {
		var partnerLines []string
		for _, p := range partners {
			partner, ok := p.(map[string]interface{})
			if !ok {
				continue
			}
			name, _ := partner["name"].(string)
			email, _ := partner["email"].(string)
			if name == "" {
				continue
			}
			line := "  - " + name
			if email != "" {
				line += " (" + email + ")"
			}
			if wallet, ok := partner["wallet_address"].(string); ok && wallet != "" {
				line += " — wallet: `" + wallet + "`"
			}
			partnerLines = append(partnerLines, line)
		}
		if len(partnerLines) > 0 {
			parts = append(parts, "**Known Partners:**\n"+strings.Join(partnerLines, "\n"))
		}
	}

	// Recent transactions
	if txns, ok := ctx["recent_transactions"].([]interface{}); ok && len(txns) > 0 {
		var txnLines []string
		for i, t := range txns {
			if i >= 5 {
				break // Limit to 5 most recent
			}
			txn, ok := t.(map[string]interface{})
			if !ok {
				continue
			}
			txType, _ := txn["type"].(string)
			amount, _ := txn["amount"].(float64)
			token, _ := txn["token"].(string)
			desc, _ := txn["description"].(string)
			line := fmt.Sprintf("  - %s %.2f %s", txType, amount, token)
			if desc != "" {
				line += " — " + desc
			}
			txnLines = append(txnLines, line)
		}
		if len(txnLines) > 0 {
			parts = append(parts, "**Recent Transactions:**\n"+strings.Join(txnLines, "\n"))
		}
	}

	if len(parts) == 0 {
		return ""
	}

	return strings.Join(parts, "\n\n")
}

// ── Agent Budget Management ─────────────────────────────────────────────────

// getAgentCost returns the estimated cost per agent execution in USDC
func getAgentCost(agentID, model string) float64 {
	baseCost := map[string]float64{
		"cfo":          0.25, // Uses Opus — more expensive
		"legal":        0.10,
		"compliance":   0.08,
		"payroll":      0.05,
		"formation":    0.10,
		"intelligence": 0.05,
		"internal_cfo": 0.03,
	}
	cost, ok := baseCost[agentID]
	if !ok {
		cost = 0.05 // default
	}
	if strings.Contains(model, "opus") {
		cost = 0.25
	}
	return cost
}

// checkAndDeductBudget atomically checks and deducts from the agent's budget.
// Auto-creates a budget with $100 default on first use.
func (e *Executor) checkAndDeductBudget(ctx context.Context, companyID, agentID string, cost float64) bool {
	// Try atomic deduction first
	result := e.db.WithContext(ctx).Exec(`
		UPDATE agent_budgets
		SET spent_usdc = spent_usdc + ?, updated_at = NOW()
		WHERE company_id = ? AND agent_id = ? AND (budget_usdc - spent_usdc) >= ?
	`, cost, companyID, agentID, cost)

	if result.RowsAffected > 0 {
		return true
	}

	// No budget row exists — auto-create with default $100 budget (spent starts at 0)
	e.db.WithContext(ctx).Exec(`
		INSERT INTO agent_budgets (id, company_id, agent_id, budget_usdc, spent_usdc, period, period_start, updated_at)
		VALUES (gen_random_uuid(), ?, ?, 100.00, 0, 'monthly', NOW(), NOW())
		ON CONFLICT (company_id, agent_id) DO NOTHING
	`, companyID, agentID)

	// Retry the deduction now that the row exists
	retryResult := e.db.WithContext(ctx).Exec(`
		UPDATE agent_budgets
		SET spent_usdc = spent_usdc + ?, updated_at = NOW()
		WHERE company_id = ? AND agent_id = ? AND (budget_usdc - spent_usdc) >= ?
	`, cost, companyID, agentID, cost)

	return retryResult.RowsAffected > 0
}

// RecordAgentPayment records an inter-agent payment event
func (e *Executor) RecordAgentPayment(companyID, fromAgent, toAgent string, amount float64, reason, requestID string) {
	e.db.Exec(`
		INSERT INTO agent_payments (id, company_id, from_agent, to_agent, amount_usdc, reason, request_id, created_at)
		VALUES (gen_random_uuid(), ?, ?, ?, ?, ?, ?, NOW())
	`, companyID, fromAgent, toAgent, amount, reason, requestID)
}
