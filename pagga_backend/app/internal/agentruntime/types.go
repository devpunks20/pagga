package agentruntime

import "time"

// IntentCategory represents the primary domain of a request
type IntentCategory string

const (
	IntentPayment    IntentCategory = "PAYMENT"
	IntentCompliance IntentCategory = "COMPLIANCE"
	IntentLegal      IntentCategory = "LEGAL"
	IntentFormation  IntentCategory = "FORMATION"
	IntentReporting          IntentCategory = "REPORTING"
	IntentComposite          IntentCategory = "COMPOSITE"
	IntentInternalAnalytics  IntentCategory = "INTERNAL_ANALYTICS"
)

// Complexity represents task complexity level
type Complexity string

const (
	ComplexitySingle   Complexity = "single-agent"
	ComplexityTwoAgent Complexity = "two-agent"
	ComplexityMulti    Complexity = "multi-agent"
)

// Classification is what the Router produces from analyzing the message
type Classification struct {
	Primary    IntentCategory   `json:"primary"`
	Secondary  []IntentCategory `json:"secondary"`
	Complexity Complexity       `json:"complexity"`
	Confidence float64          `json:"confidence"`
}

// TaskPlan is the Router's output — the full execution blueprint
type TaskPlan struct {
	RequestID       string                 `json:"request_id"`
	CompanyID       string                 `json:"company_id"`
	UserMessage     string                 `json:"user_message"`
	Classification  Classification         `json:"classification"`
	Reasoning       string                 `json:"reasoning"`
	Steps           []TaskStep             `json:"steps"`
	FrontendContext map[string]interface{} `json:"-"` // Rich context from frontend (wallets, partners, etc.)
}

// TaskStep is one unit of work for one specialist agent
type TaskStep struct {
	StepID    string                 `json:"step_id"`
	AgentID   string                 `json:"agent"`
	Action    string                 `json:"action"`
	Input     map[string]interface{} `json:"input"`
	DependsOn []string               `json:"depends_on"`
	Blocking  bool                   `json:"blocking"`
	Priority  int                    `json:"priority"`
}

// TaskStatus represents the state of a task
type TaskStatus string

const (
	StatusPending       TaskStatus = "pending"
	StatusRunning       TaskStatus = "running"
	StatusCompleted     TaskStatus = "completed"
	StatusFailed        TaskStatus = "failed"
	StatusNeedsApproval TaskStatus = "needs_approval"
	StatusBlocked       TaskStatus = "blocked"
)

// TaskResult is what comes back from each specialist
type TaskResult struct {
	StepID     string                 `json:"step_id"`
	AgentID    string                 `json:"agent_id"`
	Action     string                 `json:"action"`
	Status     TaskStatus             `json:"status"`
	Output     map[string]interface{} `json:"output"`
	Error      string                 `json:"error,omitempty"`
	TokensUsed int                    `json:"tokens_used"`
	DurationMs int64                  `json:"duration_ms"`
	AuditTrail []AuditEntry           `json:"audit_trail"`
}

// AuditEntry represents a single audited tool call
type AuditEntry struct {
	ToolName   string                 `json:"tool_name"`
	Parameters map[string]interface{} `json:"parameters"`
	Result     map[string]interface{} `json:"result"`
	Approved   bool                   `json:"approved"`
	Reason     string                 `json:"reason"`
	Timestamp  time.Time              `json:"timestamp"`
}

// X402Protocol represents x402 payment protocol metadata
type X402Protocol struct {
	Enabled       bool   `json:"enabled"`
	Network       string `json:"network"`        // "base", "polygon", "ethereum"
	Token         string `json:"token"`          // "USDC", "USDT", "DAI"
	Amount        string `json:"amount"`         // Amount in token units
	RecipientAddr string `json:"recipient_addr"` // Blockchain address
	PaymentID     string `json:"payment_id"`     // x402 payment reference
}

// Payment protocol constants
const (
	NetworkBase    = "base"
	NetworkPolygon = "polygon"
	TokenUSDC      = "USDC"
	TokenUSDT      = "USDT"
)

