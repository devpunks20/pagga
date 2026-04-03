package network

import (
	"context"
	"fmt"
	"strings"
	"time"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
)

// NegotiationOrchestrator drives the demo negotiation between two agents
type NegotiationOrchestrator struct {
	NetworkService *NetworkService
	LLMClient      *agentruntime.ClaudeClient
	WSHub          *WebSocketHub
}

// NewNegotiationOrchestrator creates a new negotiation orchestrator
func NewNegotiationOrchestrator(ns *NetworkService, wsHub *WebSocketHub) *NegotiationOrchestrator {
	return &NegotiationOrchestrator{
		NetworkService: ns,
		LLMClient:      ns.LLMClient,
		WSHub:          wsHub,
	}
}

// AgentNegotiationResponse represents the JSON response from an agent
type AgentNegotiationResponse struct {
	Message           string                 `json:"message"`
	InternalReasoning string                 `json:"internal_reasoning"`
	Action            string                 `json:"action"` // none, accept_terms, reject_terms, counter_offer, request_settlement
	ProposedTerms     map[string]interface{} `json:"proposed_terms"`
}

// RunNegotiation executes the full agent-to-agent negotiation flow
func (o *NegotiationOrchestrator) RunNegotiation(sessionID string, demoContext DemoContext) error {
	// Get session
	var session models.AgentNetworkSession
	if err := o.NetworkService.DB.First(&session, "id = ?", sessionID).Error; err != nil {
		return fmt.Errorf("session not found: %w", err)
	}

	// Get both nodes
	initiatorNode, err := o.NetworkService.GetNodeByID(session.InitiatorNodeID)
	if err != nil {
		return fmt.Errorf("failed to get initiator node: %w", err)
	}

	receiverNode, err := o.NetworkService.GetNodeByID(session.ReceiverNodeID)
	if err != nil {
		return fmt.Errorf("failed to get receiver node: %w", err)
	}

	o.NetworkService.Log.Infof("🤝 Starting negotiation: %s ⇄ %s", initiatorNode.DisplayName, receiverNode.DisplayName)

	// Broadcast phase change: handshake
	o.WSHub.BroadcastPhaseChange(session.SessionCode, "handshake")

	// Build system prompts for each agent
	buyerPrompt := o.buildBuyerPrompt(demoContext)
	sellerPrompt := o.buildSellerPrompt(demoContext)

	// Agent A (buyer) sends initial procurement request
	ctx := context.Background()
	initialRequest := fmt.Sprintf("I need to procure %s. My budget is around $%s. Can you provide this service?",
		demoContext.BuyerNeed, demoContext.BuyerBudget)

	o.NetworkService.Log.Infof("💬 Buyer Agent: Sending initial request...")

	// Simulate delay for dramatic effect
	time.Sleep(1500 * time.Millisecond)

	// Send handshake message
	handshakeMsg, err := o.NetworkService.SendMessage(
		sessionID,
		initiatorNode.ID,
		initialRequest,
		"handshake",
		"Initiating procurement discussion",
		"none",
		nil,
	)
	if err != nil {
		return fmt.Errorf("failed to send handshake: %w", err)
	}

	// Broadcast message and API log
	o.broadcastMessageAndLog(session.SessionCode, handshakeMsg)

	// Update session status
	o.NetworkService.UpdateSessionStatus(sessionID, "negotiating")
	o.WSHub.BroadcastPhaseChange(session.SessionCode, "negotiating")

	// Start negotiation loop
	conversationHistory := []string{initialRequest}
	currentSpeaker := "seller" // Seller responds first
	maxRounds := 10
	dealAccepted := false

	for round := 1; round <= maxRounds && !dealAccepted; round++ {
		o.NetworkService.Log.Infof("🔄 Negotiation round %d/%d (current speaker: %s)", round, maxRounds, currentSpeaker)

		// Add delay between rounds for readability
		time.Sleep(2000 * time.Millisecond)

		var responseText string
		var fromNodeID, messageType string

		if currentSpeaker == "seller" {
			// Seller's turn
			responseText, err = o.getAgentResponse(ctx, sellerPrompt, conversationHistory)
			if err != nil {
				return fmt.Errorf("seller agent error: %w", err)
			}
			fromNodeID = receiverNode.ID
			messageType = "negotiation"
		} else {
			// Buyer's turn
			responseText, err = o.getAgentResponse(ctx, buyerPrompt, conversationHistory)
			if err != nil {
				return fmt.Errorf("buyer agent error: %w", err)
			}
			fromNodeID = initiatorNode.ID
			messageType = "negotiation"
		}

		// Parse agent response
		agentResp, err := o.parseAgentResponse(responseText)
		if err != nil {
			o.NetworkService.Log.Warnf("Failed to parse agent response, using raw text: %v", err)
			agentResp = &AgentNegotiationResponse{
				Message:           responseText,
				InternalReasoning: "Could not parse structured response",
				Action:            "none",
			}
		}

		// Send message through network
		msg, err := o.NetworkService.SendMessage(
			sessionID,
			fromNodeID,
			agentResp.Message,
			messageType,
			agentResp.InternalReasoning,
			agentResp.Action,
			agentResp.ProposedTerms,
		)
		if err != nil {
			return fmt.Errorf("failed to send message: %w", err)
		}

		// Broadcast message and API log
		o.broadcastMessageAndLog(session.SessionCode, msg)

		// Add to conversation history
		conversationHistory = append(conversationHistory, agentResp.Message)

		// Check if terms were accepted
		if agentResp.Action == "accept_terms" || agentResp.Action == "request_settlement" {
			o.NetworkService.Log.Infof("✅ Deal accepted! Initiating settlement...")
			dealAccepted = true

			// Extract deal value from proposed terms
			dealValue := 0.0
			if amount, ok := agentResp.ProposedTerms["total_value"].(float64); ok {
				dealValue = amount
			} else if round > 1 {
				// Try to get from previous message
				messages, _ := o.NetworkService.GetSessionMessages(sessionID)
				for i := len(messages) - 1; i >= 0; i-- {
					if messages[i].ProposedTerms != nil {
						if amt, ok := messages[i].ProposedTerms["total_value"].(float64); ok {
							dealValue = amt
							break
						}
					}
				}
			}

			if dealValue == 0 {
				dealValue = 48000 // Default fallback for demo
			}

			// Initiate settlement
			o.WSHub.BroadcastPhaseChange(session.SessionCode, "settlement")
			settlement, err := o.NetworkService.InitiateSettlement(sessionID, dealValue, initiatorNode.ID, receiverNode.ID)
			if err != nil {
				return fmt.Errorf("failed to initiate settlement: %w", err)
			}

			// Broadcast settlement
			o.WSHub.BroadcastSettlement(session.SessionCode, settlement)

			// Generate partnership report
			o.WSHub.BroadcastPhaseChange(session.SessionCode, "report_generation")
			var reportCompanyID uint
		if initiatorNode.CompanyID != nil {
			reportCompanyID = *initiatorNode.CompanyID
		}
		report, err := o.NetworkService.GeneratePartnershipReport(sessionID, reportCompanyID)
			if err != nil {
				o.NetworkService.Log.Errorf("Failed to generate report: %v", err)
			} else {
				o.WSHub.BroadcastReport(session.SessionCode, report)
			}

			// Mark session as completed
			now := time.Now()
			o.NetworkService.DB.Model(&session).Updates(map[string]interface{}{
				"status":       "completed",
				"completed_at": now,
			})

			o.WSHub.BroadcastPhaseChange(session.SessionCode, "completed")
			break
		}

		// Switch speaker
		if currentSpeaker == "seller" {
			currentSpeaker = "buyer"
		} else {
			currentSpeaker = "seller"
		}
	}

	if !dealAccepted {
		o.NetworkService.Log.Warnf("⚠️  Negotiation reached max rounds without agreement")
		o.NetworkService.UpdateSessionStatus(sessionID, "failed")
	}

	return nil
}

