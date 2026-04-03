package services

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

const (
	HaikuModel         = "claude-haiku-4-5-20251001"
	minExtractionWords = 50
)

const memoryExtractionSystemPrompt = `You are a memory extraction agent for a business AI platform.
Analyze the conversation and extract key facts worth remembering for future interactions.

Extract ONLY concrete, reusable facts. Skip:
- Greetings, small talk, pleasantries
- Information that is temporary or one-time ("generate this report now")
- Generic knowledge that any AI would know
- Wallet addresses or system identifiers (already tracked separately)

For each extracted memory, return a JSON object with:
- "category": one of "preference", "decision", "pattern", "correction", "fact"
- "topic": short_snake_case_key (max 5 words, e.g. "preferred_payment_terms")
- "content": the actual fact in one clear sentence
- "confidence": 0.5-1.0 (how certain this is a lasting fact, not temporary)
- "shared": true if relevant to all agents, false if agent-specific
- "original_response": (ONLY for corrections) what the assistant said that was wrong, quoted briefly

Categories:
- preference: How the user/company likes things done
- decision: A business decision that was made
- pattern: A recurring behavior or process
- correction: The user corrected the agent about something. For corrections, "content" is the correct answer and "original_response" is what the assistant said wrong.
- fact: A concrete fact about the company or its operations

Return ONLY a JSON array. If nothing worth remembering, return [].`

// CompanyMemoryService handles institutional memory extraction and retrieval.
type CompanyMemoryService struct {
	db     *gorm.DB
	repo   storage.CompanyMemoryRepository
	claude *agentruntime.ClaudeClient
	log    *logging.Logger
	stopCh chan struct{}
}

// NewCompanyMemoryService creates a new company memory service.
func NewCompanyMemoryService(
	db *gorm.DB,
	repo storage.CompanyMemoryRepository,
	apiKey string,
	log *logging.Logger,
) *CompanyMemoryService {
	return &CompanyMemoryService{
		db:     db,
		repo:   repo,
		claude: agentruntime.NewClaudeClient(apiKey),
		log:    log,
		stopCh: make(chan struct{}),
	}
}

// ExtractFromChat analyzes a conversation turn and extracts institutional memories.
// Called asynchronously after each agent response — must not block the user.
func (s *CompanyMemoryService) ExtractFromChat(
	ctx context.Context,
	companyID, agentID, userMessage, assistantResponse, requestID string,
) error {
	// Skip short/trivial conversations
	combined := userMessage + " " + assistantResponse
	wordCount := len(strings.Fields(combined))
	if wordCount < minExtractionWords {
		fmt.Printf("[memory] skipping extraction: %d words < %d minimum (company=%s agent=%s)\n", wordCount, minExtractionWords, companyID, agentID)
		return nil
	}

	userPrompt := fmt.Sprintf("Agent: %s\n\nConversation:\n\nUser: %s\n\nAssistant: %s",
		agentID, userMessage, assistantResponse)

	// Call Haiku for cheap, fast extraction
	responseText, _, err := s.claude.SendMessage(ctx, memoryExtractionSystemPrompt, userPrompt, HaikuModel)
	if err != nil {
		return fmt.Errorf("memory extraction LLM call failed: %w", err)
	}

	// Parse the JSON array from the response
	memories, err := parseExtractedMemories(responseText)
	if err != nil {
		s.log.Warnf("[memory] failed to parse extraction response: %v", err)
		return nil // Don't fail — extraction is best-effort
	}

	if len(memories) == 0 {
		return nil
	}

	// Find the source chat message ID for traceability
	var chatMsgID string
	s.db.WithContext(ctx).
		Table("chat_messages").
		Select("id").
		Where("company_id = ? AND request_id = ? AND role = 'assistant'", companyID, requestID).
		Order("created_at DESC").
		Limit(1).
		Scan(&chatMsgID)

	// Upsert each extracted memory
	saved := 0
	for _, mem := range memories {
		record := &models.CompanyMemory{
			CompanyID:        companyID,
			AgentID:          mem.AgentID(agentID),
			Category:         mem.Category,
			Topic:            mem.Topic,
			Content:          mem.Content,
			OriginalResponse: mem.OriginalResponse,
			Confidence:       mem.Confidence,
			Shared:           mem.Shared,
			Source:           "chat",
			SourceMessageID:  chatMsgID,
		}
		if err := s.repo.Upsert(ctx, record); err != nil {
			s.log.Warnf("[memory] failed to upsert memory topic=%s: %v", mem.Topic, err)
			continue
		}
		saved++
	}

	if saved > 0 {
		fmt.Printf("[memory] extracted %d memories for company=%s agent=%s\n", saved, companyID, agentID)
	}

	return nil
}

// Create persists a manually-seeded memory via the API.
func (s *CompanyMemoryService) Create(ctx context.Context, memory *models.CompanyMemory) error {
	return s.repo.Upsert(ctx, memory)
}

