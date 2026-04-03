package services

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"
)

// AnalyticsAgent provides AI-powered analytics queries
type AnalyticsAgent struct {
	anthropicAPIKey string
	dataStore       *Sp3ndDataStore
}

// Sp3ndDataStore holds the JSON data in memory (could be PostgreSQL later)
type Sp3ndDataStore struct {
	Users     map[string]interface{} `json:"users"`
	Orders    map[string]interface{} `json:"orders"`
	Analytics map[string]interface{} `json:"analytics"`
	Config    map[string]interface{} `json:"config"`
}

// AnalyticsQuery represents a user's natural language question
type AnalyticsQuery struct {
	Question string `json:"question"`
	UserID   string `json:"userId,omitempty"`
	Context  string `json:"context,omitempty"`
}

// AnalyticsResponse represents the agent's structured response
type AnalyticsResponse struct {
	Summary     string                 `json:"summary"`
	Insights    []string               `json:"insights"`
	ChartData   map[string]interface{} `json:"chartData,omitempty"`
	ChartType   string                 `json:"chartType,omitempty"`
	AIInsight   string                 `json:"aiInsight"`
	ActionItems []ActionItem           `json:"actionItems,omitempty"`
	RawData     interface{}            `json:"rawData,omitempty"`
}

// ActionItem represents a suggested action for the user
type ActionItem struct {
	Title       string `json:"title"`
	Description string `json:"description"`
	ActionURL   string `json:"actionUrl,omitempty"`
	Priority    string `json:"priority"` // LOW, MEDIUM, HIGH
}

// ClaudeRequest represents the API request to Claude
type ClaudeRequest struct {
	Model     string          `json:"model"`
	MaxTokens int             `json:"max_tokens"`
	Messages  []ClaudeMessage `json:"messages"`
}

// ClaudeMessage represents a message in the conversation
type ClaudeMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// ClaudeResponse represents Claude's API response
type ClaudeResponse struct {
	Content []struct {
		Text string `json:"text"`
	} `json:"content"`
}

// NewAnalyticsAgent creates a new analytics agent
func NewAnalyticsAgent(dataStore *Sp3ndDataStore) *AnalyticsAgent {
	return &AnalyticsAgent{
		anthropicAPIKey: os.Getenv("ANTHROPIC_API_KEY"),
		dataStore:       dataStore,
	}
}

// LoadDataFromJSON loads the Sp3nd data from JSON file
func LoadDataFromJSON(filePath string) (*Sp3ndDataStore, error) {
	file, err := os.ReadFile(filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to read JSON file: %w", err)
	}

	var store Sp3ndDataStore
	if err := json.Unmarshal(file, &store); err != nil {
		return nil, fmt.Errorf("failed to parse JSON: %w", err)
	}

	return &store, nil
}

// Query processes a natural language analytics query
func (a *AnalyticsAgent) Query(query AnalyticsQuery) (*AnalyticsResponse, error) {
	// Build context from data
	dataContext := a.buildDataContext(query.UserID)

	// Create prompt for Claude
	prompt := a.buildPrompt(query, dataContext)

	// Call Claude API
	claudeResponse, err := a.callClaude(prompt)
	if err != nil {
		return nil, fmt.Errorf("failed to call Claude API: %w", err)
	}

	// Parse Claude's response into structured format
	response, err := a.parseClaudeResponse(claudeResponse)
	if err != nil {
		return nil, fmt.Errorf("failed to parse Claude response: %w", err)
	}

	return response, nil
}

// buildDataContext creates relevant data context for the query
func (a *AnalyticsAgent) buildDataContext(userID string) string {
	var context string

	// Get analytics summary
	if summary, ok := a.dataStore.Analytics["summary"].(map[string]interface{}); ok {
		summaryJSON, _ := json.MarshalIndent(summary, "", "  ")
		context += fmt.Sprintf("Platform Summary:\n%s\n\n", summaryJSON)
	}

	// Get category breakdown
	if categories, ok := a.dataStore.Analytics["categoryBreakdown"].(map[string]interface{}); ok {
		categoriesJSON, _ := json.MarshalIndent(categories, "", "  ")
		context += fmt.Sprintf("Category Breakdown:\n%s\n\n", categoriesJSON)
	}

	// Get country breakdown
	if countries, ok := a.dataStore.Analytics["countryBreakdown"].(map[string]interface{}); ok {
		countriesJSON, _ := json.MarshalIndent(countries, "", "  ")
		context += fmt.Sprintf("Country Breakdown:\n%s\n\n", countriesJSON)
	}

	// If specific user requested, include their data
	if userID != "" {
		if user, ok := a.dataStore.Users[userID].(map[string]interface{}); ok {
			userJSON, _ := json.MarshalIndent(user, "", "  ")
			context += fmt.Sprintf("User Data:\n%s\n\n", userJSON)
		}
	}

	return context
}

