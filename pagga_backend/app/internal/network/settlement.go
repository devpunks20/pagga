package network

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"time"

	"pagga_backend/app/internal/models"
)

const (
	SettlementFeeFlat    = 0.50  // $0.50 flat fee
	SettlementFeePercent = 0.001 // 0.1% of amount
)

// InitiateSettlement creates a settlement record and optionally executes on Solana devnet
func (s *NetworkService) InitiateSettlement(sessionID string, amount float64, fromNodeID, toNodeID string) (*models.AgentNetworkSettlement, error) {
	// Calculate Pagga fee: $0.50 flat + 0.1% of amount
	paggaFee := SettlementFeeFlat + (amount * SettlementFeePercent)

	settlement := &models.AgentNetworkSettlement{
		SessionID:    sessionID,
		FromNodeID:   fromNodeID,
		ToNodeID:     toNodeID,
		Amount:       amount,
		Currency:     "USDC",
		Network:      "solana-devnet",
		PaggaFee:     paggaFee,
		EscrowStatus: "pending",
		Status:       "pending",
	}

	if err := s.DB.Create(settlement).Error; err != nil {
		return nil, fmt.Errorf("failed to create settlement: %w", err)
	}

	s.Log.Infof("💰 Settlement initiated: session=%s amount=$%.2f fee=$%.2f", sessionID, amount, paggaFee)

	// OPTION A: Simulated settlement (for demo)
	// Generate realistic transaction hash
	txHash := s.generateMockTxHash()
	settlement.TxHash = txHash

	// Simulate blockchain confirmation delay
	time.Sleep(400 * time.Millisecond)

	// Mark as confirmed
	now := time.Now()
	settlement.Status = "confirmed"
	settlement.EscrowStatus = "released"
	settlement.ConfirmedAt = &now

	if err := s.DB.Save(settlement).Error; err != nil {
		return nil, fmt.Errorf("failed to update settlement: %w", err)
	}

	// Update session with deal value
	s.DB.Model(&models.AgentNetworkSession{}).Where("id = ?", sessionID).Updates(map[string]interface{}{
		"deal_value": amount,
		"status":     "settled",
	})

	s.Log.Infof("✅ Settlement confirmed: tx=%s amount=$%.2f", txHash, amount)

	// Update reputation for both nodes
	s.UpdateReputationOnDealComplete(fromNodeID)
	s.UpdateReputationOnDealComplete(toNodeID)

	// Deliver webhook to both nodes
	if s.WebhookService != nil {
		payload := map[string]interface{}{
			"settlement_id": settlement.ID,
			"session_id":    sessionID,
			"amount":        amount,
			"currency":      "USDC",
			"tx_hash":       txHash,
			"status":        "confirmed",
			"pagga_fee":     paggaFee,
		}
		fromNode, _ := s.GetNodeByID(fromNodeID)
		if fromNode != nil && fromNode.ExternalAgentID != nil {
			go s.WebhookService.DeliverEvent(*fromNode.ExternalAgentID, "settlement.confirmed", payload)
		}
		toNode, _ := s.GetNodeByID(toNodeID)
		if toNode != nil && toNode.ExternalAgentID != nil {
			go s.WebhookService.DeliverEvent(*toNode.ExternalAgentID, "settlement.confirmed", payload)
		}
	}

	return settlement, nil
}

// GetSettlement retrieves a settlement by ID
func (s *NetworkService) GetSettlement(settlementID string) (*models.AgentNetworkSettlement, error) {
	var settlement models.AgentNetworkSettlement
	if err := s.DB.First(&settlement, "id = ?", settlementID).Error; err != nil {
		return nil, fmt.Errorf("settlement not found: %w", err)
	}
	return &settlement, nil
}

// GetSettlementBySession retrieves a settlement by session ID
func (s *NetworkService) GetSettlementBySession(sessionID string) (*models.AgentNetworkSettlement, error) {
	var settlement models.AgentNetworkSettlement
	if err := s.DB.Where("session_id = ?", sessionID).First(&settlement).Error; err != nil {
		return nil, fmt.Errorf("settlement not found: %w", err)
	}
	return &settlement, nil
}

// generateMockTxHash creates a realistic-looking Solana transaction hash
func (s *NetworkService) generateMockTxHash() string {
	// Solana tx hashes are base58 encoded, ~88 characters
	// We'll generate a simplified version for demo
	b := make([]byte, 32)
	rand.Read(b)
	return hex.EncodeToString(b)
}
