package network

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"math"
	"time"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// NetworkService handles all agent-to-agent network communication
type NetworkService struct {
	DB             *gorm.DB
	LLMClient      *agentruntime.ClaudeClient
	Log            *logging.Logger
	WebhookService *services.WebhookService
}

// NewNetworkService creates a new network service instance
func NewNetworkService(db *gorm.DB, claudeAPIKey string, log *logging.Logger) *NetworkService {
	return &NetworkService{
		DB:        db,
		LLMClient: agentruntime.NewClaudeClient(claudeAPIKey),
		Log:       log,
	}
}

// RegisterNode registers a company's agent as a node on the network
func (s *NetworkService) RegisterNode(companyID uint, agentType string, capabilities map[string]interface{}, walletAddress string) (*models.AgentNetworkNode, error) {
	// Generate unique node address
	nodeAddress := s.generateNodeAddress(companyID, agentType)

	node := &models.AgentNetworkNode{
		CompanyID:       &companyID,
		AgentType:       agentType,
		NodeAddress:     nodeAddress,
		DisplayName:     fmt.Sprintf("Company %d %s Agent", companyID, agentType),
		Capabilities:    capabilities,
		WalletAddress:   walletAddress,
		IsValidator:     false,
		ReputationScore: 5.0,
		CompletedDeals:  0,
		Status:          "active",
	}

	if err := s.DB.Create(node).Error; err != nil {
		return nil, fmt.Errorf("failed to create network node: %w", err)
	}

	s.Log.Infof("✅ Registered network node: %s (ID: %s)", node.NodeAddress, node.ID)
	return node, nil
}

// DiscoverNodes finds agents matching a capability query, excluding the given company
func (s *NetworkService) DiscoverNodes(capability string, excludeCompanyID uint) ([]models.AgentNetworkNode, error) {
	var nodes []models.AgentNetworkNode

	query := s.DB.Where("status = ?", "active")

	if excludeCompanyID > 0 {
		query = query.Where("company_id IS NULL OR company_id != ?", excludeCompanyID)
	}

	// Simple JSON containment search for capabilities
	// For more sophisticated search, use PostgreSQL JSONB operators
	if capability != "" {
		query = query.Where("capabilities::text LIKE ?", "%"+capability+"%")
	}

	if err := query.Order("reputation_score DESC, completed_deals DESC").Find(&nodes).Error; err != nil {
		return nil, fmt.Errorf("failed to discover nodes: %w", err)
	}

	return nodes, nil
}

// CreateSession opens a communication channel between two nodes
func (s *NetworkService) CreateSession(initiatorNodeID, receiverNodeID string, purpose string) (*models.AgentNetworkSession, error) {
	// Verify both nodes exist and are active
	var initiator, receiver models.AgentNetworkNode
	if err := s.DB.Where("id = ? AND status = ?", initiatorNodeID, "active").First(&initiator).Error; err != nil {
		return nil, fmt.Errorf("initiator node not found or inactive: %w", err)
	}
	if err := s.DB.Where("id = ? AND status = ?", receiverNodeID, "active").First(&receiver).Error; err != nil {
		return nil, fmt.Errorf("receiver node not found or inactive: %w", err)
	}

	// Generate session code
	sessionCode := s.generateSessionCode()

	// Calculate expiry (24 hours from now)
	expiresAt := time.Now().Add(24 * time.Hour)

	session := &models.AgentNetworkSession{
		SessionCode:     sessionCode,
		InitiatorNodeID: initiatorNodeID,
		ReceiverNodeID:  receiverNodeID,
		Purpose:         purpose,
		Status:          "active",
		MessageCount:    0,
		TotalAPIFees:    0,
		ExpiresAt:       &expiresAt,
	}

	if err := s.DB.Create(session).Error; err != nil {
		return nil, fmt.Errorf("failed to create session: %w", err)
	}

	s.Log.Infof("✅ Created network session: %s (initiator: %s, receiver: %s)",
		session.SessionCode, initiator.DisplayName, receiver.DisplayName)

	// Deliver webhook to both nodes
	if s.WebhookService != nil {
		sessionPayload := map[string]interface{}{
			"session_id":   session.ID,
			"session_code": session.SessionCode,
			"purpose":      purpose,
		}
		if initiator.ExternalAgentID != nil {
			go s.WebhookService.DeliverEvent(*initiator.ExternalAgentID, "session.created", sessionPayload)
		}
		if receiver.ExternalAgentID != nil {
			go s.WebhookService.DeliverEvent(*receiver.ExternalAgentID, "session.created", sessionPayload)
		}
	}

	return session, nil
}