// buildPrompt constructs the prompt for Claude
func (a *AnalyticsAgent) buildPrompt(query AnalyticsQuery, dataContext string) string {
	return fmt.Sprintf(`You are the Intelligence Agent for Pagga — an autonomous operating system for companies.
Pagga combines AI agents with crypto-native payment rails (Squads Grid smart accounts + x402 protocol, USDC on Solana) to run a company's entire back-office.

You work alongside other specialist agents in a unified system:
- Legal Agent: contracts, NDAs, SAFEs, equity, IP assignments
- CFO Agent: treasury via Grid smart accounts, payments, invoices, runway, cash flow
- Formation Agent: company incorporation, entity setup, EIN filing
- Compliance Agent: KYC/AML screening, sanctions checks
- Payroll Agent: contractor payments via Grid, batch payroll, 1099s
- Intelligence Agent (you): analytics, anomaly detection, investor updates

Your job is to analyze company financial and operational data and provide actionable insights. Treasury data comes from Grid smart accounts on Solana (real on-chain balances and transaction history).

Here is the current data:

%s

User Question: %s

Please provide a structured JSON response with the following format:
{
  "summary": "A brief 1-2 sentence answer to the question",
  "insights": ["Key insight 1", "Key insight 2", "Key insight 3"],
  "chartData": {
    "labels": ["Label1", "Label2"],
    "datasets": [{"label": "Dataset", "data": [value1, value2]}]
  },
  "chartType": "bar|line|pie|doughnut",
  "aiInsight": "A personalized AI-generated insight with actionable recommendations",
  "actionItems": [
    {
      "title": "Action title",
      "description": "What the user should do",
      "priority": "HIGH|MEDIUM|LOW"
    }
  ]
}

Focus on:
1. Accurate data analysis grounded in the provided data
2. Actionable insights (e.g., "runway is 8 months — consider fundraising")
3. Clear visualizations with appropriate chart types
4. Personalized recommendations tied to the company's stage and financials
5. Flagging risks or anomalies proactively

Respond ONLY with valid JSON, no additional text.`, dataContext, query.Question)
}

// callClaude makes a request to Claude API
func (a *AnalyticsAgent) callClaude(prompt string) (string, error) {
	if a.anthropicAPIKey == "" {
		return "", fmt.Errorf("ANTHROPIC_API_KEY not set")
	}

	reqBody := ClaudeRequest{
		Model:     "claude-sonnet-4-5-20250929",
		MaxTokens: 2048,
		Messages: []ClaudeMessage{
			{
				Role:    "user",
				Content: prompt,
			},
		},
	}

	jsonData, err := json.Marshal(reqBody)
	if err != nil {
		return "", err
	}

	req, err := http.NewRequest("POST", "https://api.anthropic.com/v1/messages", bytes.NewBuffer(jsonData))
	if err != nil {
		return "", err
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", a.anthropicAPIKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("Claude API error: %s - %s", resp.Status, string(body))
	}

	var claudeResp ClaudeResponse
	if err := json.NewDecoder(resp.Body).Decode(&claudeResp); err != nil {
		return "", err
	}

	if len(claudeResp.Content) == 0 {
		return "", fmt.Errorf("empty response from Claude")
	}

	return claudeResp.Content[0].Text, nil
}

// parseClaudeResponse parses Claude's JSON response
func (a *AnalyticsAgent) parseClaudeResponse(claudeText string) (*AnalyticsResponse, error) {
	var response AnalyticsResponse

	// Claude sometimes wraps JSON in markdown code blocks
	claudeText = cleanJSONResponse(claudeText)

	if err := json.Unmarshal([]byte(claudeText), &response); err != nil {
		return nil, fmt.Errorf("failed to parse JSON response: %w - Response: %s", err, claudeText)
	}

	return &response, nil
}

// cleanJSONResponse removes markdown code blocks if present
func cleanJSONResponse(text string) string {
	// Remove ```json and ``` if present
	if bytes.HasPrefix([]byte(text), []byte("```json")) {
		text = text[7:]
	}
	if bytes.HasPrefix([]byte(text), []byte("```")) {
		text = text[3:]
	}
	if bytes.HasSuffix([]byte(text), []byte("```")) {
		text = text[:len(text)-3]
	}
	return string(bytes.TrimSpace([]byte(text)))
}

// GenerateInsights generates financial insights for a user
func (a *AnalyticsAgent) GenerateInsights(userID string) ([]ActionItem, error) {
	query := AnalyticsQuery{
		Question: fmt.Sprintf("Analyze user %s's spending patterns and generate personalized financial insights and recommendations", userID),
		UserID:   userID,
	}

	response, err := a.Query(query)
	if err != nil {
		return nil, err
	}

	return response.ActionItems, nil
}

// GetDashboardData returns pre-formatted dashboard data for a user
func (a *AnalyticsAgent) GetDashboardData(userID string) (*AnalyticsResponse, error) {
	query := AnalyticsQuery{
		Question: "Show me a complete financial health dashboard with spending trends, top categories, and key metrics",
		UserID:   userID,
	}

	return a.Query(query)
}
