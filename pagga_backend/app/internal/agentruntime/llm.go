package agentruntime

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	ClaudeAPIURL      = "https://api.anthropic.com/v1/messages"
	ClaudeVersion     = "2023-06-01"
	DefaultModel      = "claude-sonnet-4-5-20250929"
	DefaultMaxTokens  = 8192
	DefaultTemp       = 0.7
	RequestTimeout    = 120 * time.Second
)

// ClaudeClient handles all Claude API interactions
type ClaudeClient struct {
	APIKey     string
	HTTPClient *http.Client
}

// NewClaudeClient creates a new Claude API client
func NewClaudeClient(apiKey string) *ClaudeClient {
	return &ClaudeClient{
		APIKey: apiKey,
		HTTPClient: &http.Client{
			Timeout: RequestTimeout,
		},
	}
}

// resolveModel returns the given model if non-empty, otherwise DefaultModel.
func resolveModel(model string) string {
	if model != "" {
		return model
	}
	return DefaultModel
}

// SendMessage sends a message to Claude and returns the text response.
// Pass an empty model string to use DefaultModel.
func (c *ClaudeClient) SendMessage(ctx context.Context, systemPrompt, userMessage, model string) (string, int, error) {
	req := ClaudeRequest{
		Model:       resolveModel(model),
		MaxTokens:   DefaultMaxTokens,
		Temperature: DefaultTemp,
		System:      systemPrompt,
		Messages: []ClaudeMessage{
			{
				Role: "user",
				Content: []interface{}{
					map[string]string{
						"type": "text",
						"text": userMessage,
					},
				},
			},
		},
	}

	resp, err := c.callAPI(ctx, req)
	if err != nil {
		return "", 0, err
	}

	// Extract text from response
	text := extractText(resp.Content)
	tokens := resp.Usage.InputTokens + resp.Usage.OutputTokens

	return text, tokens, nil
}

// SendWithTools sends a message with tool definitions and handles tool calling loop.
// Pass an empty model string to use DefaultModel.
func (c *ClaudeClient) SendWithTools(
	ctx context.Context,
	systemPrompt string,
	messages []ClaudeMessage,
	tools []ToolDefinition,
	maxIterations int,
	model string,
) (*ClaudeResponse, []ToolCall, int, error) {

	totalTokens := 0
	allToolCalls := []ToolCall{}

	for i := 0; i < maxIterations; i++ {
		req := ClaudeRequest{
			Model:       resolveModel(model),
			MaxTokens:   DefaultMaxTokens,
			Temperature: DefaultTemp,
			System:      systemPrompt,
			Messages:    messages,
			Tools:       tools,
		}

		resp, err := c.callAPI(ctx, req)
		if err != nil {
			return nil, nil, totalTokens, fmt.Errorf("API call failed (iteration %d): %w", i+1, err)
		}

		totalTokens += resp.Usage.InputTokens + resp.Usage.OutputTokens

		// Check stop reason
		if resp.StopReason == "end_turn" {
			// No tool use, we're done
			return resp, allToolCalls, totalTokens, nil
		}

		if resp.StopReason == "tool_use" {
			// Extract tool calls from response
			toolCalls := extractToolCalls(resp.Content)
			allToolCalls = append(allToolCalls, toolCalls...)

			// Return for execution - caller will add tool results and continue
			return resp, toolCalls, totalTokens, nil
		}

		if resp.StopReason == "max_tokens" {
			return nil, nil, totalTokens, fmt.Errorf("max tokens reached in iteration %d", i+1)
		}

		// Unexpected stop reason
		return nil, nil, totalTokens, fmt.Errorf("unexpected stop reason: %s", resp.StopReason)
	}

	return nil, nil, totalTokens, fmt.Errorf("max iterations (%d) reached", maxIterations)
}

// ContinueWithToolResults continues conversation after tool execution.
// Pass an empty model string to use DefaultModel.
func (c *ClaudeClient) ContinueWithToolResults(
	ctx context.Context,
	systemPrompt string,
	messages []ClaudeMessage,
	tools []ToolDefinition,
	toolResults []ToolResult,
	model string,
) (*ClaudeResponse, []ToolCall, int, error) {

	// Add tool results to messages as new user message
	toolResultContent := make([]interface{}, len(toolResults))
	for i, result := range toolResults {
		toolResultContent[i] = map[string]interface{}{
			"type":        "tool_result",
			"tool_use_id": result.ToolUseID,
			"content":     result.Content,
			"is_error":    result.IsError,
		}
	}

	messages = append(messages, ClaudeMessage{
		Role:    "user",
		Content: toolResultContent,
	})

	return c.SendWithTools(ctx, systemPrompt, messages, tools, 1, model)
}