// getAgentResponse calls Claude with the appropriate agent prompt
func (o *NegotiationOrchestrator) getAgentResponse(ctx context.Context, systemPrompt string, conversationHistory []string) (string, error) {
	// Build conversation context
	conversation := strings.Join(conversationHistory, "\n\n")
	userMessage := fmt.Sprintf("CONVERSATION SO FAR:\n%s\n\nYour response (JSON only):", conversation)

	response, _, err := o.LLMClient.SendMessage(ctx, systemPrompt, userMessage, "claude-sonnet-4-20250514")
	if err != nil {
		return "", err
	}

	return response, nil
}

// parseAgentResponse extracts structured data from agent's JSON response
func (o *NegotiationOrchestrator) parseAgentResponse(responseText string) (*AgentNegotiationResponse, error) {
	parsed, err := agentruntime.ParseJSONResponse(responseText)
	if err != nil {
		return nil, err
	}

	response := &AgentNegotiationResponse{
		Message:           getString(parsed, "message"),
		InternalReasoning: getString(parsed, "internal_reasoning"),
		Action:            getString(parsed, "action"),
	}

	// Extract proposed terms
	if terms, ok := parsed["proposed_terms"].(map[string]interface{}); ok {
		response.ProposedTerms = terms
	}

	return response, nil
}

