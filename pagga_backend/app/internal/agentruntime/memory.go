package agentruntime

import (
	"context"
	"fmt"
	"strings"
	"time"

	"pagga_backend/app/internal/models"

	"gorm.io/gorm"
)

// EmbeddingProvider is the interface Memory needs for query embedding at search time.
type EmbeddingProvider interface {
	EmbedText(ctx context.Context, text string) ([]float32, error)
	Configured() bool
}

// KBSearcher is the interface Memory needs for vector similarity search.
type KBSearcher interface {
	SearchSimilar(ctx context.Context, companyID string, embedding []float32, limit int) ([]models.KBChunk, error)
}

// Memory assembles context from database for agents
type Memory struct {
	db               *gorm.DB
	embeddingService EmbeddingProvider
	kbRepo           KBSearcher
}

// NewMemory creates a new memory instance
func NewMemory(db *gorm.DB) *Memory {
	return &Memory{db: db}
}

// SetEmbeddingService sets the embedding provider for RAG queries.
func (m *Memory) SetEmbeddingService(svc EmbeddingProvider) {
	m.embeddingService = svc
}

// SetKBRepository sets the knowledge base repository for vector search.
func (m *Memory) SetKBRepository(repo KBSearcher) {
	m.kbRepo = repo
}

// AssembleRouterContext pulls company data for router decision-making
func (m *Memory) AssembleRouterContext(ctx context.Context, companyID string) (*CompanyContext, error) {
	context := &CompanyContext{
		CompanyID:      companyID,
		TrustStates:    make(map[string]TrustState),
		RecentActivity: []string{},
	}

	// Get company details
	var company struct {
		Name         string `gorm:"column:name"`
		LegalName    string `gorm:"column:legal_name"`
		CompanyType  string `gorm:"column:company_type"`
		State        string `gorm:"column:state"`
	}

	err := m.db.WithContext(ctx).
		Table("companies").
		Select("name, legal_name, company_type, state").
		Where("external_id = ?", companyID).
		First(&company).Error

	if err != nil && err != gorm.ErrRecordNotFound {
		return nil, fmt.Errorf("failed to fetch company: %w", err)
	}

	context.CompanyName = company.Name
	if context.CompanyName == "" {
		context.CompanyName = company.LegalName
	}
	context.EntityType = company.CompanyType
	context.Jurisdiction = company.State

	// Get trust states
	var trustStates []struct {
		AgentID         string  `gorm:"column:agent_id"`
		Level           int     `gorm:"column:level"`
		SuccessCount    int     `gorm:"column:success_count"`
		CorrectionCount int     `gorm:"column:correction_count"`
		CorrectionRate  float64 `gorm:"column:correction_rate"`
		ThresholdAmount float64 `gorm:"column:threshold_amount"`
	}

	m.db.WithContext(ctx).
		Table("trust_states").
		Select("agent_id, level, success_count, correction_count, correction_rate, threshold_amount").
		Where("company_id = ?", companyID).
		Find(&trustStates)

	for _, ts := range trustStates {
		context.TrustStates[ts.AgentID] = TrustState{
			AgentID:         ts.AgentID,
			Level:           ts.Level,
			SuccessCount:    ts.SuccessCount,
			CorrectionCount: ts.CorrectionCount,
			CorrectionRate:  ts.CorrectionRate,
			ThresholdAmount: ts.ThresholdAmount,
		}
	}

	// Get recent transactions (last 7 days)
	var transactions []struct {
		Type     string  `gorm:"column:type"`
		Amount   float64 `gorm:"column:amount"`
		Currency string  `gorm:"column:currency"`
		Category string  `gorm:"column:category"`
	}

	m.db.WithContext(ctx).
		Table("transactions").
		Select("type, amount, currency, category").
		Where("company_id = ? AND created_at > NOW() - INTERVAL '7 days'", companyID).
		Order("created_at DESC").
		Limit(20).
		Find(&transactions)

	for _, txn := range transactions {
		activity := fmt.Sprintf("%s $%.2f %s (%s)", txn.Type, txn.Amount, txn.Currency, txn.Category)
		context.RecentActivity = append(context.RecentActivity, activity)
	}

	return context, nil
}

