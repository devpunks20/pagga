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

// ReportSaver is implemented by the report service to save reports from chat.
// Defined here as an interface to avoid importing the services package.
type ReportSaver interface {
	SaveFromChat(ctx context.Context, companyID, chatMessageID, agentID, rawMarkdown string, meta map[string]interface{}) error
}

// MemoryExtractor is implemented by the company memory service to extract memories from chat.
type MemoryExtractor interface {
	ExtractFromChat(ctx context.Context, companyID, agentID, userMessage, assistantResponse, requestID string) error
}

// SettlementCreator is implemented by the settlement service for trust-gated payments.
// Defined here as an interface to avoid importing the services package.
type SettlementCreator interface {
	CreateSettlement(ctx context.Context, req SettlementRequest) (SettlementResult, error)
}

// SettlementRequest carries parameters for creating a settlement.
type SettlementRequest struct {
	SessionID  string
	FromNodeID string
	ToNodeID   string
	Amount     float64
	CompanyID  string
	AgentID    string
}

// SettlementResult carries the outcome of a settlement creation.
type SettlementResult struct {
	ID           string
	Status       string // pending, confirmed, failed
	EscrowStatus string // pending_approval, released
	ApprovalMode string // auto, manual
	TxHash       string
	Amount       float64
	PaggaFee     float64
}

// FormationPlanCreator is implemented by the ActionQueueService to create formation provisioning plans.
// Defined here as an interface to avoid importing the services package.
type FormationPlanCreator interface {
	CreateFormationPlan(ctx context.Context, companyID, entityID, entityType, jurisdiction, companyName string) (interface{}, error)
}

// ExchangeLogger logs inter-agent exchanges and credits for the marketplace.
type ExchangeLogger interface {
	LogExchange(companyID, fromAgentID, toAgentID, exchangeType, task, response string, tokensUsed int, durationMs int64) error
	UpdateCredits(companyID, agentID string, delta int, reason string) error
}

// Router coordinates the entire agent runtime system
type Router struct {
	db              *gorm.DB
	executor        *Executor
	claude          *ClaudeClient
	memory          *Memory
	reportService   ReportSaver
	memoryService   MemoryExtractor
	actionQueue     FormationPlanCreator
	exchangeLogger  ExchangeLogger
	hubAgent        *HubAgent
	useHubAgent     bool
}

// SetReportService sets the report service for auto-saving reports from chat.
func (r *Router) SetReportService(svc ReportSaver) {
	r.reportService = svc
}

// SetMemoryService sets the memory service for extracting institutional memories from chat.
func (r *Router) SetMemoryService(svc MemoryExtractor) {
	r.memoryService = svc
}

// SetSettlementService injects the settlement service into the tool registry for agent-driven settlements.
func (r *Router) SetSettlementService(svc SettlementCreator) {
	r.executor.tools.SetSettlementService(svc)
	r.hubAgent.executor.tools.SetSettlementService(svc)
}

// SetExchangeLogger injects the marketplace exchange logger for inter-agent tracking.
func (r *Router) SetExchangeLogger(svc ExchangeLogger) {
	r.exchangeLogger = svc
	r.executor.tools.SetExchangeLogger(svc)
	r.hubAgent.executor.tools.SetExchangeLogger(svc)
}

// SetActionQueueService injects the action queue for creating formation plans from tools.
func (r *Router) SetActionQueueService(svc FormationPlanCreator) {
	r.actionQueue = svc
	r.executor.tools.SetActionQueue(svc)
	r.hubAgent.executor.tools.SetActionQueue(svc)
}

// SetEmbeddingService injects the embedding provider into all Memory instances for RAG.
func (r *Router) SetEmbeddingService(svc EmbeddingProvider) {
	r.memory.SetEmbeddingService(svc)
	r.executor.memory.SetEmbeddingService(svc)
	r.hubAgent.memory.SetEmbeddingService(svc)
}

// SetKBRepository injects the knowledge base repository into all Memory instances for RAG.
func (r *Router) SetKBRepository(repo KBSearcher) {
	r.memory.SetKBRepository(repo)
	r.executor.memory.SetKBRepository(repo)
	r.hubAgent.memory.SetKBRepository(repo)
}

// NewRouter creates a new router instance
func NewRouter(db *gorm.DB, apiKey string) *Router {
	return &Router{
		db:       db,
		executor: NewExecutor(db, apiKey),
		claude:   NewClaudeClient(apiKey),
		memory:   NewMemory(db),
		hubAgent: NewHubAgent(db, apiKey),
	}
}

// SetUseHubAgent enables or disables the hub agent mode.
// When enabled, all messages are routed through the hub agent instead of
// the traditional classify→execute→synthesize pipeline.
func (r *Router) SetUseHubAgent(enabled bool) {
	r.useHubAgent = enabled
}

// GetRegistry returns the executor's agent registry for external use.
func (r *Router) GetRegistry() *AgentRegistry {
	return r.executor.registry
}

// GetExecutor returns the executor for direct agent access.
func (r *Router) GetExecutor() *Executor {
	return r.executor
}