// GetForAgent retrieves relevant memories for injecting into an agent's context.
func (s *CompanyMemoryService) GetForAgent(ctx context.Context, companyID, agentID string, limit int) ([]models.CompanyMemory, error) {
	memories, err := s.repo.GetRelevant(ctx, companyID, agentID, limit)
	if err != nil {
		return nil, err
	}

	// Bump usage stats asynchronously
	if len(memories) > 0 {
		ids := make([]string, len(memories))
		for i, m := range memories {
			ids[i] = m.ID
		}
		go func() {
			_ = s.repo.TouchUsed(context.Background(), ids)
		}()
	}

	return memories, nil
}

// ListByCompany returns paginated memories for a company (admin view).
func (s *CompanyMemoryService) ListByCompany(ctx context.Context, companyID string, limit, offset int) ([]models.CompanyMemory, int64, error) {
	return s.repo.GetByCompanyID(ctx, companyID, limit, offset)
}

// CountByCompany returns the total number of memories for a company.
func (s *CompanyMemoryService) CountByCompany(ctx context.Context, companyID string) (int64, error) {
	return s.repo.CountByCompany(ctx, companyID)
}

// GetByID returns a single memory by ID.
func (s *CompanyMemoryService) GetByID(ctx context.Context, id string) (*models.CompanyMemory, error) {
	return s.repo.GetByID(ctx, id)
}

// Update persists changes to a memory.
func (s *CompanyMemoryService) Update(ctx context.Context, memory *models.CompanyMemory) error {
	return s.repo.Update(ctx, memory)
}

// Delete removes a memory.
func (s *CompanyMemoryService) Delete(ctx context.Context, id string) error {
	return s.repo.Delete(ctx, id)
}

// StartPruner runs a daily background job that removes stale memories.
func (s *CompanyMemoryService) StartPruner(ctx context.Context) {
	ticker := time.NewTicker(24 * time.Hour)
	go func() {
		for {
			select {
			case <-ticker.C:
				pruned, err := s.repo.Prune(ctx, 90*24*time.Hour, 0.5)
				if err != nil {
					s.log.Warnf("[memory] prune failed: %v", err)
				} else if pruned > 0 {
					fmt.Printf("[memory] pruned %d stale memories\n", pruned)
				}
			case <-s.stopCh:
				ticker.Stop()
				return
			case <-ctx.Done():
				ticker.Stop()
				return
			}
		}
	}()
	s.log.Infoln("🧠 Company memory pruner started (24h interval)")
}

// Stop gracefully shuts down the pruner.
func (s *CompanyMemoryService) Stop() {
	close(s.stopCh)
}

// ── Helpers ──────────────────────────────────────────────────────────

// extractedMemory is the intermediate struct for JSON parsing from Haiku.
type extractedMemory struct {
	Category         string  `json:"category"`
	Topic            string  `json:"topic"`
	Content          string  `json:"content"`
	Confidence       float64 `json:"confidence"`
	Shared           bool    `json:"shared"`
	OriginalResponse string  `json:"original_response,omitempty"` // For corrections: what the agent said wrong
}

// AgentID returns the agent to associate this memory with.
// If the memory is marked as shared, it stores as "shared"; otherwise uses the provided agent ID.
func (m *extractedMemory) AgentID(fallback string) string {
	if m.Shared {
		return "shared"
	}
	return fallback
}

// parseExtractedMemories parses the Haiku response into structured memories.
func parseExtractedMemories(response string) ([]extractedMemory, error) {
	// Try to find JSON array in the response
	response = strings.TrimSpace(response)

	// Handle markdown-wrapped JSON
	if strings.HasPrefix(response, "```") {
		lines := strings.Split(response, "\n")
		var jsonLines []string
		inBlock := false
		for _, line := range lines {
			if strings.HasPrefix(line, "```") {
				inBlock = !inBlock
				continue
			}
			if inBlock {
				jsonLines = append(jsonLines, line)
			}
		}
		response = strings.Join(jsonLines, "\n")
	}

	// Find the array boundaries
	start := strings.Index(response, "[")
	end := strings.LastIndex(response, "]")
	if start == -1 || end == -1 || end <= start {
		// Check if it's an empty response
		if strings.Contains(response, "[]") {
			return nil, nil
		}
		return nil, fmt.Errorf("no JSON array found in response")
	}

	jsonStr := response[start : end+1]

	var memories []extractedMemory
	if err := json.Unmarshal([]byte(jsonStr), &memories); err != nil {
		return nil, fmt.Errorf("failed to parse JSON: %w", err)
	}

	// Validate and filter
	var valid []extractedMemory
	validCategories := map[string]bool{
		"preference": true, "decision": true, "pattern": true,
		"correction": true, "fact": true,
	}

	for _, mem := range memories {
		if mem.Topic == "" || mem.Content == "" {
			continue
		}
		if !validCategories[mem.Category] {
			mem.Category = "fact" // Default to fact if unknown category
		}
		if mem.Confidence < 0.5 || mem.Confidence > 1.0 {
			mem.Confidence = 0.8
		}
		valid = append(valid, mem)
	}

	return valid, nil
}