// AssembleAgentContext pulls relevant data for a specific agent based on MemoryScopes.
// The query parameter is the user's message, used by RAG scopes for similarity search.
func (m *Memory) AssembleAgentContext(
	ctx context.Context,
	companyID string,
	scopes []MemoryScope,
	query string,
) (string, error) {

	var contextParts []string

	for _, scope := range scopes {
		text, err := m.assembleScopeData(ctx, companyID, scope, query)
		if err != nil {
			// Log error but continue with other scopes
			continue
		}
		if text != "" {
			contextParts = append(contextParts, text)
		}
	}

	return strings.Join(contextParts, "\n\n"), nil
}

// assembleScopeData pulls data for a single memory scope
func (m *Memory) assembleScopeData(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
	query string,
) (string, error) {

	switch scope.Table {
	case "transactions":
		return m.assembleTransactions(ctx, companyID, scope)
	case "treasury_transactions":
		return m.assembleTreasuryTransactions(ctx, companyID, scope)
	case "counterparties":
		return m.assembleCounterparties(ctx, companyID, scope)
	case "chat_messages":
		return m.assembleChatHistory(ctx, companyID, scope)
	case "company_wallet":
		return m.assembleCompanyWallet(ctx, companyID, scope)
	case "entities":
		return m.assembleEntityData(ctx, companyID, scope)
	case "company_memory":
		return m.assembleCompanyMemory(ctx, companyID, scope)
	case "knowledge_base":
		return m.assembleKnowledgeBase(ctx, companyID, scope, query)
	default:
		return "", nil
	}
}

// assembleTransactions formats recent transactions as text
func (m *Memory) assembleTransactions(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
) (string, error) {

	var transactions []struct {
		Type        string  `gorm:"column:type"`
		Amount      float64 `gorm:"column:amount"`
		Currency    string  `gorm:"column:currency"`
		Category    string  `gorm:"column:category"`
		Description string  `gorm:"column:description"`
		CreatedAt   string  `gorm:"column:created_at"`
	}

	query := m.db.WithContext(ctx).
		Table("transactions").
		Select("type, amount, currency, category, description, created_at::text").
		Where("company_id = ?", companyID)

	if scope.OrderBy != "" {
		query = query.Order(scope.OrderBy)
	} else {
		query = query.Order("created_at DESC")
	}

	if scope.Limit > 0 {
		query = query.Limit(scope.Limit)
	}

	if err := query.Find(&transactions).Error; err != nil {
		return "", err
	}

	if len(transactions) == 0 {
		return "No recent transactions.", nil
	}

	var lines []string
	lines = append(lines, "## Recent Transactions")

	for _, txn := range transactions {
		line := fmt.Sprintf("- %s: $%.2f %s (%s) - %s",
			txn.Type, txn.Amount, txn.Currency, txn.Category, txn.Description)
		lines = append(lines, line)
	}

	return strings.Join(lines, "\n"), nil
}

// assembleCounterparties formats active counterparties as text
func (m *Memory) assembleCounterparties(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
) (string, error) {

	var counterparties []struct {
		Name            string `gorm:"column:name"`
		Type            string `gorm:"column:type"`
		Country         string `gorm:"column:country"`
		ScreeningResult string `gorm:"column:screening_result"`
	}

	query := m.db.WithContext(ctx).
		Table("counterparties").
		Select("name, type, country, screening_result").
		Where("company_id = ?", companyID)

	if scope.Limit > 0 {
		query = query.Limit(scope.Limit)
	}

	if err := query.Find(&counterparties).Error; err != nil {
		return "", err
	}

	if len(counterparties) == 0 {
		return "", nil
	}

	var lines []string
	lines = append(lines, "## Active Counterparties")

	for _, cp := range counterparties {
		line := fmt.Sprintf("- %s (%s, %s) - Status: %s",
			cp.Name, cp.Type, cp.Country, cp.ScreeningResult)
		lines = append(lines, line)
	}

	return strings.Join(lines, "\n"), nil
}

// assembleChatHistory formats recent chat messages
func (m *Memory) assembleChatHistory(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
) (string, error) {

	var messages []struct {
		Role    string `gorm:"column:role"`
		Content string `gorm:"column:content"`
	}

	query := m.db.WithContext(ctx).
		Table("chat_messages").
		Select("role, content").
		Where("company_id = ?", companyID)

	if scope.OrderBy != "" {
		query = query.Order(scope.OrderBy)
	} else {
		query = query.Order("created_at DESC")
	}

	if scope.Limit > 0 {
		query = query.Limit(scope.Limit)
	}

	if err := query.Find(&messages).Error; err != nil {
		return "", err
	}

	if len(messages) == 0 {
		return "", nil
	}

	var lines []string
	lines = append(lines, "## Recent Conversation")

	// Reverse to show oldest first
	for i := len(messages) - 1; i >= 0; i-- {
		msg := messages[i]
		prefix := "User:"
		if msg.Role == "assistant" {
			prefix = "Assistant:"
		}
		lines = append(lines, fmt.Sprintf("%s %s", prefix, msg.Content))
	}

	return strings.Join(lines, "\n"), nil
}