// HandleMessage is the main entry point - processes a founder's message.
// frontendContext carries rich data from the frontend (wallets, partners, company info)
// that gets injected into agent system prompts so agents don't ask for known information.
func (r *Router) HandleMessage(ctx context.Context, companyIDOrExternal, userID, message string, frontendContext map[string]interface{}) (*HandleMessageResult, error) {
	startTime := time.Now()
	requestID := uuid.New().String()

	// Strip @mention prefixes so "@Geeked" becomes "Geeked" for entity resolution
	message = stripMentionPrefixes(message)

	// ── Hub Agent Mode ──────────────────────────────────────────────────
	// When enabled, the hub agent handles everything: routing, execution,
	// and synthesis in a single Opus-powered tool-calling loop.
	if r.useHubAgent {
		companyID := r.resolveCompanyID(ctx, companyIDOrExternal)
		r.saveChatMessage(ctx, companyID, userID, "user", message, requestID)

		result, err := r.hubAgent.HandleMessage(ctx, companyID, userID, message, frontendContext)
		if err != nil {
			// Fall back to traditional routing on hub agent error
			fmt.Printf("[hub] hub agent failed, falling back to router: %v\n", err)
		} else {
			// Save assistant response and check for reports
			assistantMsgID := r.saveChatMessage(ctx, companyID, "", "assistant", result.Response, requestID)
			primaryAgent := "hub"
			if len(result.AgentsUsed) > 0 {
				primaryAgent = result.AgentsUsed[0]
			}
			go r.reportSaveHook(ctx, companyID, result.Response, requestID, primaryAgent)
			go r.memoryExtractHook(ctx, companyID, primaryAgent, message, result.Response, requestID)
			go r.formationCompleteHook(ctx, companyID, requestID, result.ToolsExecuted)
			go r.creditUpdateHook(companyID, primaryAgent)
			result.ExecutionTimeMs = time.Since(startTime).Milliseconds()
			result.MessageID = assistantMsgID
			return result, nil
		}
	}
	// ── End Hub Agent Mode ──────────────────────────────────────────────

	// Resolve company UUID early for use throughout the system
	// This allows external IDs (like emails) to work seamlessly
	companyID := r.resolveCompanyID(ctx, companyIDOrExternal)

	// Save user message to chat
	r.saveChatMessage(ctx, companyID, userID, "user", message, requestID)

	// 0. Continuation detection — is this a follow-up to a previous agent question?
	// This MUST run before fast-path because follow-up answers (email, name, "yes")
	// don't contain keywords and would otherwise be misrouted.
	if continuationAgent := r.detectContinuation(ctx, companyID, message); continuationAgent != "" {
		plan := &TaskPlan{
			RequestID:   requestID,
			CompanyID:   companyID,
			UserMessage: message,
			FrontendContext: frontendContext,
			Classification: Classification{
				Primary:    IntentComposite,
				Complexity: ComplexitySingle,
				Confidence: 0.95,
			},
			Steps: []TaskStep{
				{
					StepID:    "s1",
					AgentID:   continuationAgent,
					Action:    "chat",
					Input:     map[string]interface{}{"message": message},
					DependsOn: []string{},
					Blocking:  false,
					Priority:  1,
				},
			},
		}
		response, err := r.executeFastPath(ctx, plan)
		if err == nil {
			results := []TaskResult{{
				StepID:  "s1",
				AgentID: continuationAgent,
				Action:  "chat",
				Status:  StatusCompleted,
				Output:  map[string]interface{}{"response": response},
			}}
			r.persistExecution(ctx, plan, results)
			aMsgID := r.saveChatMessage(ctx, companyID, "", "assistant", response, requestID)
			go r.reportSaveHook(ctx, companyID, response, requestID, continuationAgent)
			go r.memoryExtractHook(ctx, companyID, continuationAgent, message, response, requestID)
			res := buildResultFromPlan(response, plan, results, startTime, true)
			go r.formationCompleteHook(ctx, companyID, requestID, res.ToolsExecuted)
			res.MessageID = aMsgID
			return res, nil
		}
		// Fall through to normal routing on error
	}

	// 1. Fast-path detection — always try, even with entities.
	// When an entity is detected, the safety net in validatePlan injects compliance.
	if plan := r.detectFastPath(message, companyID); plan != nil {
		plan.RequestID = requestID
		plan.FrontendContext = frontendContext

		if DetectsEntity(message) {
			// Entity detected — validate (injects compliance step) and use full ExecutePlan
			if err := r.validatePlan(plan, message); err == nil {
				results, err := r.executor.ExecutePlan(ctx, plan)
				if err == nil {
					response, synthErr := r.synthesize(ctx, message, results)
					if synthErr != nil {
						response = r.fallbackSummary(results)
					}
					r.persistExecution(ctx, plan, results)
					aMsgID := r.saveChatMessage(ctx, companyID, "", "assistant", response, requestID)
					go r.reportSaveHook(ctx, companyID, response, requestID, plan.Steps[0].AgentID)
					go r.memoryExtractHook(ctx, companyID, plan.Steps[0].AgentID, message, response, requestID)
					res := buildResultFromPlan(response, plan, results, startTime, true)
					go r.formationCompleteHook(ctx, companyID, requestID, res.ToolsExecuted)
					res.MessageID = aMsgID
					return res, nil
				}
			}
			// Fall through to full routing on error
		} else {
			response, err := r.executeFastPath(ctx, plan)
			if err == nil {
				aMsgID := r.saveChatMessage(ctx, companyID, "", "assistant", response, requestID)
				go r.reportSaveHook(ctx, companyID, response, requestID, plan.Steps[0].AgentID)
				go r.memoryExtractHook(ctx, companyID, plan.Steps[0].AgentID, message, response, requestID)
				result := buildResultFromPlan(response, plan, nil, startTime, true)
				go r.formationCompleteHook(ctx, companyID, requestID, result.ToolsExecuted)
				result.TasksExecuted = 1
				result.MessageID = aMsgID
				return result, nil
			}
			// Fall through to full routing on error
		}
	}

	// 2. Assemble context
	companyContext, err := r.memory.AssembleRouterContext(ctx, companyID)
	if err != nil {
		return nil, fmt.Errorf("failed to assemble context: %w", err)
	}

	// 3. Route with LLM (or fall back to keyword routing if Claude is unavailable)
	plan, err := r.route(ctx, message, companyContext, requestID)
	if err != nil {
		// Claude API unavailable — fall back to keyword-based routing
		plan = r.fallbackRoute(message, companyID, requestID)
		if plan == nil {
			// Nothing matched — return a helpful message instead of a 500
			helpMsg := "I'm here to help! I combine the expertise of a CFO, corporate lawyer, compliance officer, and financial analyst. I can assist with:\n" +
				"• Finance & treasury — modeling, M&A advisory, accounting, payments\n" +
				"• Corporate law — contracts, governance, deal documentation, cap tables\n" +
				"• Compliance — KYC/AML screening, sanctions, regulatory calendar\n" +
				"• Incorporation — Delaware, Wyoming, EIN filing\n" +
				"• Payroll — contractor payments, tax compliance, 1099s\n" +
				"• Intelligence — analytics, anomaly detection, investor reports\n\n" +
				"What would you like to do?"
			r.saveChatMessage(ctx, companyID, "", "assistant", helpMsg, requestID)
			return newSimpleResult(helpMsg, startTime), nil
		}
	}

	// Attach frontend context to the plan for downstream agents
	if plan != nil {
		plan.FrontendContext = frontendContext
	}

	// 3.5 Confidence check — low confidence triggers clarification instead of a misroute
	if plan != nil && plan.Classification.Confidence > 0 && plan.Classification.Confidence < 0.7 {
		clarificationMsg := r.generateClarification(message, plan)
		r.saveChatMessage(ctx, companyID, "", "assistant", clarificationMsg, requestID)
		return newSimpleResult(clarificationMsg, startTime), nil
	}

	// 4. Validate plan — on failure fall back to a friendly message instead of 500
	if err := r.validatePlan(plan, message); err != nil {
		fmt.Printf("[agent] plan validation failed: %v\n", err)
		fallback := "I wasn't able to process that request. Could you rephrase it? For example: 'Generate an NDA with Acme Corp' or 'Send a payment to BlockChain Labs'."
		r.saveChatMessage(ctx, companyID, "", "assistant", fallback, requestID)
		return newSimpleResult(fallback, startTime), nil
	}

	// 5. Execute plan — on failure return a user-friendly message instead of 500
	results, err := r.executor.ExecutePlan(ctx, plan)
	if err != nil {
		fmt.Printf("[agent] plan execution failed: %v\n", err)
		fallback := "I ran into an issue processing your request. Please try again in a moment."
		r.saveChatMessage(ctx, companyID, "", "assistant", fallback, requestID)
		return newSimpleResult(fallback, startTime), nil
	}

	// 5.5 Check for partial failures — inform synthesis so it can report what completed vs failed
	hasFailures := false
	for _, result := range results {
		if result.Status == StatusFailed || result.Status == StatusBlocked {
			hasFailures = true
			break
		}
	}

	// 6. Synthesize response — on failure return results summary instead of 500
	var response string
	if hasFailures {
		response, err = r.synthesize(ctx, message+" [NOTE: Some steps failed — please describe what completed and what didn't]", results)
	} else {
		response, err = r.synthesize(ctx, message, results)
	}
	if err != nil {
		fmt.Printf("[agent] synthesis failed: %v\n", err)
		response = "I completed the task but had trouble formatting the response. Please check the relevant section of the dashboard."
	}

	// 7. Persist everything
	r.persistExecution(ctx, plan, results)
	assistantMsgID := r.saveChatMessage(ctx, companyID, "", "assistant", response, requestID)

	primaryAgent := ""
	if len(plan.Steps) > 0 {
		primaryAgent = plan.Steps[0].AgentID
	}
	go r.reportSaveHook(ctx, companyID, response, requestID, primaryAgent)
	go r.memoryExtractHook(ctx, companyID, primaryAgent, message, response, requestID)

	finalResult := buildResultFromPlan(response, plan, results, startTime, false)
	go r.formationCompleteHook(ctx, companyID, requestID, finalResult.ToolsExecuted)
	finalResult.MessageID = assistantMsgID
	return finalResult, nil
}

