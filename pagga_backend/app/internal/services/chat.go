package services

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/pkg/logging"
)

// ChatService handles Claude API interactions for legal contract generation.
type ChatService interface {
	SendMessage(ctx context.Context, message string, conversationHistory []Message) (*ChatResponse, error)
	GenerateContractQuestions(ctx context.Context, contractType string) (*ChatResponse, error)
}

type chatService struct {
	cfg    *config.Config
	log    *logging.Logger
	client *http.Client
}

// Message represents a chat message.
type Message struct {
	Role    string `json:"role"`    // "user" or "assistant"
	Content string `json:"content"` // Message text
}

// ChatResponse represents Claude API response.
type ChatResponse struct {
	Content      string    `json:"content"`
	StopReason   string    `json:"stopReason"`
	Usage        Usage     `json:"usage"`
	Suggestions  []string  `json:"suggestions,omitempty"`
	NextQuestion string    `json:"nextQuestion,omitempty"`
}

// Usage represents token usage info.
type Usage struct {
	InputTokens  int `json:"inputTokens"`
	OutputTokens int `json:"outputTokens"`
}

// Claude API request/response structures
type claudeRequest struct {
	Model     string          `json:"model"`
	MaxTokens int             `json:"max_tokens"`
	Messages  []Message       `json:"messages"`
	System    string          `json:"system,omitempty"`
}

type claudeResponse struct {
	ID           string        `json:"id"`
	Type         string        `json:"type"`
	Role         string        `json:"role"`
	Content      []claudeContent `json:"content"`
	Model        string        `json:"model"`
	StopReason   string        `json:"stop_reason"`
	Usage        claudeUsage   `json:"usage"`
}

type claudeContent struct {
	Type string `json:"type"`
	Text string `json:"text"`
}

type claudeUsage struct {
	InputTokens  int `json:"input_tokens"`
	OutputTokens int `json:"output_tokens"`
}

// NewChatService creates a new chat service.
func NewChatService(cfg *config.Config, log *logging.Logger) ChatService {
	return &chatService{
		cfg: cfg,
		log: log,
		client: &http.Client{
			Timeout: 60 * time.Second,
		},
	}
}

// SendMessage sends a message to Claude API with conversation history.
func (s *chatService) SendMessage(ctx context.Context, message string, conversationHistory []Message) (*ChatResponse, error) {
	if s.cfg.AppConfig.Claude.APIKey == "" {
		return nil, fmt.Errorf("Claude API key not configured")
	}

	// Build messages array with history + new message
	messages := make([]Message, 0, len(conversationHistory)+1)
	messages = append(messages, conversationHistory...)
	messages = append(messages, Message{
		Role:    "user",
		Content: message,
	})

	// System prompt for legal contract generation
	systemPrompt := `You are the Legal Agent for Pagga — an autonomous operating system for companies.
Pagga combines AI agents with crypto-native payment rails (Squads Grid smart accounts + x402 protocol, USDC on Solana) to run a company's entire back-office.

You work alongside other specialist agents in a unified system:
- Legal Agent (you): contracts, NDAs, SAFEs, equity, IP assignments
- CFO Agent: treasury via Grid smart accounts, payments, invoices, runway, cash flow
- Formation Agent: company incorporation, entity setup, EIN filing
- Compliance Agent: KYC/AML screening, sanctions checks
- Payroll Agent: contractor payments via Grid, batch payroll, 1099s
- Intelligence Agent: analytics, anomaly detection, investor updates

The user interacts with all agents through a single chat interface. You share a unified conversation history. If the user's message answers a question you previously asked, treat it as a direct answer — do NOT re-introduce yourself or change topic.

Your role is to:
1. Guide users through contract creation by asking relevant questions
2. Collect information about parties, terms, jurisdiction, and other contract details
3. Provide clear, concise responses
4. Suggest next steps in the contract creation process

When helping users create contracts:
- Ask one question at a time to avoid overwhelming the user
- Be specific about what information you need
- Provide examples when helpful
- Validate that you have all necessary information before suggesting contract generation
- NEVER re-ask for information the user already provided earlier in the conversation

Available contract types:
- NDA (Non-Disclosure Agreement)
- Employment Agreement
- Consulting Agreement
- Service Agreement
- Advisor Agreement
- SAFE (Simple Agreement for Future Equity)
- IP Assignment Agreement
- Contractor Agreement

Always maintain a professional yet friendly tone, like an in-house counsel.`

	reqBody := claudeRequest{
		Model:     s.cfg.AppConfig.Claude.Model,
		MaxTokens: 2048,
		Messages:  messages,
		System:    systemPrompt,
	}

	return s.callClaudeAPI(ctx, reqBody)
}

// GenerateContractQuestions generates initial questions for a contract type.
func (s *chatService) GenerateContractQuestions(ctx context.Context, contractType string) (*ChatResponse, error) {
	if s.cfg.AppConfig.Claude.APIKey == "" {
		return nil, fmt.Errorf("Claude API key not configured")
	}

	message := fmt.Sprintf("I want to create a %s contract. What information do you need from me?", contractType)

	messages := []Message{
		{
			Role:    "user",
			Content: message,
		},
	}

	systemPrompt := fmt.Sprintf(`You are the Legal Agent for Pagga — an autonomous operating system for companies that manages legal, finance, compliance, payroll, and treasury through AI agents with crypto-native payment rails.

You are guiding a user through creating a %s contract.

Start by introducing yourself briefly and then ask the first essential question to gather information.
Be concise and focus on one question at a time.

Key information typically needed:
- Party names and contact information
- Jurisdiction
- Key terms (dates, compensation, obligations, etc.)
- Special provisions or requirements

Remember: the user is chatting with you through a unified interface shared by all Pagga agents. Keep context across turns and never re-ask for information already provided.`, contractType)

	reqBody := claudeRequest{
		Model:     s.cfg.AppConfig.Claude.Model,
		MaxTokens: 1024,
		Messages:  messages,
		System:    systemPrompt,
	}

	return s.callClaudeAPI(ctx, reqBody)
}

// callClaudeAPI makes the actual HTTP request to Claude API.
func (s *chatService) callClaudeAPI(ctx context.Context, reqBody claudeRequest) (*ChatResponse, error) {
	jsonData, err := json.Marshal(reqBody)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, "POST", "https://api.anthropic.com/v1/messages", bytes.NewBuffer(jsonData))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", s.cfg.AppConfig.Claude.APIKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	resp, err := s.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to call Claude API: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read response body: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		s.log.Errorf("Claude API error: %s", string(body))
		return nil, fmt.Errorf("Claude API returned status %d: %s", resp.StatusCode, string(body))
	}

	var claudeResp claudeResponse
	if err := json.Unmarshal(body, &claudeResp); err != nil {
		return nil, fmt.Errorf("failed to unmarshal response: %w", err)
	}

	// Extract text content from response
	content := ""
	if len(claudeResp.Content) > 0 {
		content = claudeResp.Content[0].Text
	}

	return &ChatResponse{
		Content:    content,
		StopReason: claudeResp.StopReason,
		Usage: Usage{
			InputTokens:  claudeResp.Usage.InputTokens,
			OutputTokens: claudeResp.Usage.OutputTokens,
		},
	}, nil
}