// AgentSpec defines how to build the LLM call for each specialist
type AgentSpec struct {
	ID            string
	Name          string
	Model         string // per-agent model override; empty = DefaultModel
	SystemPrompt  string
	Tools         []ToolDefinition
	MemoryScopes  []MemoryScope
	MaxTokens     int
	Temperature   float64
	MaxIterations int // max tool-calling loop iterations; 0 = default (5)
}

// ToolDefinition describes a tool available to an agent
type ToolDefinition struct {
	Name        string                 `json:"name"`
	Description string                 `json:"description"`
	InputSchema map[string]interface{} `json:"input_schema"`
}

// MemoryScope defines what data to pull for agent context
type MemoryScope struct {
	Table    string
	Filters  []string
	OrderBy  string
	Limit    int
	TokenCap int
}

// TrustState tracks how much autonomy an agent has for a specific company
type TrustState struct {
	AgentID         string  `json:"agent_id"`
	Level           int     `json:"level"` // 1=Supervised, 2=Guided, 3=Trusted, 4=Autonomous
	SuccessCount    int     `json:"success_count"`
	CorrectionCount int     `json:"correction_count"`
	CorrectionRate  float64 `json:"correction_rate"`
	ThresholdAmount float64 `json:"threshold_amount"`
}

// HandleMessageResult is what Router.HandleMessage returns to the controller.
type HandleMessageResult struct {
	Response        string   `json:"response"`
	MessageID       string   `json:"message_id,omitempty"`
	AgentsUsed      []string `json:"agents_used,omitempty"`
	TasksExecuted   int      `json:"tasks_executed,omitempty"`
	PrimaryAgent    string   `json:"primary_agent,omitempty"`
	Complexity      string   `json:"complexity,omitempty"`
	FastPath        bool     `json:"fast_path,omitempty"`
	ExecutionTimeMs int64    `json:"execution_time_ms,omitempty"`
	TokensUsed      int      `json:"tokens_used,omitempty"`
	ToolsExecuted   []string `json:"-"` // internal: tracks which tools ran (for post-hooks)
}

// ── Streaming Types ─────────────────────────────────────────────────────────

// StreamEventType represents the type of a streaming event.
type StreamEventType string

const (
	StreamEventStatus StreamEventType = "status"
	StreamEventDelta  StreamEventType = "delta"
	StreamEventDone   StreamEventType = "done"
	StreamEventError  StreamEventType = "error"
)

// StreamEvent is a single event sent over the SSE stream to the client.
type StreamEvent struct {
	Type       StreamEventType `json:"type"`
	StatusType string          `json:"status_type,omitempty"` // "thinking", "delegating", "synthesizing"
	Message    string          `json:"message,omitempty"`
	Agent      string          `json:"agent,omitempty"`
	Text       string          `json:"text,omitempty"`       // delta text
	MessageID  string          `json:"message_id,omitempty"` // done event
	AgentsUsed []string        `json:"agents_used,omitempty"`
	TokensUsed int             `json:"tokens_used,omitempty"`
	Error      string          `json:"error,omitempty"`
}

// StreamChan is the channel type used for streaming events.
type StreamChan = chan StreamEvent

// newSimpleResult wraps a plain text response into HandleMessageResult.
func newSimpleResult(response string, startTime time.Time) *HandleMessageResult {
	return &HandleMessageResult{
		Response:        response,
		ExecutionTimeMs: time.Since(startTime).Milliseconds(),
	}
}

// buildResultFromPlan populates metadata from a completed plan execution.
func buildResultFromPlan(response string, plan *TaskPlan, results []TaskResult, startTime time.Time, fastPath bool) *HandleMessageResult {
	r := &HandleMessageResult{
		Response:        response,
		ExecutionTimeMs: time.Since(startTime).Milliseconds(),
		FastPath:        fastPath,
		Complexity:      string(plan.Classification.Complexity),
		TasksExecuted:   len(results),
	}
	agentSet := make(map[string]bool)
	for _, step := range plan.Steps {
		agentSet[step.AgentID] = true
	}
	for id := range agentSet {
		r.AgentsUsed = append(r.AgentsUsed, id)
	}
	if len(plan.Steps) > 0 {
		r.PrimaryAgent = plan.Steps[0].AgentID
	}
	for _, result := range results {
		r.TokensUsed += result.TokensUsed
		for _, audit := range result.AuditTrail {
			r.ToolsExecuted = append(r.ToolsExecuted, audit.ToolName)
		}
	}
	return r
}