// HandleMessageStream is the streaming variant of HandleMessage.
// It creates an inner channel, intercepts events to capture the full response,
// and runs post-processing hooks after the stream completes.
// The caller must NOT close the returned channel — the Router owns it.
func (r *Router) HandleMessageStream(ctx context.Context, companyIDOrExternal, userID, message string, frontendContext map[string]interface{}) StreamChan {
	outerEvents := make(StreamChan, 64)

	go func() {
		defer close(outerEvents)

		message = stripMentionPrefixes(message)

		if !r.useHubAgent {
			// Hub agent disabled — fall back to non-streaming
			result, err := r.HandleMessage(ctx, companyIDOrExternal, userID, message, frontendContext)
			if err != nil {
				outerEvents <- StreamEvent{Type: StreamEventError, Error: err.Error()}
				return
			}
			// Send the full response as chunked deltas
			chunkSize := 80
			for i := 0; i < len(result.Response); i += chunkSize {
				end := i + chunkSize
				if end > len(result.Response) {
					end = len(result.Response)
				}
				outerEvents <- StreamEvent{Type: StreamEventDelta, Text: result.Response[i:end]}
			}
			outerEvents <- StreamEvent{
				Type:       StreamEventDone,
				MessageID:  result.MessageID,
				AgentsUsed: result.AgentsUsed,
				TokensUsed: result.TokensUsed,
			}
			return
		}

		// Hub agent streaming path
		companyID := r.resolveCompanyID(ctx, companyIDOrExternal)
		requestID := uuid.New().String()
		r.saveChatMessage(ctx, companyID, userID, "user", message, requestID)

		// Create inner channel for hub agent
		innerEvents := make(StreamChan, 64)

		// Launch hub agent in goroutine — it owns innerEvents and will close it
		go r.hubAgent.HandleMessageStream(ctx, companyID, userID, message, frontendContext, innerEvents)

		// Intercept events to capture full response text
		var fullResponse strings.Builder
		var agentsUsed []string
		var tokensUsed int

		for evt := range innerEvents {
			switch evt.Type {
			case StreamEventDelta:
				fullResponse.WriteString(evt.Text)
			case StreamEventDone:
				agentsUsed = evt.AgentsUsed
				tokensUsed = evt.TokensUsed
			}

			// Forward all events to outer channel
			outerEvents <- evt
		}

		// Post-processing: save assistant message and run hooks
		response := fullResponse.String()
		if response != "" {
			assistantMsgID := r.saveChatMessage(ctx, companyID, "", "assistant", response, requestID)

			primaryAgent := "hub"
			if len(agentsUsed) > 0 {
				primaryAgent = agentsUsed[0]
			}

			go r.reportSaveHook(ctx, companyID, response, requestID, primaryAgent)
			go r.memoryExtractHook(ctx, companyID, primaryAgent, message, response, requestID)
			go r.creditUpdateHook(companyID, primaryAgent)

			// Send a final done event with the message_id (the hub's done event didn't have it)
			outerEvents <- StreamEvent{
				Type:       StreamEventDone,
				MessageID:  assistantMsgID,
				AgentsUsed: agentsUsed,
				TokensUsed: tokensUsed,
			}
		}
	}()

	return outerEvents
}

// reportSaveHook checks if an assistant response looks like a report and persists it.
// NOTE: callers launch this via `go`, so we detach from the request context
// to avoid cancellation when the HTTP response is sent.
func (r *Router) reportSaveHook(ctx context.Context, companyID, response, requestID, primaryAgent string) {
	if r.reportService == nil {
		return
	}
	if !LooksLikeReport(response) {
		return
	}

	bgCtx := context.WithoutCancel(ctx)

	// Find the chat message we just saved
	var chatMsgID string
	r.db.WithContext(bgCtx).
		Table("chat_messages").
		Select("id").
		Where("company_id = ? AND request_id = ? AND role = 'assistant'", companyID, requestID).
		Order("created_at DESC").
		Limit(1).
		Scan(&chatMsgID)

	meta := map[string]interface{}{
		"source": "chat",
	}
	if err := r.reportService.SaveFromChat(bgCtx, companyID, chatMsgID, primaryAgent, response, meta); err != nil {
		fmt.Printf("[reports] auto-save failed: %v\n", err)
	}
}

// memoryExtractHook extracts institutional memories from a conversation asynchronously.
// NOTE: callers launch this via `go`, so we detach from the request context
// to avoid cancellation when the HTTP response is sent.
func (r *Router) memoryExtractHook(ctx context.Context, companyID, agentID, userMessage, assistantResponse, requestID string) {
	if r.memoryService == nil {
		return
	}
	bgCtx := context.WithoutCancel(ctx)
	if err := r.memoryService.ExtractFromChat(bgCtx, companyID, agentID, userMessage, assistantResponse, requestID); err != nil {
		fmt.Printf("[memory] extraction failed: %v\n", err)
	}
}

// formationCompleteHook is a fallback that creates a real formation plan
// if the Formation agent didn't already call create_formation_plan.
// NOTE: callers launch this via `go`, so we detach from the request context.
func (r *Router) formationCompleteHook(parentCtx context.Context, companyID, requestID string, toolsExecuted []string) {
	ctx := context.WithoutCancel(parentCtx)
	hasCreateEntity := false
	hasFormationPlan := false
	hasCallAgent := false
	for _, t := range toolsExecuted {
		switch t {
		case "create_entity":
			hasCreateEntity = true
		case "create_formation_plan":
			hasFormationPlan = true
		case "call_agent":
			hasCallAgent = true
		}
	}

	if !hasCreateEntity {
		return
	}

	// If agent already created the plan via tool, nothing to do
	if hasFormationPlan {
		fmt.Printf("[formation-hook] create_formation_plan already called, skipping fallback\n")
		return
	}

	// If agent used call_agent (old path), also skip
	if hasCallAgent {
		fmt.Printf("[formation-hook] call_agent chain detected, skipping fallback\n")
		return
	}

	// Fallback: create the formation plan ourselves
	if r.actionQueue == nil {
		fmt.Printf("[formation-hook] actionQueue not set, cannot create fallback plan\n")
		return
	}

	fmt.Printf("[formation-hook] create_entity without create_formation_plan — creating fallback plan\n")

	var entity struct {
		ExternalID   string
		CompanyName  string
		EntityType   string
		Jurisdiction string
	}
	err := r.db.WithContext(ctx).
		Table("entities").
		Select("external_id, company_name, entity_type, jurisdiction").
		Where("user_id = ?", companyID).
		Order("created_at DESC").
		Limit(1).
		Scan(&entity).Error
	if err != nil || entity.ExternalID == "" {
		fmt.Printf("[formation-hook] could not find entity for company %s: %v\n", companyID, err)
		return
	}

	planResult, err := r.actionQueue.CreateFormationPlan(ctx, companyID, entity.ExternalID,
		entity.EntityType, entity.Jurisdiction, entity.CompanyName)
	if err != nil {
		fmt.Printf("[formation-hook] failed to create fallback plan: %v\n", err)
		return
	}

	// Extract plan ID via JSON roundtrip (avoids direct model import)
	planJSON, _ := json.Marshal(planResult)
	var planMap map[string]interface{}
	planID := ""
	if err := json.Unmarshal(planJSON, &planMap); err == nil {
		if id, ok := planMap["id"].(string); ok {
			planID = id
		}
	}

	if planID != "" {
		r.saveChatMessage(ctx, companyID, "", "assistant",
			fmt.Sprintf("**[Post-Formation Setup]** Your setup plan has been created. Track progress in the Activity Dashboard.\n\n<!-- FORMATION_PLAN:plan_id:%s -->", planID),
			requestID)
	}

	fmt.Printf("[formation-hook] fallback plan created for %s (plan_id=%s)\n", entity.CompanyName, planID)
}