// callAPI makes the actual HTTP request to Claude API
func (c *ClaudeClient) callAPI(ctx context.Context, req ClaudeRequest) (*ClaudeResponse, error) {
	jsonBody, err := json.Marshal(req)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request: %w", err)
	}

	httpReq, err := http.NewRequestWithContext(ctx, "POST", ClaudeAPIURL, bytes.NewBuffer(jsonBody))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("x-api-key", c.APIKey)
	httpReq.Header.Set("anthropic-version", ClaudeVersion)

	httpResp, err := c.HTTPClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("HTTP request failed: %w", err)
	}
	defer httpResp.Body.Close()

	body, err := io.ReadAll(httpResp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read response: %w", err)
	}

	if httpResp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API error (status %d): %s", httpResp.StatusCode, string(body))
	}

	var resp ClaudeResponse
	if err := json.Unmarshal(body, &resp); err != nil {
		return nil, fmt.Errorf("failed to unmarshal response: %w", err)
	}

	return &resp, nil
}

// extractText extracts text content from Claude response content blocks
func extractText(content []interface{}) string {
	for _, block := range content {
		if blockMap, ok := block.(map[string]interface{}); ok {
			if blockMap["type"] == "text" {
				if text, ok := blockMap["text"].(string); ok {
					return text
				}
			}
		}
	}
	return ""
}

// extractToolCalls extracts tool_use blocks from Claude response
func extractToolCalls(content []interface{}) []ToolCall {
	var calls []ToolCall

	for _, block := range content {
		if blockMap, ok := block.(map[string]interface{}); ok {
			if blockMap["type"] == "tool_use" {
				call := ToolCall{}

				if id, ok := blockMap["id"].(string); ok {
					call.ID = id
				}
				if name, ok := blockMap["name"].(string); ok {
					call.Name = name
				}
				if input, ok := blockMap["input"].(map[string]interface{}); ok {
					call.Input = input
				}

				calls = append(calls, call)
			}
		}
	}

	return calls
}

// callAPIStream makes a streaming HTTP request to Claude API, returning the raw response body.
// The caller is responsible for closing the returned ReadCloser.
func (c *ClaudeClient) callAPIStream(ctx context.Context, req ClaudeRequest) (io.ReadCloser, error) {
	req.Stream = true

	jsonBody, err := json.Marshal(req)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request: %w", err)
	}

	httpReq, err := http.NewRequestWithContext(ctx, "POST", ClaudeAPIURL, bytes.NewBuffer(jsonBody))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("x-api-key", c.APIKey)
	httpReq.Header.Set("anthropic-version", ClaudeVersion)

	// Use a separate client without Timeout — context handles cancellation for streaming.
	streamClient := &http.Client{}
	httpResp, err := streamClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("HTTP request failed: %w", err)
	}

	if httpResp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(httpResp.Body)
		httpResp.Body.Close()
		return nil, fmt.Errorf("API error (status %d): %s", httpResp.StatusCode, string(body))
	}

	return httpResp.Body, nil
}