// assembleTreasuryTransactions formats recent treasury transactions as text
func (m *Memory) assembleTreasuryTransactions(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
) (string, error) {

	var transactions []struct {
		Type             string  `gorm:"column:type"`
		Amount           float64 `gorm:"column:amount"`
		TokenSymbol      string  `gorm:"column:token_symbol"`
		Category         string  `gorm:"column:category"`
		CounterpartyName string  `gorm:"column:counterparty_name"`
		Description      string  `gorm:"column:description"`
		Status           string  `gorm:"column:status"`
		CreatedAt        string  `gorm:"column:created_at"`
	}

	query := m.db.WithContext(ctx).
		Table("treasury_transactions").
		Select("type, amount, token_symbol, category, counterparty_name, description, status, created_at::text").
		Where("company_id = (SELECT id FROM companies WHERE external_id = ?)", companyID)

	if scope.OrderBy != "" {
		query = query.Order(scope.OrderBy)
	} else {
		query = query.Order("created_at DESC")
	}

	if scope.Limit > 0 {
		query = query.Limit(scope.Limit)
	}

	if err := query.Find(&transactions).Error; err != nil {
		return "", err
	}

	if len(transactions) == 0 {
		return "No treasury transactions yet.", nil
	}

	var lines []string
	lines = append(lines, "## Treasury Transactions")

	for _, txn := range transactions {
		counterparty := ""
		if txn.CounterpartyName != "" {
			counterparty = fmt.Sprintf(" - %s", txn.CounterpartyName)
		}
		line := fmt.Sprintf("- %s: %.2f %s (%s)%s - %s [%s]",
			txn.Type, txn.Amount, txn.TokenSymbol, txn.Category, counterparty, txn.Description, txn.Status)
		lines = append(lines, line)
	}

	return strings.Join(lines, "\n"), nil
}

// assembleCompanyWallet formats company wallet info as text
func (m *Memory) assembleCompanyWallet(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
) (string, error) {

	var wallet struct {
		WalletAddress string `gorm:"column:wallet_address"`
		Network       string `gorm:"column:network"`
		NetworkID     string `gorm:"column:network_id"`
		Label         string `gorm:"column:label"`
		Status        string `gorm:"column:status"`
	}

	err := m.db.WithContext(ctx).
		Table("company_wallets").
		Select("wallet_address, network, network_id, label, status").
		Where("company_id = (SELECT id FROM companies WHERE external_id = ?) AND is_primary = ?", companyID, true).
		First(&wallet).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return "", nil
		}
		return "", err
	}

	var balances []struct {
		TokenSymbol string  `gorm:"column:token_symbol"`
		Balance     float64 `gorm:"column:balance"`
	}

	m.db.WithContext(ctx).
		Table("treasury_balances").
		Select("token_symbol, balance").
		Where("company_id = (SELECT id FROM companies WHERE external_id = ?)", companyID).
		Find(&balances)

	var lines []string
	lines = append(lines, "## Company Wallet")
	lines = append(lines, fmt.Sprintf("Address: %s", wallet.WalletAddress))
	lines = append(lines, fmt.Sprintf("Network: %s (%s)", wallet.Network, wallet.NetworkID))
	lines = append(lines, fmt.Sprintf("Label: %s | Status: %s", wallet.Label, wallet.Status))

	if len(balances) > 0 {
		lines = append(lines, "\n### Balances")
		for _, bal := range balances {
			lines = append(lines, fmt.Sprintf("- %s: %.2f", bal.TokenSymbol, bal.Balance))
		}
	} else {
		lines = append(lines, "\n### Balances")
		lines = append(lines, "No balances yet (wallet created, awaiting first transaction)")
	}

	lines = append(lines, "\nx402 Payment Protocol: Enabled (USDC on Solana Devnet)")

	return strings.Join(lines, "\n"), nil
}

// ChatMessageRecord is a structured chat message for multi-turn injection
type ChatMessageRecord struct {
	Role    string
	Content string
}

