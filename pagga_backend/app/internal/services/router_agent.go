package services

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// RouterAgent coordinates between specialist agents
type RouterAgent struct {
	db                *gorm.DB
	claude            *AnthropicClient
	agentOrchestrator *AgentOrchestrator
}

// AnthropicClient handles Claude API calls
type AnthropicClient struct {
	APIKey string
}

// NewRouterAgent creates a new router agent
func NewRouterAgent(db *gorm.DB, claudeAPIKey string) *RouterAgent {
	return &RouterAgent{
		db: db,
		claude: &AnthropicClient{
			APIKey: claudeAPIKey,
		},
		agentOrchestrator: NewAgentOrchestrator(db),
	}
}

// RouteRequest intelligently routes a user request to the appropriate agent
func (ra *RouterAgent) RouteRequest(ctx context.Context, userRequest string, userID string) (*AgentResponse, error) {
	// Step 1: Use Claude to determine which agent should handle this
	targetAgent, action, parameters, err := ra.analyzeRequest(userRequest)
	if err != nil {
		return nil, fmt.Errorf("failed to analyze request: %w", err)
	}

	// Step 2: Create agent request
	agentReq := &AgentRequest{
		RequestID:  uuid.New().String(),
		FromAgent:  RouterAgentType,
		ToAgent:    targetAgent,
		Action:     action,
		Parameters: parameters,
		Context: map[string]interface{}{
			"user_id":      userID,
			"user_request": userRequest,
		},
		Priority: "normal",
	}

	// Step 3: Execute the request via orchestrator
	response, err := ra.agentOrchestrator.ExecuteRequest(ctx, agentReq)
	if err != nil {
		return nil, fmt.Errorf("failed to execute request: %w", err)
	}

	// Step 4: Handle handoffs if needed
	if response.Status == "requires_handoff" && response.Handoff != nil {
		return ra.handleHandoff(ctx, response.Handoff)
	}

	return response, nil
}

// analyzeRequest uses Claude to determine routing
func (ra *RouterAgent) analyzeRequest(userRequest string) (AgentType, string, map[string]interface{}, error) {
	prompt := fmt.Sprintf(`You are Pagga's Router Agent — part of an autonomous operating system for companies.
Pagga combines AI agents with crypto-native payment rails (Squads Grid smart accounts + x402 protocol, USDC on Solana) to run a company's entire back-office.

Analyze this user request and determine:
1. Which specialist agent should handle it
2. What action they should take
3. What parameters are needed

Available agents:
- formation_agent: Company incorporation (Delaware/Wyoming C-Corp, LLC), entity compliance, annual reports, EIN filing
- legal_agent: Legal document generation (NDAs, SAFEs, contractor agreements, IP assignments), cap table management, equity events
- compliance_agent: KYC/AML screening, sanctions checks, BOI reports, counterparty verification
- cfo_agent: Treasury via Grid smart accounts, send/receive USDC payments, spending limits, standing orders, cash flow analysis, runway calculation, invoice creation
- payroll_agent: Contractor payments via Grid (USDC on Solana), batch payroll processing, standing orders for recurring pay, 1099 generation
- invoice_agent: Invoice generation with x402 payment endpoints, blockchain payment verification, on-chain settlement
- intelligence_agent: Financial analytics, anomaly detection, investor update drafting, compliance reports

User request: "%s"

Respond ONLY with valid JSON:
{
  "agent": "formation_agent",
  "action": "formation.incorporate",
  "parameters": {
    "company_name": "extracted value"
  },
  "confidence": 0.95
}`, userRequest)

	claudeResponse, err := ra.claude.SendMessage(prompt)
	if err != nil {
		return "", "", nil, err
	}

	// Parse Claude's response
	var analysis struct {
		Agent      string                 `json:"agent"`
		Action     string                 `json:"action"`
		Parameters map[string]interface{} `json:"parameters"`
		Confidence float64                `json:"confidence"`
	}

	if err := json.Unmarshal([]byte(claudeResponse), &analysis); err != nil {
		return "", "", nil, fmt.Errorf("failed to parse Claude response: %w", err)
	}

	// Validate agent type
	agentType := AgentType(analysis.Agent)
	validAgents := []AgentType{FormationAgentType, LegalAgentType, ComplianceAgentType, CFOAgentType, PayrollAgentType, InvoiceAgentType, IntelligenceAgentType}
	valid := false
	for _, a := range validAgents {
		if agentType == a {
			valid = true
			break
		}
	}

	if !valid {
		return "", "", nil, fmt.Errorf("invalid agent type: %s", analysis.Agent)
	}

	return agentType, analysis.Action, analysis.Parameters, nil
}

// handleHandoff handles agent-to-agent handoffs
func (ra *RouterAgent) handleHandoff(ctx context.Context, handoff *AgentHandoff) (*AgentResponse, error) {
	// Create new request for the target agent
	handoffReq := &AgentRequest{
		RequestID:  uuid.New().String(),
		FromAgent:  handoff.FromAgent,
		ToAgent:    handoff.ToAgent,
		Action:     handoff.Trigger,
		Parameters: handoff.Data,
		Context:    handoff.Context,
		Priority:   "normal",
	}

	return ra.agentOrchestrator.ExecuteRequest(ctx, handoffReq)
}

// SendMessage sends a message to Claude API (simplified)
func (ac *AnthropicClient) SendMessage(prompt string) (string, error) {
	// TODO: Implement real Claude API call
	// For now, use simple keyword matching as fallback

	prompt = strings.ToLower(prompt)

	// Simple routing logic
	if strings.Contains(prompt, "incorporate") || strings.Contains(prompt, "llc") || strings.Contains(prompt, "c-corp") {
		return `{"agent": "formation_agent", "action": "formation.incorporate", "parameters": {}, "confidence": 0.90}`, nil
	}

	if strings.Contains(prompt, "document") || strings.Contains(prompt, "agreement") || strings.Contains(prompt, "contract") {
		return `{"agent": "legal_agent", "action": "legal.generate_document", "parameters": {}, "confidence": 0.85}`, nil
	}

	if strings.Contains(prompt, "kyc") || strings.Contains(prompt, "screening") || strings.Contains(prompt, "compliance") {
		return `{"agent": "compliance_agent", "action": "compliance.screen", "parameters": {}, "confidence": 0.85}`, nil
	}

	if strings.Contains(prompt, "payroll") || strings.Contains(prompt, "contractor") {
		return `{"agent": "payroll_agent", "action": "payroll.process", "parameters": {}, "confidence": 0.85}`, nil
	}

	if strings.Contains(prompt, "invoice") || strings.Contains(prompt, "bill") || strings.Contains(prompt, "payment request") {
		return `{"agent": "invoice_agent", "action": "invoice.generate", "parameters": {}, "confidence": 0.90}`, nil
	}

	if strings.Contains(prompt, "report") || strings.Contains(prompt, "analytics") || strings.Contains(prompt, "dashboard") {
		return `{"agent": "intelligence_agent", "action": "intelligence.generate_report", "parameters": {}, "confidence": 0.85}`, nil
	}

	// Default to formation agent for ambiguous requests
	return `{"agent": "formation_agent", "action": "formation.help", "parameters": {}, "confidence": 0.50}`, nil
}