// StreamFinalResponse makes a streaming Claude API call, sending text deltas to the events channel
// as they arrive. Returns the reconstructed ClaudeResponse for downstream compatibility.
func (c *ClaudeClient) StreamFinalResponse(
	ctx context.Context,
	req ClaudeRequest,
	events StreamChan,
) (*ClaudeResponse, int, error) {
	body, err := c.callAPIStream(ctx, req)
	if err != nil {
		return nil, 0, err
	}
	defer body.Close()

	// Reconstructed response
	resp := &ClaudeResponse{
		Role: "assistant",
	}
	totalTokens := 0

	// Track content blocks being built
	type contentBlock struct {
		Type  string // "text" or "tool_use"
		Text  string
		ID    string
		Name  string
		Input string // accumulated JSON for tool_use
	}
	var blocks []contentBlock
	var currentBlockIdx int

	scanner := bufio.NewScanner(body)
	// Increase buffer size for large SSE events
	scanner.Buffer(make([]byte, 0, 256*1024), 256*1024)

	var currentEvent string

	for scanner.Scan() {
		line := scanner.Text()

		// SSE format: "event: <type>" then "data: <json>"
		if strings.HasPrefix(line, "event: ") {
			currentEvent = strings.TrimPrefix(line, "event: ")
			continue
		}

		if !strings.HasPrefix(line, "data: ") {
			continue
		}

		data := strings.TrimPrefix(line, "data: ")

		switch currentEvent {
		case "message_start":
			var msg struct {
				Message struct {
					ID    string     `json:"id"`
					Model string     `json:"model"`
					Usage ClaudeUsage `json:"usage"`
				} `json:"message"`
			}
			if err := json.Unmarshal([]byte(data), &msg); err == nil {
				resp.ID = msg.Message.ID
				resp.Model = msg.Message.Model
				totalTokens += msg.Message.Usage.InputTokens
			}

		case "content_block_start":
			var block struct {
				Index        int `json:"index"`
				ContentBlock struct {
					Type string `json:"type"`
					ID   string `json:"id,omitempty"`
					Name string `json:"name,omitempty"`
					Text string `json:"text,omitempty"`
				} `json:"content_block"`
			}
			if err := json.Unmarshal([]byte(data), &block); err == nil {
				currentBlockIdx = block.Index
				cb := contentBlock{
					Type: block.ContentBlock.Type,
					ID:   block.ContentBlock.ID,
					Name: block.ContentBlock.Name,
					Text: block.ContentBlock.Text,
				}
				// Grow blocks slice to accommodate index
				for len(blocks) <= currentBlockIdx {
					blocks = append(blocks, contentBlock{})
				}
				blocks[currentBlockIdx] = cb
			}

		case "content_block_delta":
			var delta struct {
				Index int `json:"index"`
				Delta struct {
					Type        string `json:"type"`
					Text        string `json:"text,omitempty"`
					PartialJSON string `json:"partial_json,omitempty"`
				} `json:"delta"`
			}
			if err := json.Unmarshal([]byte(data), &delta); err == nil {
				idx := delta.Index
				if idx < len(blocks) {
					switch delta.Delta.Type {
					case "text_delta":
						blocks[idx].Text += delta.Delta.Text
						// Send text delta to the events channel
						select {
						case events <- StreamEvent{Type: StreamEventDelta, Text: delta.Delta.Text}:
						case <-ctx.Done():
							return resp, totalTokens, ctx.Err()
						}
					case "input_json_delta":
						blocks[idx].Input += delta.Delta.PartialJSON
					}
				}
			}

		case "content_block_stop":
			// Block is complete — nothing to do, blocks are already accumulated

		case "message_delta":
			var msgDelta struct {
				Delta struct {
					StopReason string `json:"stop_reason"`
				} `json:"delta"`
				Usage struct {
					OutputTokens int `json:"output_tokens"`
				} `json:"usage"`
			}
			if err := json.Unmarshal([]byte(data), &msgDelta); err == nil {
				resp.StopReason = msgDelta.Delta.StopReason
				totalTokens += msgDelta.Usage.OutputTokens
				resp.Usage.OutputTokens = msgDelta.Usage.OutputTokens
			}

		case "message_stop":
			// Stream complete

		case "error":
			var errEvt struct {
				Error struct {
					Type    string `json:"type"`
					Message string `json:"message"`
				} `json:"error"`
			}
			if err := json.Unmarshal([]byte(data), &errEvt); err == nil {
				return nil, totalTokens, fmt.Errorf("streaming error: %s: %s", errEvt.Error.Type, errEvt.Error.Message)
			}
		}
	}

	if err := scanner.Err(); err != nil {
		return nil, totalTokens, fmt.Errorf("stream read error: %w", err)
	}

	// Reconstruct Content from accumulated blocks
	for _, block := range blocks {
		switch block.Type {
		case "text":
			resp.Content = append(resp.Content, map[string]interface{}{
				"type": "text",
				"text": block.Text,
			})
		case "tool_use":
			var inputObj map[string]interface{}
			json.Unmarshal([]byte(block.Input), &inputObj)
			resp.Content = append(resp.Content, map[string]interface{}{
				"type":  "tool_use",
				"id":    block.ID,
				"name":  block.Name,
				"input": inputObj,
			})
		}
	}

	resp.Type = "message"
	return resp, totalTokens, nil
}

// ParseJSONResponse attempts to parse a JSON string from Claude's response
func ParseJSONResponse(text string) (map[string]interface{}, error) {
	// Try to find JSON in the response (Claude might wrap it in markdown)
	start := -1
	end := -1

	for i := 0; i < len(text); i++ {
		if text[i] == '{' && start == -1 {
			start = i
		}
		if text[i] == '}' {
			end = i + 1
		}
	}

	if start == -1 || end == -1 {
		return nil, fmt.Errorf("no JSON found in response")
	}

	jsonStr := text[start:end]

	var result map[string]interface{}
	if err := json.Unmarshal([]byte(jsonStr), &result); err != nil {
		return nil, fmt.Errorf("failed to parse JSON: %w", err)
	}

	return result, nil
}