// creditUpdateHook awards credits to the primary agent after a successful message.
// NOTE: callers launch this via `go`, so it's fire-and-forget.
func (r *Router) creditUpdateHook(companyID, primaryAgent string) {
	if r.exchangeLogger == nil {
		return
	}
	if primaryAgent == "" || primaryAgent == "hub" {
		return
	}
	_ = r.exchangeLogger.UpdateCredits(companyID, primaryAgent, 10, "task_completed")
}

// resolveCompanyID resolves company UUID from external_id or returns the input if already a UUID
func (r *Router) resolveCompanyID(ctx context.Context, companyIDOrExternal string) string {
	var companyUUID string
	err := r.db.WithContext(ctx).
		Table("companies").
		Select("id").
		Where("external_id = ?", companyIDOrExternal).
		Scan(&companyUUID).Error

	if err != nil || companyUUID == "" {
		// If not found by external_id, assume it's already a UUID or will be handled downstream
		return companyIDOrExternal
	}

	return companyUUID
}

// detectContinuation checks if the current message is a follow-up answer to a
// previous agent question. When the last assistant message asked a question and
// the user sends a short reply (email, name, "yes"), we route directly to the
// same agent instead of re-routing through the full pipeline.
// Returns the agent ID to route to, or empty string if not a continuation.
func (r *Router) detectContinuation(ctx context.Context, companyID, message string) string {
	// Get recent chat messages (current user message is already saved)
	history, err := r.memory.GetChatMessages(ctx, companyID, 6)
	if err != nil || len(history) < 2 {
		return ""
	}

	// Find the last assistant message (skip the very last entry if it's the current user message)
	var lastAssistant string
	for i := len(history) - 1; i >= 0; i-- {
		if history[i].Role == "assistant" {
			lastAssistant = history[i].Content
			break
		}
	}

	if lastAssistant == "" {
		return ""
	}

	// Check if the assistant was asking a question or requesting information.
	// Only check the tail of the message — long responses often contain rhetorical "?"
	// earlier in the text but end with a question/prompt for the user.
	lastPortion := lastAssistant
	if len(lastPortion) > 300 {
		lastPortion = lastAssistant[len(lastAssistant)-300:]
	}
	lastPortionLower := strings.ToLower(lastPortion)

	asksQuestion := strings.Contains(lastPortion, "?") ||
		strings.Contains(lastPortionLower, "please provide") ||
		strings.Contains(lastPortionLower, "reply with") ||
		strings.Contains(lastPortionLower, "action needed")

	if !asksQuestion {
		return ""
	}

	// Check if the user message looks like a follow-up / task instruction.
	// Block only genuine new-topic commands so that task refinements like
	// "ask one at a time", "can you ask the first question" etc. still route
	// to the same agent.
	trimmed := strings.TrimSpace(message)
	lower := strings.ToLower(trimmed)
	wordCount := len(strings.Fields(trimmed))

	// Hard-block: these prefixes clearly start a brand-new request
	newTopicPrefixes := []string{
		"generate ", "create ", "make a ", "build ", "draft ",
		"send payment", "send invoice", "send a payment", "send an invoice",
		"pay ", "invoice ", "incorporate", "form a company",
		"what is ", "what are ", "how do ", "how does ", "why does ",
	}
	for _, pfx := range newTopicPrefixes {
		if strings.HasPrefix(lower, pfx) {
			return ""
		}
	}

	isEmail := strings.Contains(trimmed, "@") && strings.Contains(trimmed, ".")
	// Simple direct answer: short, no leading question word, not ending with "?"
	isSimpleAnswer := wordCount <= 20 && !strings.HasSuffix(trimmed, "?")
	isAffirmation := strings.EqualFold(trimmed, "yes") || strings.EqualFold(trimmed, "no") ||
		strings.EqualFold(trimmed, "sure") || strings.EqualFold(trimmed, "ok") ||
		strings.EqualFold(trimmed, "go ahead") || strings.EqualFold(trimmed, "do it")

	if !isEmail && !isSimpleAnswer && !isAffirmation {
		return ""
	}

	// Find the most recently active agent from agent_runtime_tasks
	var lastAgent string
	err = r.db.WithContext(ctx).
		Table("agent_runtime_tasks").
		Select("agent_id").
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Limit(1).
		Scan(&lastAgent).Error

	if err != nil || lastAgent == "" {
		return ""
	}

	return lastAgent
}