// GetChatMessages retrieves recent chat messages in chronological order.
// Used to build multi-turn Claude message history for conversational agents.
func (m *Memory) GetChatMessages(ctx context.Context, companyID string, limit int) ([]ChatMessageRecord, error) {
	var rows []struct {
		Role    string `gorm:"column:role"`
		Content string `gorm:"column:content"`
	}

	err := m.db.WithContext(ctx).
		Table("chat_messages").
		Select("role, content").
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Limit(limit).
		Find(&rows).Error

	if err != nil {
		return nil, err
	}

	// Reverse to chronological order
	result := make([]ChatMessageRecord, len(rows))
	for i, row := range rows {
		result[len(rows)-1-i] = ChatMessageRecord{
			Role:    row.Role,
			Content: row.Content,
		}
	}

	return result, nil
}

// assembleEntityData formats company entity/formation data as text
func (m *Memory) assembleEntityData(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
) (string, error) {

	var entities []struct {
		ID         string `gorm:"column:id"`
		Name       string `gorm:"column:name"`
		EntityType string `gorm:"column:entity_type"`
		State      string `gorm:"column:state"`
		Status     string `gorm:"column:status"`
		EIN        string `gorm:"column:ein"`
		CreatedAt  string `gorm:"column:created_at"`
	}

	query := m.db.WithContext(ctx).
		Table("entities").
		Select("id, name, entity_type, state, status, ein, created_at::text").
		Where("company_id = (SELECT id FROM companies WHERE external_id = ?)", companyID).
		Order("created_at DESC")

	if scope.Limit > 0 {
		query = query.Limit(scope.Limit)
	}

	if err := query.Find(&entities).Error; err != nil {
		return "", err
	}

	if len(entities) == 0 {
		return "", nil
	}

	var lines []string
	lines = append(lines, "## Company Entities")

	for _, entity := range entities {
		ein := "Not assigned"
		if entity.EIN != "" {
			ein = entity.EIN
		}
		lines = append(lines, fmt.Sprintf("- %s (%s, %s) - Status: %s | EIN: %s | ID: %s",
			entity.Name, entity.EntityType, entity.State, entity.Status, ein, entity.ID))
	}

	// Also pull entity members (officers/founders) for the most recent entity
	if len(entities) > 0 {
		var members []struct {
			Name  string `gorm:"column:name"`
			Title string `gorm:"column:title"`
			Email string `gorm:"column:email"`
		}

		m.db.WithContext(ctx).
			Table("entity_members").
			Select("name, title, email").
			Where("entity_id = ?", entities[0].ID).
			Find(&members)

		if len(members) > 0 {
			lines = append(lines, "\n### Officers/Founders")
			for _, member := range members {
				lines = append(lines, fmt.Sprintf("- %s (%s) - %s", member.Name, member.Title, member.Email))
			}
		}
	}

	return strings.Join(lines, "\n"), nil
}