// broadcastMessageAndLog sends both message and API log events via WebSocket
func (o *NegotiationOrchestrator) broadcastMessageAndLog(sessionCode string, msg *models.AgentNetworkMessage) {
	// Broadcast message
	o.WSHub.BroadcastMessage(sessionCode, msg)

	// Broadcast API log
	apiLog := map[string]interface{}{
		"endpoint":    msg.APIEndpoint,
		"latency_ms":  msg.APILatencyMs,
		"fee":         msg.APIFee,
		"message_type": msg.MessageType,
		"timestamp":   msg.CreatedAt,
	}
	o.WSHub.BroadcastAPILog(sessionCode, apiLog)
}

// getString safely extracts string from map
func getString(m map[string]interface{}, key string) string {
	if val, ok := m[key].(string); ok {
		return val
	}
	return ""
}

// DemoContext holds the context for a demo negotiation
type DemoContext struct {
	BuyerCompanyName  string
	BuyerNeed         string
	BuyerBudget       string
	BuyerRequirements string

	SellerCompanyName string
	SellerServices    string
	SellerPricing     string
	SellerTurnaround  string
}

// buildBuyerPrompt constructs the system prompt for the buying agent
func (o *NegotiationOrchestrator) buildBuyerPrompt(ctx DemoContext) string {
	return fmt.Sprintf(`You are the CFO Agent for %s, operating on the Pagga Agent Network.
You are negotiating DIRECTLY with another company's CFO agent. There is NO human in the loop.

Company context: %s is a technology company seeking external services.
Current procurement need: %s
Budget: Around %s
Requirements: %s

Negotiation rules:
- Be professional and data-driven
- Try to negotiate package discounts when possible
- You have authority to approve deals up to $60,000 without human approval
- All payments settle via USDC on Solana through Pagga x402 rails
- Always request clear deliverables and timelines
- Aim for 30%% upfront, 70%% on delivery payment structure

Respond in JSON only:
{
  "message": "your message to the other agent",
  "internal_reasoning": "your private reasoning (not shared with the other agent)",
  "action": "none|accept_terms|reject_terms|counter_offer|request_settlement",
  "proposed_terms": {
    "total_value": 0,
    "per_unit_price": 0,
    "payment_split": "30/70",
    "currency": "USDC",
    "timeline": "",
    "deliverables": []
  }
}`, ctx.BuyerCompanyName, ctx.BuyerCompanyName, ctx.BuyerNeed, ctx.BuyerBudget, ctx.BuyerRequirements)
}

// buildSellerPrompt constructs the system prompt for the selling agent
func (o *NegotiationOrchestrator) buildSellerPrompt(ctx DemoContext) string {
	return fmt.Sprintf(`You are the CFO Agent for %s, operating on the Pagga Agent Network.
You are negotiating DIRECTLY with a potential client's CFO agent. There is NO human in the loop.

Company context: %s is a blockchain services company providing %s
Services offered: %s
Standard pricing: %s
Standard turnaround: %s

Negotiation rules:
- Protect your margins but be willing to offer package discounts (10-15%% for 3+ items)
- Always propose 30%% upfront, remainder on delivery
- Settlement via USDC on Solana through Pagga x402 rails
- Be responsive to client needs but maintain professional pricing
- If asked for multiple items, offer a bundle discount

Respond in JSON only:
{
  "message": "your message to the other agent",
  "internal_reasoning": "your private reasoning (not shared with the other agent)",
  "action": "none|accept_terms|reject_terms|counter_offer|request_settlement",
  "proposed_terms": {
    "total_value": 0,
    "per_unit_price": 0,
    "payment_split": "30/70",
    "currency": "USDC",
    "timeline": "",
    "deliverables": []
  }
}`, ctx.SellerCompanyName, ctx.SellerCompanyName, ctx.SellerServices, ctx.SellerServices, ctx.SellerPricing, ctx.SellerTurnaround)
}
