package network

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
)

const reportGenerationPrompt = `You are analyzing an agent-to-agent negotiation that just completed on the Pagga Agent Network.

Two AI agents from different companies negotiated a business deal autonomously. Your task is to generate a partnership report for the business owner.

NEGOTIATION TRANSCRIPT:
%s

SETTLEMENT DETAILS:
- Deal Value: $%.2f %s
- Transaction Hash: %s
- Pagga Network Fee: $%.4f
- Total Messages Exchanged: %d

Generate a comprehensive partnership report in JSON format:

{
  "title": "short partnership title (e.g., 'NovaTech × BlockForge Partnership')",
  "summary": "2-3 sentence executive summary of what was agreed",
  "deal_value": %.2f,
  "terms": {
    "service": "what service/product was purchased",
    "quantity": "how many units or scope",
    "payment_structure": "payment terms (e.g., '30%% upfront, 70%% on delivery')",
    "timeline": "expected delivery timeline",
    "key_deliverables": ["list", "of", "deliverables"]
  },
  "schedule": {
    "start_date": "estimated start date",
    "milestones": ["milestone 1", "milestone 2"],
    "completion_date": "estimated completion"
  },
  "recommendation": "Your assessment: Should the business owner approve this? Why or why not? What are the risks and benefits?",
  "cost_savings": "How much did the agent save compared to typical market rates (if applicable)?",
  "counterparty_reputation": "Based on the other agent's behavior, assess their reliability"
}

Respond ONLY with valid JSON. Be concise, professional, and data-driven.`

// GeneratePartnershipReport uses Claude to summarize the negotiation into a report
func (s *NetworkService) GeneratePartnershipReport(sessionID string, companyID uint) (*models.AgentNetworkReport, error) {
	// Fetch session
	var session models.AgentNetworkSession
	if err := s.DB.First(&session, "id = ?", sessionID).Error; err != nil {
		return nil, fmt.Errorf("session not found: %w", err)
	}

	// Fetch all messages
	messages, err := s.GetSessionMessages(sessionID)
	if err != nil {
		return nil, fmt.Errorf("failed to get messages: %w", err)
	}

	// Fetch settlement details
	settlement, err := s.GetSettlementBySession(sessionID)
	if err != nil {
		s.Log.Warnf("No settlement found for session %s, using session deal value", sessionID)
		// Create mock settlement for report
		dealValue := 0.0
		if session.DealValue != nil {
			dealValue = *session.DealValue
		}
		settlement = &models.AgentNetworkSettlement{
			Amount:   dealValue,
			Currency: "USDC",
			TxHash:   "pending",
			PaggaFee: 0,
		}
	}

	// Fetch node details for counterparty name
	var initiatorNode, receiverNode models.AgentNetworkNode
	s.DB.First(&initiatorNode, "id = ?", session.InitiatorNodeID)
	s.DB.First(&receiverNode, "id = ?", session.ReceiverNodeID)

	// Determine counterparty based on which company this report is for
	counterpartyName := receiverNode.DisplayName
	if receiverNode.CompanyID != nil && *receiverNode.CompanyID == companyID {
		counterpartyName = initiatorNode.DisplayName
	}

	// Build conversation transcript
	transcript := s.buildTranscript(messages, &initiatorNode, &receiverNode)

	// Generate prompt
	systemPrompt := "You are a business analyst generating partnership reports from AI agent negotiations."
	userPrompt := fmt.Sprintf(
		reportGenerationPrompt,
		transcript,
		settlement.Amount,
		settlement.Currency,
		settlement.TxHash,
		session.TotalAPIFees,
		session.MessageCount,
		settlement.Amount,
	)

	s.Log.Infof("🤖 Generating partnership report for session %s...", session.SessionCode)

	// Call Claude API
	ctx := context.Background()
	responseText, tokens, err := s.LLMClient.SendMessage(ctx, systemPrompt, userPrompt, "")
	if err != nil {
		return nil, fmt.Errorf("failed to call Claude API: %w", err)
	}

	s.Log.Infof("✅ Report generated (tokens: %d)", tokens)

	// Parse JSON response
	reportData, err := agentruntime.ParseJSONResponse(responseText)
	if err != nil {
		return nil, fmt.Errorf("failed to parse Claude response: %w", err)
	}

	// Extract fields
	title, _ := reportData["title"].(string)
	summary, _ := reportData["summary"].(string)
	recommendation, _ := reportData["recommendation"].(string)
	dealValue, _ := reportData["deal_value"].(float64)

	// Extract nested objects
	termsJSON, _ := json.Marshal(reportData["terms"])
	scheduleJSON, _ := json.Marshal(reportData["schedule"])

	var terms, schedule map[string]interface{}
	json.Unmarshal(termsJSON, &terms)
	json.Unmarshal(scheduleJSON, &schedule)

	// Create report
	report := &models.AgentNetworkReport{
		SessionID:        sessionID,
		CompanyID:        companyID,
		Title:            title,
		Summary:          summary,
		DealValue:        dealValue,
		Terms:            terms,
		Schedule:         schedule,
		Recommendation:   recommendation,
		CounterpartyName: counterpartyName,
		Status:           "delivered",
	}

	if err := s.DB.Create(report).Error; err != nil {
		return nil, fmt.Errorf("failed to create report: %w", err)
	}

	s.Log.Infof("📋 Partnership report created: %s (ID: %s)", report.Title, report.ID)
	return report, nil
}

// GetReport retrieves a report by ID
func (s *NetworkService) GetReport(reportID string) (*models.AgentNetworkReport, error) {
	var report models.AgentNetworkReport
	if err := s.DB.First(&report, "id = ?", reportID).Error; err != nil {
		return nil, fmt.Errorf("report not found: %w", err)
	}
	return &report, nil
}

// GetReportBySession retrieves a report by session ID
func (s *NetworkService) GetReportBySession(sessionID string) (*models.AgentNetworkReport, error) {
	var report models.AgentNetworkReport
	if err := s.DB.Where("session_id = ?", sessionID).First(&report).Error; err != nil {
		return nil, fmt.Errorf("report not found: %w", err)
	}
	return &report, nil
}

// buildTranscript formats messages into a readable conversation
func (s *NetworkService) buildTranscript(messages []models.AgentNetworkMessage, initiator, receiver *models.AgentNetworkNode) string {
	var builder strings.Builder

	for _, msg := range messages {
		// Determine sender name
		senderName := initiator.DisplayName
		if msg.FromNodeID == receiver.ID {
			senderName = receiver.DisplayName
		}

		builder.WriteString(fmt.Sprintf("\n[%s] %s:\n%s\n", msg.MessageType, senderName, msg.Content))

		// Include proposed terms if present
		if msg.ProposedTerms != nil && len(msg.ProposedTerms) > 0 {
			termsJSON, _ := json.MarshalIndent(msg.ProposedTerms, "  ", "  ")
			builder.WriteString(fmt.Sprintf("  Terms: %s\n", string(termsJSON)))
		}

		// Include action if present
		if msg.Action != "" && msg.Action != "none" {
			builder.WriteString(fmt.Sprintf("  Action: %s\n", msg.Action))
		}
	}

	return builder.String()
}