// assembleCompanyMemory formats institutional memories for agent context injection.
// Memories are fetched by relevance score and formatted as a markdown section.
// The scope.Filters[0] should contain the agent ID for scoping.
func (m *Memory) assembleCompanyMemory(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
) (string, error) {

	// Determine which agent we're loading memories for
	agentID := "shared"
	if len(scope.Filters) > 0 {
		agentID = scope.Filters[0]
	}

	limit := scope.Limit
	if limit <= 0 {
		limit = 10
	}

	var memories []struct {
		ID               string    `gorm:"column:id"`
		AgentID          string    `gorm:"column:agent_id"`
		Category         string    `gorm:"column:category"`
		Topic            string    `gorm:"column:topic"`
		Content          string    `gorm:"column:content"`
		OriginalResponse string    `gorm:"column:original_response"`
		Confidence       float64   `gorm:"column:confidence"`
		UseCount         int       `gorm:"column:use_count"`
		UpdatedAt        time.Time `gorm:"column:updated_at"`
	}

	// Corrections get a +0.15 boost so they surface more reliably
	err := m.db.WithContext(ctx).
		Table("company_memories").
		Select("id, agent_id, category, topic, content, original_response, confidence, use_count, updated_at").
		Where("company_id = ? AND (agent_id = ? OR shared = true)", companyID, agentID).
		Order(`(
			confidence * 0.4
			+ LEAST(use_count::float / 10.0, 1.0) * 0.3
			+ CASE WHEN last_used_at IS NOT NULL
				THEN GREATEST(1.0 - EXTRACT(EPOCH FROM (NOW() - last_used_at)) / (90.0 * 86400.0), 0.0)
				ELSE 0.3 END * 0.3
			+ CASE WHEN category = 'correction' THEN 0.15 ELSE 0.0 END
		) DESC`).
		Limit(limit).
		Find(&memories).Error

	if err != nil {
		return "", err
	}

	if len(memories) == 0 {
		return "", nil
	}

	// Format as markdown, respecting token cap
	maxChars := 3200
	if scope.TokenCap > 0 {
		maxChars = scope.TokenCap * 4 // Rough chars-per-token estimate
	}

	// Split corrections from other memories for distinct formatting
	type memEntry struct {
		ID               string
		Category         string
		Topic            string
		Content          string
		OriginalResponse string
	}
	var corrections []memEntry
	var regular []memEntry
	for _, mem := range memories {
		entry := memEntry{
			ID:               mem.ID,
			Category:         mem.Category,
			Topic:            mem.Topic,
			Content:          mem.Content,
			OriginalResponse: mem.OriginalResponse,
		}
		if mem.Category == "correction" {
			corrections = append(corrections, entry)
		} else {
			regular = append(regular, entry)
		}
	}

	var lines []string
	var ids []string
	totalChars := 0

	// Corrections go first as few-shot examples
	if len(corrections) > 0 {
		lines = append(lines, "## Previous Corrections (DO NOT repeat these mistakes)")
		lines = append(lines, "")
		for i, c := range corrections {
			var line string
			if c.OriginalResponse != "" {
				line = fmt.Sprintf("%d. **%s**: I previously said: \"%s\". The user corrected me: %s",
					i+1, c.Topic, c.OriginalResponse, c.Content)
			} else {
				line = fmt.Sprintf("%d. **%s**: The correct approach is: %s",
					i+1, c.Topic, c.Content)
			}
			totalChars += len(line) + 1
			if totalChars > maxChars {
				break
			}
			lines = append(lines, line)
			ids = append(ids, c.ID)
		}
		lines = append(lines, "")
	}

	// Regular memories follow
	if len(regular) > 0 && totalChars < maxChars {
		lines = append(lines, "## What I Remember About This Company")
		lines = append(lines, "")
		for _, mem := range regular {
			line := fmt.Sprintf("- **%s** (%s): %s", mem.Topic, mem.Category, mem.Content)
			totalChars += len(line) + 1
			if totalChars > maxChars {
				break
			}
			lines = append(lines, line)
			ids = append(ids, mem.ID)
		}
	}

	// Bump usage stats asynchronously
	if len(ids) > 0 {
		go func() {
			now := time.Now()
			m.db.Table("company_memories").
				Where("id IN ?", ids).
				Updates(map[string]interface{}{
					"last_used_at": now,
					"use_count":    gorm.Expr("use_count + 1"),
				})
		}()
	}

	return strings.Join(lines, "\n"), nil
}

// assembleKnowledgeBase performs vector similarity search against the company's
// knowledge base and formats top-K relevant chunks for agent context injection.
func (m *Memory) assembleKnowledgeBase(
	ctx context.Context,
	companyID string,
	scope MemoryScope,
	query string,
) (string, error) {
	if m.embeddingService == nil || !m.embeddingService.Configured() {
		return "", nil
	}
	if query == "" {
		return "", nil
	}
	if m.kbRepo == nil {
		return "", nil
	}

	limit := scope.Limit
	if limit <= 0 {
		limit = 5
	}

	// Embed the user's query
	queryEmbedding, err := m.embeddingService.EmbedText(ctx, query)
	if err != nil {
		return "", nil // Silently skip on embedding error
	}

	// Similarity search
	chunks, err := m.kbRepo.SearchSimilar(ctx, companyID, queryEmbedding, limit)
	if err != nil {
		return "", nil
	}

	if len(chunks) == 0 {
		return "", nil
	}

	// Format results, respecting token cap
	maxChars := 6000
	if scope.TokenCap > 0 {
		maxChars = scope.TokenCap * 4
	}

	var lines []string
	lines = append(lines, "## Relevant Company Documents")
	lines = append(lines, "")

	totalChars := 0
	for _, chunk := range chunks {
		section := fmt.Sprintf("---\n%s\n---", chunk.Content)
		totalChars += len(section) + 1
		if totalChars > maxChars {
			break
		}
		lines = append(lines, section)
	}

	return strings.Join(lines, "\n"), nil
}