// FastPathPattern allows bypassing Router LLM for known simple queries
type FastPathPattern struct {
	Signals      []string
	AgentID      string
	Action       string
	DefaultInput map[string]interface{}
}

// GuardrailDecision represents the result of a guardrail check
type GuardrailDecision struct {
	Approved bool   `json:"approved"`
	Reason   string `json:"reason"`
	Level    string `json:"level"` // hard, soft, none
}

// CompanyContext holds company-specific data for routing
type CompanyContext struct {
	CompanyID      string
	CompanyName    string
	EntityType     string
	Jurisdiction   string
	RiskLevel      string
	TrustStates    map[string]TrustState
	RecentActivity []string
}

// ToolCall represents a tool use request from Claude
type ToolCall struct {
	ID    string                 `json:"id"`
	Name  string                 `json:"name"`
	Input map[string]interface{} `json:"input"`
}

// ToolResult represents the result of executing a tool
type ToolResult struct {
	ToolUseID string      `json:"tool_use_id"`
	Content   interface{} `json:"content"`
	IsError   bool        `json:"is_error,omitempty"`
}

// ClaudeMessage represents a message in the Claude API format
type ClaudeMessage struct {
	Role    string        `json:"role"` // user, assistant
	Content []interface{} `json:"content"`
}

// ClaudeRequest represents a request to Claude API
type ClaudeRequest struct {
	Model       string           `json:"model"`
	MaxTokens   int              `json:"max_tokens"`
	Temperature float64          `json:"temperature,omitempty"`
	System      string           `json:"system,omitempty"`
	Messages    []ClaudeMessage  `json:"messages"`
	Tools       []ToolDefinition `json:"tools,omitempty"`
	Stream      bool             `json:"stream,omitempty"`
}

// ClaudeResponse represents a response from Claude API
type ClaudeResponse struct {
	ID           string          `json:"id"`
	Type         string          `json:"type"`
	Role         string          `json:"role"`
	Content      []interface{}   `json:"content"`
	Model        string          `json:"model"`
	StopReason   string          `json:"stop_reason"`
	Usage        ClaudeUsage     `json:"usage"`
}

// ClaudeUsage tracks token usage
type ClaudeUsage struct {
	InputTokens  int `json:"input_tokens"`
	OutputTokens int `json:"output_tokens"`
}

// ── Hub Agent Types ─────────────────────────────────────────────────────────

// SubagentResult holds the output from a subagent delegation.
type SubagentResult struct {
	AgentID    string   `json:"agent_id"`
	Output     string   `json:"output"`
	TokensUsed int      `json:"tokens_used"`
	DurationMs int64    `json:"duration_ms"`
	ToolsCalled []string `json:"tools_called,omitempty"`
	Status     TaskStatus `json:"status"`
	Error      string   `json:"error,omitempty"`
}

// HubConfig holds configuration for the Hub Agent.
type HubConfig struct {
	Model       string  `json:"model"`
	MaxTokens   int     `json:"max_tokens"`
	Temperature float64 `json:"temperature"`
	MaxIterations int   `json:"max_iterations"` // Max tool-calling loop iterations
}

// DefaultHubConfig returns the default hub agent configuration.
func DefaultHubConfig() HubConfig {
	return HubConfig{
		Model:         "claude-opus-4-6",
		MaxTokens:     8192,
		Temperature:   0.3,
		MaxIterations: 10,
	}
}

// AgentInfo describes an agent's public-facing metadata for API responses.
type AgentInfo struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Model       string   `json:"model"`
	Capabilities []string `json:"capabilities"`
	ToolCount   int      `json:"tool_count"`
	MaxTokens   int      `json:"max_tokens"`
}