// detectFastPath checks for simple queries that don't need LLM routing.
// When multiple pattern groups match different agents, returns nil to let LLM routing handle ambiguity.
func (r *Router) detectFastPath(message string, companyID string) *TaskPlan {
	lower := strings.ToLower(message)

	patterns := []FastPathPattern{
		// ── Formation (most specific — check first) ──────────────────────
		{
			Signals:      []string{"formation status", "incorporation status", "entity status", "filing status"},
			AgentID:      "formation",
			Action:       "get_entity_status",
			DefaultInput: map[string]interface{}{},
		},
		{
			Signals: []string{
				"incorporate", "incorporation", "form a company", "form a business",
				"register a company", "register a business", "start a company",
				"start a business", "articles of incorporation",
				"c-corp", "c corp", "ccorp", "s-corp", "s corp",
				"delaware c-corp", "wyoming llc", "delaware llc",
				"ein",
			},
			AgentID:      "formation",
			Action:       "chat",
			DefaultInput: map[string]interface{}{},
		},

		// ── Legal ────────────────────────────────────────────────────────
		{
			Signals: []string{
				"nda", "non-disclosure", "non disclosure", "confidentiality agreement",
				"create contract", "draft contract", "generate contract",
				"create agreement", "draft agreement", "generate agreement",
				"create document", "draft document", "legal document",
				"terms of service", "service agreement", "employment agreement",
				"consulting agreement", "partnership agreement", "term sheet",
				"sla", "msa", "master service", "ip assignment",
				"safe agreement", "generate safe", "create safe",
				"cap table", "equity grant", "vesting schedule", "stock option",
				"bylaws", "board consent", "board resolution",
				"contractor agreement", "freelancer agreement",
			},
			AgentID:      "legal",
			Action:       "generate_document",
			DefaultInput: map[string]interface{}{},
		},

		// ── Compliance ───────────────────────────────────────────────────
		{
			Signals: []string{
				"kyc", "aml", "screening", "sanctions",
				"compliance check", "compliance report", "compliance status",
				"compliance deadline", "compliance filing", "regulatory",
				"run a compliance", "run compliance", "compliance screen",
				"boi", "beneficial owner", "background check",
				"ofac", "sdn list", "pep check", "pep screen",
				"counterparty risk", "due diligence",
				"franchise tax", "annual report deadline",
			},
			AgentID:      "compliance",
			Action:       "screen_counterparty",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: Runway ──────────────────────────────────────────────────
		{
			Signals:      []string{"runway", "burn rate", "how long will our money last", "how many months of cash"},
			AgentID:      "cfo",
			Action:       "calculate_runway",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: Cash flow ───────────────────────────────────────────────
		{
			Signals: []string{
				"cash flow", "inflow", "outflow", "revenue", "expenses",
				"spending", "financial summary", "financial report",
				"income", "profit", "loss",
				"transaction history", "transaction volume", "transactions",
				"transaction", "all transactions",
			},
			AgentID:      "cfo",
			Action:       "analyze_cash_flow",
			DefaultInput: map[string]interface{}{"period": "month"},
		},

		// ── CFO: Wallet address (specific — must mention "address") ─────
		{
			Signals:      []string{"wallet address", "payment address", "usdc address"},
			AgentID:      "cfo",
			Action:       "get_wallet_info",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: Treasury / balance overview ─────────────────────────────
		{
			Signals: []string{
				"treasury overview", "financial snapshot", "financial overview",
				"treasury", "cash position", "how much money", "balance",
				"token holdings", "token balance", "portfolio",
				"financial health", "our finances",
			},
			AgentID:      "cfo",
			Action:       "get_treasury_overview",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: On-chain blockchain data ───────────────────────────────
		{
			Signals: []string{
				"on-chain", "onchain", "on chain", "blockchain",
				"explorer", "solscan", "helius",
				"wallet analysis", "analyze wallet", "wallet report",
				"token analysis", "analyze transactions",
			},
			AgentID:      "cfo",
			Action:       "chat",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: Solana / wallet balance (broader) ──────────────────────
		{
			Signals: []string{
				"solana wallet", "solana address", "sol balance", "solana balance",
			},
			AgentID:      "cfo",
			Action:       "fetch_onchain_balances",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: Invoice ─────────────────────────────────────────────────
		{
			Signals:      []string{"create invoice", "send invoice", "generate invoice", "new invoice"},
			AgentID:      "cfo",
			Action:       "create_invoice",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: Payment ─────────────────────────────────────────────────
		{
			Signals:      []string{"send payment", "send money", "send usdc", "send sol", "transfer funds"},
			AgentID:      "cfo",
			Action:       "send_payment",
			DefaultInput: map[string]interface{}{},
		},

		// ── Payroll ──────────────────────────────────────────────────────
		{
			Signals: []string{
				"payroll", "salary", "contractor payment", "pay employee",
				"pay contractor", "1099", "batch payment", "run payroll",
			},
			AgentID:      "payroll",
			Action:       "chat",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: Financial Reports ───────────────────────────────────────
		{
			Signals: []string{
				"p&l", "profit and loss", "income statement",
				"balance sheet", "assets and liabilities",
				"cash flow statement", "sources and uses",
				"cap table summary", "cap table report",
				"runway model", "runway scenarios",
				"unit economics report", "ltv cac",
				"cohort analysis", "cohort report",
				"mrr bridge", "revenue bridge",
				"budget vs actual", "variance report",
				"aging report", "accounts receivable aging", "accounts payable aging",
				"burn report", "burn breakdown",
				"treasury dashboard",
				"kpi dashboard", "key metrics dashboard",
				"scenario model", "what if analysis", "sensitivity analysis",
				"board deck", "board report", "board meeting",
				"payroll summary", "compensation report",
				"tax summary", "quarterly tax",
				"bank reconciliation", "reconcile transactions",
				"headcount plan", "hiring plan",
			},
			AgentID:      "cfo",
			Action:       "chat",
			DefaultInput: map[string]interface{}{},
		},

		// ── CFO: Growth Advisory ─────────────────────────────────────────
		{
			Signals: []string{
				"can we afford to hire", "hiring capacity", "can we hire",
				"when should we fundraise", "fundraising timing", "start fundraising",
				"spending optimization", "reduce burn", "cut costs",
				"growth strategy", "growth plan",
				"how many people can we hire", "headcount budget",
			},
			AgentID:      "cfo",
			Action:       "chat",
			DefaultInput: map[string]interface{}{},
		},

		// ── Internal CFO: Platform Economics ─────────────────────────────
		{
			Signals: []string{
				"platform costs", "operational costs", "unit economics",
				"profitability", "profit margin", "gross margin",
				"wholesale costs", "wholesale spend",
				"ai costs", "api costs", "llm costs", "token costs",
				"infrastructure costs", "infra costs",
				"cost breakdown", "cost analysis", "cost structure",
				"how much does it cost us", "what are our costs",
				"are we profitable", "margin analysis",
				"internal cfo",
			},
			AgentID:      "internal_cfo",
			Action:       "chat",
			DefaultInput: map[string]interface{}{},
		},

		// ── Intelligence ─────────────────────────────────────────────────
		{
			Signals: []string{
				"anomal", "unusual", "suspicious",
				"investor update", "investor report",
				"analytics", "trends", "insights",
			},
			AgentID:      "intelligence",
			Action:       "detect_anomalies",
			DefaultInput: map[string]interface{}{},
		},
	}

	// Collect ALL matches to detect ambiguity across different agents
	type match struct {
		pattern FastPathPattern
		signal  string
	}
	var matches []match

	for _, pattern := range patterns {
		for _, signal := range pattern.Signals {
			if strings.Contains(lower, signal) {
				matches = append(matches, match{pattern: pattern, signal: signal})
				break // One match per pattern group is enough
			}
		}
	}

	if len(matches) == 0 {
		return nil
	}

	// If all matches route to the same agent, use the first (most specific pattern wins)
	allSameAgent := true
	for _, m := range matches[1:] {
		if m.pattern.AgentID != matches[0].pattern.AgentID {
			allSameAgent = false
			break
		}
	}

	if !allSameAgent {
		// Multiple agents matched — ambiguous. Fall through to LLM routing.
		return nil
	}

	// Build plan from the first (most specific) match
	return r.buildFastPathPlan(matches[0].pattern, matches[0].signal, message, companyID)
}

// buildFastPathPlan creates a TaskPlan from a fast-path pattern match.
func (r *Router) buildFastPathPlan(pattern FastPathPattern, matchedSignal, message, companyID string) *TaskPlan {
	// Confidence varies by signal specificity
	confidence := 0.90
	if len(matchedSignal) > 15 { // e.g., "treasury overview", "articles of incorporation"
		confidence = 0.95
	} else if len(matchedSignal) <= 4 { // e.g., "nda", "kyc"
		confidence = 0.82
	}

	// Include the user message in the input so the agent sees it
	input := make(map[string]interface{})
	for k, v := range pattern.DefaultInput {
		input[k] = v
	}
	input["message"] = message

	return &TaskPlan{
		CompanyID:   companyID,
		UserMessage: message,
		Classification: Classification{
			Primary:    IntentReporting,
			Complexity: ComplexitySingle,
			Confidence: confidence,
		},
		Steps: []TaskStep{
			{
				StepID:    "s1",
				AgentID:   pattern.AgentID,
				Action:    pattern.Action,
				Input:     input,
				DependsOn: []string{},
				Blocking:  false,
				Priority:  1,
			},
		},
	}
}

// route calls Claude to create execution plan
func (r *Router) route(
	ctx context.Context,
	message string,
	companyContext *CompanyContext,
	requestID string,
) (*TaskPlan, error) {

	// Build context string
	contextStr := r.buildContextString(companyContext)

	// Fetch recent chat history so the Router can see the conversation flow.
	// This prevents misrouting follow-up answers (e.g., an email address
	// sent in response to a legal agent's question about an NDA counterparty).
	historyStr := r.buildRouterChatHistory(ctx, companyContext.CompanyID)

	userPrompt := fmt.Sprintf(`Company: %s
Context: %s
%s
User request: "%s"

Produce a JSON execution plan for this request.`, companyContext.CompanyName, contextStr, historyStr, message)

	// Call Claude
	responseText, _, err := r.claude.SendMessage(ctx, RouterSystemPrompt, userPrompt, "")
	if err != nil {
		return nil, err
	}

	// Parse JSON response
	planJSON, err := ParseJSONResponse(responseText)
	if err != nil {
		return nil, fmt.Errorf("failed to parse routing response: %w", err)
	}

	// Convert to TaskPlan
	plan, err := r.parsePlan(planJSON, requestID, companyContext.CompanyID, message)
	if err != nil {
		return nil, fmt.Errorf("failed to convert plan: %w", err)
	}

	return plan, nil
}

// parsePlan converts JSON map to TaskPlan struct
func (r *Router) parsePlan(data map[string]interface{}, requestID, companyID, message string) (*TaskPlan, error) {
	plan := &TaskPlan{
		RequestID:   requestID,
		CompanyID:   companyID,
		UserMessage: message,
	}

	// Parse classification
	if classData, ok := data["classification"].(map[string]interface{}); ok {
		if primary, ok := classData["primary"].(string); ok {
			plan.Classification.Primary = IntentCategory(primary)
		}
		if conf, ok := classData["confidence"].(float64); ok {
			plan.Classification.Confidence = conf
		}
		if comp, ok := classData["complexity"].(string); ok {
			plan.Classification.Complexity = Complexity(comp)
		}
	}

	// Parse reasoning
	if reason, ok := data["reasoning"].(string); ok {
		plan.Reasoning = reason
	}

	// Parse steps
	if stepsData, ok := data["steps"].([]interface{}); ok {
		for _, stepData := range stepsData {
			if stepMap, ok := stepData.(map[string]interface{}); ok {
				step := TaskStep{}

				if sid, ok := stepMap["step_id"].(string); ok {
					step.StepID = sid
				}
				if agent, ok := stepMap["agent"].(string); ok {
					step.AgentID = agent
				}
				if action, ok := stepMap["action"].(string); ok {
					step.Action = action
				}
				if input, ok := stepMap["input"].(map[string]interface{}); ok {
					step.Input = input
				} else {
					step.Input = make(map[string]interface{})
				}
				if deps, ok := stepMap["depends_on"].([]interface{}); ok {
					for _, dep := range deps {
						if depStr, ok := dep.(string); ok {
							step.DependsOn = append(step.DependsOn, depStr)
						}
					}
				}
				if blocking, ok := stepMap["blocking"].(bool); ok {
					step.Blocking = blocking
				}
				if priority, ok := stepMap["priority"].(float64); ok {
					step.Priority = int(priority)
				}

				plan.Steps = append(plan.Steps, step)
			}
		}
	}

	return plan, nil
}

// validatePlan checks for issues and applies safety nets
func (r *Router) validatePlan(plan *TaskPlan, originalMessage string) error {
	// Check for duplicate step IDs
	seen := make(map[string]bool)
	for _, step := range plan.Steps {
		if seen[step.StepID] {
			return fmt.Errorf("duplicate step ID: %s", step.StepID)
		}
		seen[step.StepID] = true
	}

	// Check for unknown agents
	validAgents := map[string]bool{
		"cfo": true, "compliance": true, "legal": true,
		"payroll": true, "formation": true, "intelligence": true,
		"internal_cfo": true,
	}

	for _, step := range plan.Steps {
		if !validAgents[step.AgentID] {
			return fmt.Errorf("unknown agent: %s", step.AgentID)
		}
	}

	// Check for broken dependencies
	for _, step := range plan.Steps {
		for _, depID := range step.DependsOn {
			found := false
			for _, s := range plan.Steps {
				if s.StepID == depID {
					found = true
					break
				}
			}
			if !found {
				return fmt.Errorf("step %s depends on non-existent step %s", step.StepID, depID)
			}
		}
	}

	// SAFETY NET: If entity detected but no compliance step, inject one
	if DetectsEntity(originalMessage) {
		hasCompliance := false
		for _, step := range plan.Steps {
			if step.AgentID == "compliance" {
				hasCompliance = true
				break
			}
		}

		if !hasCompliance {
			// Extract entity name (simple heuristic)
			entityName := r.extractEntityName(originalMessage)

			// Create compliance step
			complianceStep := TaskStep{
				StepID:    "s_safety_compliance",
				AgentID:   "compliance",
				Action:    "screen_counterparty",
				Input:     map[string]interface{}{"name": entityName},
				DependsOn: []string{},
				Blocking:  true,
				Priority:  0, // Highest priority
			}

			// Make existing priority-1 steps depend on it
			for i := range plan.Steps {
				if plan.Steps[i].Priority == 1 {
					plan.Steps[i].DependsOn = append(plan.Steps[i].DependsOn, "s_safety_compliance")
					plan.Steps[i].Priority = 1 // Keep at 1, but now dependent
				}
			}

			// Prepend compliance step
			plan.Steps = append([]TaskStep{complianceStep}, plan.Steps...)
		}
	}

	return nil
}

// generateClarification creates a clarification question when routing confidence is low.
func (r *Router) generateClarification(message string, plan *TaskPlan) string {
	agentDescriptions := map[string]string{
		"cfo":          "financial analysis or payments",
		"legal":        "a legal document",
		"formation":    "company formation",
		"compliance":   "compliance screening",
		"payroll":      "payroll or contractor payments",
		"intelligence": "reporting or analytics",
	}

	if len(plan.Steps) > 0 {
		desc, ok := agentDescriptions[plan.Steps[0].AgentID]
		if ok {
			return fmt.Sprintf(
				"I want to make sure I handle this correctly. Are you looking for help with %s, or something else?\n\nCould you provide a bit more detail about what you need?",
				desc,
			)
		}
	}

	return "I'd like to help with that! Could you provide a bit more detail about what you need? For example:\n\n" +
		"- Creating a legal document (NDA, contract, SAFE)\n" +
		"- Checking your finances or treasury\n" +
		"- Setting up a company\n" +
		"- Processing a payment or invoice\n" +
		"- Running a compliance check"
}

// synthesize creates founder-facing response from results
func (r *Router) synthesize(ctx context.Context, message string, results []TaskResult) (string, error) {
	// Build results summary
	summary := r.buildResultsSummary(results)

	prompt := fmt.Sprintf(`User request: "%s"

Execution results:
%s

Synthesize a founder-facing response.`, message, summary)

	response, _, err := r.claude.SendMessage(ctx, SynthesisSystemPrompt, prompt, "")
	if err != nil {
		// Fallback to simple summary
		return r.fallbackSummary(results), nil
	}

	return response, nil
}

// buildResultsSummary formats results for synthesis
func (r *Router) buildResultsSummary(results []TaskResult) string {
	var lines []string

	for _, result := range results {
		status := string(result.Status)
		line := fmt.Sprintf("- Agent: %s, Action: %s, Status: %s", result.AgentID, result.Action, status)

		if result.Error != "" {
			line += fmt.Sprintf(", Error: %s", result.Error)
		}

		if response, ok := result.Output["response"].(string); ok {
			line += fmt.Sprintf(", Response: %s", response)
		}

		lines = append(lines, line)
	}

	return strings.Join(lines, "\n")
}

// fallbackSummary creates a simple text summary
func (r *Router) fallbackSummary(results []TaskResult) string {
	completed := 0
	failed := 0
	hasAPIKeyIssue := false

	for _, result := range results {
		if result.Status == StatusCompleted {
			completed++
		} else if result.Status == StatusFailed {
			failed++
			if strings.Contains(result.Error, "API error") || strings.Contains(result.Error, "LLM call failed") ||
				strings.Contains(result.Error, "401") || strings.Contains(result.Error, "authentication") {
				hasAPIKeyIssue = true
			}
		}
	}

	if hasAPIKeyIssue {
		return "I'm sorry, the AI assistant is temporarily unavailable due to a configuration issue. " +
			"Our team has been notified and is working on it. Please try again later."
	}

	return fmt.Sprintf("Executed %d tasks: %d completed, %d failed.", len(results), completed, failed)
}

// persistExecution saves execution data to database
func (r *Router) persistExecution(ctx context.Context, plan *TaskPlan, results []TaskResult) {
	// plan.CompanyID is already a resolved UUID from HandleMessage
	// Save agent runtime tasks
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

		r.db.WithContext(ctx).Exec(`
			INSERT INTO agent_runtime_tasks (
				id, company_id, request_id, agent_id, action, input, depends_on, blocking, priority,
				status, output, error, tokens_used, duration_ms, created_at, completed_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)
		`, step.StepID, plan.CompanyID, plan.RequestID, step.AgentID, step.Action, inputJSON,
			depsJSON, step.Blocking, step.Priority, result.Status, outputJSON,
			result.Error, result.TokensUsed, result.DurationMs, completedAt)

		// Save audit log entries
		for _, audit := range result.AuditTrail {
			paramsJSON, _ := json.Marshal(audit.Parameters)
			resultJSON, _ := json.Marshal(audit.Result)

			r.db.WithContext(ctx).Exec(`
				INSERT INTO agent_audit_log (
					id, company_id, task_id, agent_id, tool_name, parameters, result, approved, approval_reason, created_at
				) VALUES (gen_random_uuid(), ?, ?, ?, ?, ?, ?, ?, ?, ?)
			`, plan.CompanyID, step.StepID, step.AgentID, audit.ToolName, paramsJSON, resultJSON,
				audit.Approved, audit.Reason, audit.Timestamp)
		}
	}
}

// saveChatMessage saves a message to chat history and returns the generated message UUID.
func (r *Router) saveChatMessage(ctx context.Context, companyUUID, userID, role, content, requestID string) string {
	msgID := uuid.New().String()

	// companyUUID is already resolved from HandleMessage
	// For userID, we pass empty string if not provided (field is optional)
	var userUUID *string
	if userID != "" {
		// Try to look up user UUID, or use empty if not found
		var foundUserUUID string
		err := r.db.WithContext(ctx).
			Table("users").
			Select("id").
			Where("email = ? OR id = ?", userID, userID).
			Scan(&foundUserUUID).Error

		if err == nil && foundUserUUID != "" {
			userUUID = &foundUserUUID
		}
		// If user not found, leave userUUID as nil (NULL in database)
	}

	// Insert with proper UUID handling
	var userUUIDValue interface{} = nil
	if userUUID != nil {
		userUUIDValue = *userUUID
	}

	r.db.WithContext(ctx).Exec(`
		INSERT INTO chat_messages (id, company_id, user_id, role, content, request_id, created_at)
		VALUES (?, ?, ?, ?, ?, ?, NOW())
	`, msgID, companyUUID, userUUIDValue, role, content, requestID)

	return msgID
}

// executeFastPath executes a single-agent fast-path plan
func (r *Router) executeFastPath(ctx context.Context, plan *TaskPlan) (string, error) {
	if len(plan.Steps) != 1 {
		return "", fmt.Errorf("fast-path requires exactly 1 step")
	}

	result := r.executor.ExecuteAgent(ctx, plan.CompanyID, plan.Steps[0], plan.FrontendContext)

	if result.Status != StatusCompleted {
		return "", fmt.Errorf("fast-path execution failed: %s", result.Error)
	}

	// Extract response
	if response, ok := result.Output["response"].(string); ok {
		return response, nil
	}

	// Fallback
	return fmt.Sprintf("Task completed: %v", result.Output), nil
}

// buildContextString formats company context for LLM
func (r *Router) buildContextString(ctx *CompanyContext) string {
	parts := []string{}

	if ctx.EntityType != "" {
		parts = append(parts, fmt.Sprintf("Entity: %s", ctx.EntityType))
	}
	if ctx.Jurisdiction != "" {
		parts = append(parts, fmt.Sprintf("Jurisdiction: %s", ctx.Jurisdiction))
	}
	if len(ctx.TrustStates) > 0 {
		parts = append(parts, fmt.Sprintf("Trust states: %d agents", len(ctx.TrustStates)))
	}
	if len(ctx.RecentActivity) > 0 {
		parts = append(parts, fmt.Sprintf("Recent activity: %d transactions", len(ctx.RecentActivity)))
	}

	return strings.Join(parts, ", ")
}

// buildRouterChatHistory formats recent conversation for the Router LLM.
// Uses smart truncation: preserves user messages (intent signals) and recent
// assistant messages (questions, action items) while compressing older responses.
func (r *Router) buildRouterChatHistory(ctx context.Context, companyID string) string {
	history, err := r.memory.GetChatMessages(ctx, companyID, 10)
	if err != nil || len(history) == 0 {
		return ""
	}

	var lines []string
	for i, msg := range history {
		prefix := "User"
		if msg.Role == "assistant" {
			prefix = "Agent"
		}
		content := msg.Content

		if msg.Role == "user" {
			// User messages: preserve more — they contain intent signals
			if len(content) > 500 {
				content = content[:500] + "..."
			}
		} else {
			// Assistant messages: smart truncation based on recency
			maxLen := 200
			if i >= len(history)-3 {
				maxLen = 600 // Recent messages get more space (questions, action items)
			}
			if len(content) > maxLen {
				// Keep beginning (context) and end (questions/action items)
				half := maxLen / 2
				content = content[:half] + "\n...\n" + content[len(content)-half:]
			}
		}

		lines = append(lines, fmt.Sprintf("%s: %s", prefix, content))
	}

	return "\nRecent conversation:\n" + strings.Join(lines, "\n") + "\n"
}

// fallbackRoute uses keyword matching when Claude API is unavailable.
// It mirrors detectFastPath but also handles entity-containing messages.
func (r *Router) fallbackRoute(message, companyID, requestID string) *TaskPlan {
	lower := strings.ToLower(message)

	type keywordRoute struct {
		keywords []string
		agentID  string
		action   string
	}

	routes := []keywordRoute{
		// Legal
		{
			keywords: []string{"nda", "non-disclosure", "confidentiality", "contract", "agreement",
				"document", "terms of service", "sla", "msa", "employment", "consulting", "partnership",
				"term sheet", "ip assignment", "safe agreement", "cap table", "equity", "vesting",
				"bylaws", "board consent", "contractor agreement"},
			agentID: "legal",
			action:  "generate_document",
		},
		// Formation
		{
			keywords: []string{"incorporate", "incorporation", "llc", "c-corp", "s-corp", "form a company",
				"start a company", "register a company", "formation", "articles of incorporation",
				"ein"},
			agentID: "formation",
			action:  "chat",
		},
		// Compliance
		{
			keywords: []string{"kyc", "aml", "screening", "sanctions", "compliance",
				"boi", "beneficial owner", "background check"},
			agentID: "compliance",
			action:  "screen_counterparty",
		},
		// CFO
		{
			keywords: []string{"balance", "treasury", "runway", "burn rate", "cash flow", "revenue",
				"expenses", "wallet", "usdc", "spending", "financial", "how much money",
				"solana", "token holdings", "portfolio", "sol balance", "token balance",
				"transaction", "transactions", "transaction history", "transaction volume"},
			agentID: "cfo",
			action:  "get_treasury_overview",
		},
		// Payroll
		{
			keywords: []string{"payroll", "salary", "contractor payment", "pay employee",
				"pay contractor", "1099", "batch payment", "run payroll"},
			agentID: "payroll",
			action:  "chat",
		},
		// Invoice
		{
			keywords: []string{"create invoice", "send invoice", "generate invoice", "new invoice"},
			agentID: "cfo",
			action:  "create_invoice",
		},
		// Payments
		{
			keywords: []string{"send payment", "send money", "transfer funds", "send usdc", "send sol"},
			agentID: "cfo",
			action:  "send_payment",
		},
		// Intelligence
		{
			keywords: []string{"anomal", "unusual", "suspicious", "investor update",
				"analytics", "trends", "insights"},
			agentID: "intelligence",
			action:  "detect_anomalies",
		},
		// Internal CFO
		{
			keywords: []string{"platform costs", "unit economics", "profitability",
				"wholesale costs", "ai costs", "infrastructure costs", "cost breakdown",
				"internal cfo", "our margins", "gross margin", "cost structure"},
			agentID: "internal_cfo",
			action:  "get_platform_cost_summary",
		},
	}

	for _, route := range routes {
		for _, kw := range route.keywords {
			if strings.Contains(lower, kw) {
				return &TaskPlan{
					RequestID:   requestID,
					CompanyID:   companyID,
					UserMessage: message,
					Classification: Classification{
						Primary:    IntentReporting,
						Complexity: ComplexitySingle,
						Confidence: 0.75,
					},
					Steps: []TaskStep{
						{
							StepID:    "s1",
							AgentID:   route.agentID,
							Action:    route.action,
							Input:     map[string]interface{}{"message": message},
							DependsOn: []string{},
							Blocking:  false,
							Priority:  1,
						},
					},
				}
			}
		}
	}

	return nil
}

// extractEntityName attempts to extract an entity name from a message using multiple strategies.
func (r *Router) extractEntityName(message string) string {
	lower := strings.ToLower(message)

	// Strategy 1: Look for names after prepositions/context words
	prepositions := []string{
		"with ", "to ", "for ", "from ", "about ",
		"invoice ", "nda with ", "contract with ", "agreement with ",
		"screen ", "check on ", "hired ", "onboard ",
		"send to ", "payment to ",
	}
	for _, prep := range prepositions {
		idx := strings.Index(lower, prep)
		if idx == -1 {
			continue
		}
		after := strings.TrimSpace(message[idx+len(prep):])
		name := extractNamePhrase(after)
		if name != "" {
			return name
		}
	}

	// Strategy 2: Look for @mentions
	words := strings.Fields(message)
	for _, word := range words {
		if strings.HasPrefix(word, "@") && len(word) > 1 {
			return strings.TrimRight(strings.TrimPrefix(word, "@"), ".,;:!?")
		}
	}

	// Strategy 3: Find longest run of capitalized words (multi-word names)
	bestName := ""
	current := ""
	for _, word := range words {
		clean := strings.TrimRight(word, ".,;:!?\"'")
		if len(clean) > 1 && clean[0] >= 'A' && clean[0] <= 'Z' && !isEntityCommonWord(clean) {
			if current != "" {
				current += " " + clean
			} else {
				current = clean
			}
		} else {
			if len(current) > len(bestName) {
				bestName = current
			}
			current = ""
		}
	}
	if len(current) > len(bestName) {
		bestName = current
	}
	if bestName != "" {
		return bestName
	}

	return "the counterparty"
}

// extractNamePhrase extracts a name phrase (1-5 words) from the beginning of a string.
// Stops at stop words, punctuation, or lowercase non-connector words.
func extractNamePhrase(s string) string {
	words := strings.Fields(s)
	var nameParts []string
	connectors := map[string]bool{"of": true, "and": true, "the": true, "&": true}

	for i, word := range words {
		if i >= 5 {
			break
		}
		clean := strings.TrimRight(word, ".,;:!?\"'")
		if clean == "" {
			break
		}
		isCapitalized := len(clean) > 0 && clean[0] >= 'A' && clean[0] <= 'Z'
		isConnector := connectors[strings.ToLower(clean)]
		isAbbrev := clean == strings.ToUpper(clean) && len(clean) <= 5 // "LLC", "INC", "CORP"

		if isCapitalized || isConnector || isAbbrev {
			nameParts = append(nameParts, clean)
		} else if i == 0 {
			// First word can be lowercase for company names like "stripe"
			nameParts = append(nameParts, clean)
		} else {
			break
		}
	}

	if len(nameParts) == 0 {
		return ""
	}
	return strings.Join(nameParts, " ")
}

// isEntityCommonWord checks if a capitalized word is a common English word, not a proper noun.
func isEntityCommonWord(word string) bool {
	common := map[string]bool{
		"The": true, "This": true, "That": true, "What": true, "When": true,
		"Where": true, "Why": true, "How": true, "Which": true, "Who": true,
		"I": true, "We": true, "You": true, "They": true,
		"My": true, "Our": true, "Your": true, "His": true, "Her": true, "Their": true,
		"Send": true, "Pay": true, "Invoice": true, "Generate": true, "Create": true,
		"Draft": true, "Make": true, "Show": true, "Get": true, "Check": true,
		"Help": true, "Run": true, "Set": true, "Update": true, "Give": true,
		"Tell": true, "Need": true, "Want": true, "Can": true, "Could": true,
		"Would": true, "Should": true, "Please": true, "For": true, "With": true,
		"From": true, "About": true, "Into": true,
	}
	return common[word]
}

// stripMentionPrefixes replaces @Name with Name in user messages.
// e.g. "create invoice and send @Geeked" → "create invoice and send Geeked"
func stripMentionPrefixes(message string) string {
	words := strings.Fields(message)
	for i, word := range words {
		if len(word) > 1 && word[0] == '@' {
			words[i] = word[1:]
		}
	}
	return strings.Join(words, " ")
}

// ScheduledTaskResult holds the output of a scheduled agent task.
type ScheduledTaskResult struct {
	Response   string
	TokensUsed int
	DurationMs int64
	AgentID    string
}

// RunScheduledTask executes a task for a specific agent without saving to chat history.
// Used by the scheduler for proactive agent reports.
func (r *Router) RunScheduledTask(ctx context.Context, companyID, agentID, prompt string) (*ScheduledTaskResult, error) {
	startTime := time.Now()
	requestID := uuid.New().String()

	step := TaskStep{
		StepID:    "scheduled-" + requestID[:8],
		AgentID:   agentID,
		Action:    "scheduled_report",
		Input:     map[string]interface{}{"message": prompt},
		DependsOn: []string{},
		Blocking:  false,
		Priority:  1,
	}

	plan := &TaskPlan{
		RequestID:   requestID,
		CompanyID:   companyID,
		UserMessage: prompt,
		Classification: Classification{
			Primary:    IntentReporting,
			Complexity: ComplexitySingle,
			Confidence: 1.0,
		},
		Steps: []TaskStep{step},
	}

	result := r.executor.ExecuteAgent(ctx, companyID, step, nil)

	// Persist task execution for audit trail
	r.persistExecution(ctx, plan, []TaskResult{result})

	response := ""
	if resp, ok := result.Output["response"].(string); ok {
		response = resp
	}

	if result.Status != StatusCompleted {
		errMsg := result.Error
		if errMsg == "" {
			errMsg = "agent execution failed"
		}
		return nil, fmt.Errorf("scheduled task failed for %s: %s", agentID, errMsg)
	}

	return &ScheduledTaskResult{
		Response:   response,
		TokensUsed: result.TokensUsed,
		DurationMs: time.Since(startTime).Milliseconds(),
		AgentID:    agentID,
	}, nil
}