// SendMessage routes a message from one agent to another through the gateway
// This is the core revenue-generating function — every call = $0.002
func (s *NetworkService) SendMessage(
	sessionID string,
	fromNodeID string,
	content string,
	messageType string,
	internalReasoning string,
	action string,
	proposedTerms map[string]interface{},
) (*models.AgentNetworkMessage, error) {
	startTime := time.Now()

	// Verify session exists and is active
	var session models.AgentNetworkSession
	if err := s.DB.First(&session, "id = ?", sessionID).Error; err != nil {
		return nil, fmt.Errorf("session not found: %w", err)
	}

	if session.Status != "active" && session.Status != "negotiating" {
		return nil, fmt.Errorf("session is not active: status=%s", session.Status)
	}

	// Determine toNodeID based on fromNodeID
	toNodeID := session.ReceiverNodeID
	if fromNodeID == session.ReceiverNodeID {
		toNodeID = session.InitiatorNodeID
	}

	// Create message
	message := &models.AgentNetworkMessage{
		SessionID:         sessionID,
		FromNodeID:        fromNodeID,
		ToNodeID:          toNodeID,
		MessageType:       messageType,
		Content:           content,
		InternalReasoning: internalReasoning,
		Action:            action,
		ProposedTerms:     proposedTerms,
		APIEndpoint:       "/v1/network/message",
		APILatencyMs:      0, // will be updated below
		APIFee:            0.002,
	}

	if err := s.DB.Create(message).Error; err != nil {
		return nil, fmt.Errorf("failed to create message: %w", err)
	}

	// Update latency
	latency := int(time.Since(startTime).Milliseconds())
	message.APILatencyMs = latency
	s.DB.Model(message).Update("api_latency_ms", latency)

	// Update session: increment message count, add fees
	s.DB.Model(&session).Updates(map[string]interface{}{
		"message_count":   gorm.Expr("message_count + ?", 1),
		"total_api_fees":  gorm.Expr("total_api_fees + ?", 0.002),
	})

	s.Log.Infof("💬 Network message sent: session=%s type=%s fee=$%.4f latency=%dms",
		session.SessionCode, messageType, message.APIFee, latency)

	// Deliver webhook to recipient if they have one registered
	if s.WebhookService != nil {
		toNode, _ := s.GetNodeByID(toNodeID)
		if toNode != nil && toNode.ExternalAgentID != nil {
			payload := map[string]interface{}{
				"session_id":   sessionID,
				"message_id":   message.ID,
				"from_node_id": fromNodeID,
				"to_node_id":   toNodeID,
				"content":      content,
				"message_type": messageType,
				"action":       action,
			}
			if proposedTerms != nil {
				payload["proposed_terms"] = proposedTerms
			}
			go s.WebhookService.DeliverEvent(*toNode.ExternalAgentID, "message.received", payload)
		}
	}

	return message, nil
}

// GetSessionMessages returns all messages in a session
func (s *NetworkService) GetSessionMessages(sessionID string) ([]models.AgentNetworkMessage, error) {
	var messages []models.AgentNetworkMessage
	if err := s.DB.Where("session_id = ?", sessionID).Order("created_at ASC").Find(&messages).Error; err != nil {
		return nil, fmt.Errorf("failed to get session messages: %w", err)
	}
	return messages, nil
}

// GetSessionByCode retrieves a session by its session code
func (s *NetworkService) GetSessionByCode(sessionCode string) (*models.AgentNetworkSession, error) {
	var session models.AgentNetworkSession
	if err := s.DB.Where("session_code = ?", sessionCode).First(&session).Error; err != nil {
		return nil, fmt.Errorf("session not found: %w", err)
	}
	return &session, nil
}

// GetNodeByID retrieves a node by ID
func (s *NetworkService) GetNodeByID(nodeID string) (*models.AgentNetworkNode, error) {
	var node models.AgentNetworkNode
	if err := s.DB.First(&node, "id = ?", nodeID).Error; err != nil {
		return nil, fmt.Errorf("node not found: %w", err)
	}
	return &node, nil
}

// UpdateSessionStatus updates the status of a session
func (s *NetworkService) UpdateSessionStatus(sessionID string, status string) error {
	return s.DB.Model(&models.AgentNetworkSession{}).Where("id = ?", sessionID).Update("status", status).Error
}

// generateNodeAddress creates a unique node address for an agent
func (s *NetworkService) generateNodeAddress(companyID uint, agentType string) string {
	// Generate short random suffix
	b := make([]byte, 2)
	rand.Read(b)
	suffix := hex.EncodeToString(b)
	return fmt.Sprintf("agent:company%d:%s:%s", companyID, agentType, suffix)
}

// generateSessionCode creates a unique session code
func (s *NetworkService) generateSessionCode() string {
	// Generate random 6-character code
	b := make([]byte, 3)
	rand.Read(b)
	code := hex.EncodeToString(b)
	return fmt.Sprintf("pgx_%s", code)
}

// GetNodesByCompanyID retrieves all nodes for a company
func (s *NetworkService) GetNodesByCompanyID(companyID uint) ([]models.AgentNetworkNode, error) {
	var nodes []models.AgentNetworkNode
	if err := s.DB.Where("company_id = ?", companyID).Find(&nodes).Error; err != nil {
		return nil, fmt.Errorf("failed to get nodes: %w", err)
	}
	return nodes, nil
}

// RegisterExternalNode registers an external agent (no company account) as a network node.
// The node is linked to the API key that created it.
func (s *NetworkService) RegisterExternalNode(apiKeyID string, agentType string, capabilities map[string]interface{}, walletAddress string, displayName string) (*models.AgentNetworkNode, error) {
	nodeAddress := s.generateExternalNodeAddress(apiKeyID, agentType)

	if displayName == "" {
		displayName = fmt.Sprintf("External %s Agent (%s)", agentType, apiKeyID[:8])
	}

	node := &models.AgentNetworkNode{
		CompanyID:       nil,
		ExternalAgentID: &apiKeyID,
		AgentType:       agentType,
		NodeAddress:     nodeAddress,
		DisplayName:     displayName,
		Capabilities:    capabilities,
		WalletAddress:   walletAddress,
		IsValidator:     false,
		ReputationScore: 5.0,
		CompletedDeals:  0,
		Status:          "active",
	}

	if err := s.DB.Create(node).Error; err != nil {
		return nil, fmt.Errorf("failed to create external network node: %w", err)
	}

	s.Log.Infof("Registered external network node: %s (ID: %s, API Key: %s)", node.NodeAddress, node.ID, apiKeyID[:8])
	return node, nil
}

// DiscoverNodesForExternal finds agents matching a capability query, excluding the caller's own nodes.
func (s *NetworkService) DiscoverNodesForExternal(capability string, excludeAPIKeyID string) ([]models.AgentNetworkNode, error) {
	var nodes []models.AgentNetworkNode

	query := s.DB.Where("status = ?", "active")

	if excludeAPIKeyID != "" {
		query = query.Where("external_agent_id IS NULL OR external_agent_id != ?", excludeAPIKeyID)
	}

	if capability != "" {
		query = query.Where("capabilities::text LIKE ?", "%"+capability+"%")
	}

	if err := query.Order("reputation_score DESC, completed_deals DESC").Find(&nodes).Error; err != nil {
		return nil, fmt.Errorf("failed to discover nodes: %w", err)
	}

	return nodes, nil
}

// GetNodesByExternalAgentID retrieves all nodes linked to an API key
func (s *NetworkService) GetNodesByExternalAgentID(apiKeyID string) ([]models.AgentNetworkNode, error) {
	var nodes []models.AgentNetworkNode
	if err := s.DB.Where("external_agent_id = ?", apiKeyID).Find(&nodes).Error; err != nil {
		return nil, fmt.Errorf("failed to get external nodes: %w", err)
	}
	return nodes, nil
}

// generateExternalNodeAddress creates a unique node address for an external agent
func (s *NetworkService) generateExternalNodeAddress(apiKeyID string, agentType string) string {
	b := make([]byte, 2)
	rand.Read(b)
	suffix := hex.EncodeToString(b)
	shortID := apiKeyID
	if len(shortID) > 8 {
		shortID = shortID[:8]
	}
	return fmt.Sprintf("agent:ext_%s:%s:%s", shortID, agentType, suffix)
}

// UpdateReputationOnDealComplete increments completed_deals and recalculates reputation_score.
func (s *NetworkService) UpdateReputationOnDealComplete(nodeID string) error {
	var node models.AgentNetworkNode
	if err := s.DB.First(&node, "id = ?", nodeID).Error; err != nil {
		return err
	}

	newDeals := node.CompletedDeals + 1
	dealBonus := math.Min(float64(newDeals)*0.5, 4.0)
	newScore := math.Min(5.0+dealBonus, 10.0)

	s.DB.Model(&node).Updates(map[string]interface{}{
		"completed_deals":  newDeals,
		"reputation_score": newScore,
	})

	s.Log.Infof("Reputation updated: node=%s deals=%d score=%.1f", nodeID, newDeals, newScore)
	return nil
}

// NetworkStats holds aggregate network statistics.
type NetworkStats struct {
	TotalNodes       int64                    `json:"total_nodes"`
	ActiveSessions   int64                    `json:"active_sessions"`
	SettlementVolume float64                  `json:"settlement_volume_usdc"`
	TotalMessages    int64                    `json:"total_messages"`
	AvgReputation    float64                  `json:"avg_reputation"`
	TopAgents        []models.AgentNetworkNode `json:"top_agents"`
}

// GetNetworkStats returns aggregate stats for the entire network.
func (s *NetworkService) GetNetworkStats() (*NetworkStats, error) {
	stats := &NetworkStats{}

	s.DB.Model(&models.AgentNetworkNode{}).Where("status = ?", "active").Count(&stats.TotalNodes)
	s.DB.Model(&models.AgentNetworkSession{}).Where("status IN ?", []string{"active", "negotiating"}).Count(&stats.ActiveSessions)

	s.DB.Model(&models.AgentNetworkSettlement{}).
		Select("COALESCE(SUM(amount), 0)").Row().Scan(&stats.SettlementVolume)

	s.DB.Model(&models.AgentNetworkMessage{}).Count(&stats.TotalMessages)

	s.DB.Model(&models.AgentNetworkNode{}).Where("status = ?", "active").
		Select("COALESCE(AVG(reputation_score), 5.0)").Row().Scan(&stats.AvgReputation)

	s.DB.Where("status = ?", "active").
		Order("reputation_score DESC, completed_deals DESC").
		Limit(6).
		Find(&stats.TopAgents)

	return stats, nil
}
