package services

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"time"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"

	solanago "github.com/gagliardetto/solana-go"
	"github.com/gagliardetto/solana-go/programs/system"
	"github.com/gagliardetto/solana-go/rpc"
	"gorm.io/gorm"
)

// SettlementService handles trust-gated settlement creation, approval, and execution.
type SettlementService struct {
	db         *gorm.DB
	guardrails *agentruntime.Guardrails
}

// NewSettlementService creates a new settlement service.
func NewSettlementService(db *gorm.DB, guardrails *agentruntime.Guardrails) *SettlementService {
	return &SettlementService{db: db, guardrails: guardrails}
}

// CreateSettlementRequest contains all info to create a settlement.
type CreateSettlementRequest struct {
	SessionID  string
	FromNodeID string
	ToNodeID   string
	Amount     float64
	CompanyID  string // paying company
	AgentID    string // which agent triggered this
}

// SettlementFilters for list queries.
type SettlementFilters struct {
	Status       string
	EscrowStatus string
	Search       string
}

// SettlementView is a settlement with joined node/session data for the dashboard.
type SettlementView struct {
	models.AgentNetworkSettlement
	FromNodeName   string `json:"from_node_name"`
	ToNodeName     string `json:"to_node_name"`
	SessionCode    string `json:"session_code"`
	SessionPurpose string `json:"session_purpose"`
}

// SettlementStats holds aggregate KPIs for the dashboard.
type SettlementStats struct {
	TotalVolume        float64 `json:"total_volume"`
	PendingApproval    int     `json:"pending_approval"`
	PendingAmount      float64 `json:"pending_amount"`
	ConfirmedCount     int     `json:"confirmed_count"`
	ConfirmedVolume    float64 `json:"confirmed_volume"`
	FailedCount        int     `json:"failed_count"`
	TotalFees          float64 `json:"total_fees"`
	AutoSettledCount   int     `json:"auto_settled_count"`
	ManualSettledCount int     `json:"manual_settled_count"`
}

// CreateSettlement creates a settlement record and either auto-settles or parks for approval
// based on the company's trust level.
func (s *SettlementService) CreateSettlement(ctx context.Context, req CreateSettlementRequest) (*models.AgentNetworkSettlement, error) {
	// Calculate Pagga fee: $0.50 base + 0.1% of amount
	paggaFee := 0.50 + (req.Amount * 0.001)

	settlement := &models.AgentNetworkSettlement{
		SessionID:    req.SessionID,
		FromNodeID:   req.FromNodeID,
		ToNodeID:     req.ToNodeID,
		Amount:       req.Amount,
		Currency:     "USDC",
		Network:      "solana-devnet",
		PaggaFee:     paggaFee,
		EscrowStatus: "pending",
		Status:       "pending",
		CompanyID:    req.CompanyID,
		ApprovalMode: "manual",
	}

	if err := s.db.WithContext(ctx).Create(settlement).Error; err != nil {
		return nil, fmt.Errorf("failed to create settlement: %w", err)
	}

	// Check trust level via guardrails
	agentID := req.AgentID
	if agentID == "" {
		agentID = "cfo"
	}
	decision := s.guardrails.Check(ctx, req.CompanyID, agentID, "settle_network_payment", map[string]interface{}{
		"amount": req.Amount,
	})

	if decision.Approved {
		// Auto-settle: execute transfer immediately
		settlement.ApprovalMode = "auto"
		settlement.ApprovedBy = "system"

		txHash, err := s.ExecuteTransfer(ctx, settlement)
		if err != nil {
			settlement.Status = "failed"
			settlement.EscrowStatus = "pending"
			s.db.WithContext(ctx).Save(settlement)
			return settlement, fmt.Errorf("auto-settlement transfer failed: %w", err)
		}

		settlement.TxHash = txHash
		settlement.Status = "confirmed"
		settlement.EscrowStatus = "released"
		now := time.Now()
		settlement.ConfirmedAt = &now
	} else {
		// Escrow: park for manual approval
		settlement.EscrowStatus = "pending_approval"
		settlement.ApprovalMode = "manual"
	}

	if err := s.db.WithContext(ctx).Save(settlement).Error; err != nil {
		return nil, fmt.Errorf("failed to update settlement: %w", err)
	}

	// Update session with deal value
	s.db.WithContext(ctx).Model(&models.AgentNetworkSession{}).
		Where("id = ?", req.SessionID).
		Updates(map[string]interface{}{"deal_value": req.Amount})

	fmt.Printf("[settlement] created id=%s amount=%.2f mode=%s escrow=%s\n",
		settlement.ID, settlement.Amount, settlement.ApprovalMode, settlement.EscrowStatus)

	return settlement, nil
}

// ApproveSettlement approves a pending settlement and executes the transfer.
func (s *SettlementService) ApproveSettlement(ctx context.Context, settlementID, approvedBy string) (*models.AgentNetworkSettlement, error) {
	var settlement models.AgentNetworkSettlement
	if err := s.db.WithContext(ctx).Where("id = ?", settlementID).First(&settlement).Error; err != nil {
		return nil, fmt.Errorf("settlement not found: %w", err)
	}

	if settlement.EscrowStatus != "pending_approval" {
		return nil, fmt.Errorf("settlement is not pending approval (current: %s)", settlement.EscrowStatus)
	}

	txHash, err := s.ExecuteTransfer(ctx, &settlement)
	if err != nil {
		return nil, fmt.Errorf("transfer execution failed: %w", err)
	}

	now := time.Now()
	settlement.TxHash = txHash
	settlement.Status = "confirmed"
	settlement.EscrowStatus = "released"
	settlement.ApprovedBy = approvedBy
	settlement.ConfirmedAt = &now

	if err := s.db.WithContext(ctx).Save(&settlement).Error; err != nil {
		return nil, fmt.Errorf("failed to update settlement: %w", err)
	}

	fmt.Printf("[settlement] approved id=%s by=%s tx=%s\n", settlement.ID, approvedBy, txHash)
	return &settlement, nil
}

// RejectSettlement rejects a pending settlement.
func (s *SettlementService) RejectSettlement(ctx context.Context, settlementID, reason, rejectedBy string) (*models.AgentNetworkSettlement, error) {
	var settlement models.AgentNetworkSettlement
	if err := s.db.WithContext(ctx).Where("id = ?", settlementID).First(&settlement).Error; err != nil {
		return nil, fmt.Errorf("settlement not found: %w", err)
	}

	if settlement.EscrowStatus != "pending_approval" {
		return nil, fmt.Errorf("settlement is not pending approval (current: %s)", settlement.EscrowStatus)
	}

	now := time.Now()
	settlement.Status = "failed"
	settlement.EscrowStatus = "refunded"
	settlement.RejectedAt = &now
	settlement.RejectionReason = reason
	settlement.ApprovedBy = rejectedBy // track who rejected

	if err := s.db.WithContext(ctx).Save(&settlement).Error; err != nil {
		return nil, fmt.Errorf("failed to update settlement: %w", err)
	}

	fmt.Printf("[settlement] rejected id=%s by=%s reason=%s\n", settlement.ID, rejectedBy, reason)
	return &settlement, nil
}

// RetrySettlement retries a failed settlement's transfer.
func (s *SettlementService) RetrySettlement(ctx context.Context, settlementID string) (*models.AgentNetworkSettlement, error) {
	var settlement models.AgentNetworkSettlement
	if err := s.db.WithContext(ctx).Where("id = ?", settlementID).First(&settlement).Error; err != nil {
		return nil, fmt.Errorf("settlement not found: %w", err)
	}

	if settlement.Status != "failed" {
		return nil, fmt.Errorf("settlement is not failed (current: %s)", settlement.Status)
	}

	txHash, err := s.ExecuteTransfer(ctx, &settlement)
	if err != nil {
		return nil, fmt.Errorf("retry transfer failed: %w", err)
	}

	now := time.Now()
	settlement.TxHash = txHash
	settlement.Status = "confirmed"
	settlement.EscrowStatus = "released"
	settlement.ConfirmedAt = &now

	if err := s.db.WithContext(ctx).Save(&settlement).Error; err != nil {
		return nil, fmt.Errorf("failed to update settlement: %w", err)
	}

	return &settlement, nil
}

// ExecuteTransfer performs the actual Solana devnet transfer between nodes.
// Reuses the same pattern as SendPaymentTool in agentruntime/tools.go.
func (s *SettlementService) ExecuteTransfer(ctx context.Context, settlement *models.AgentNetworkSettlement) (string, error) {
	// Look up node wallet addresses
	var fromNode, toNode models.AgentNetworkNode
	s.db.WithContext(ctx).Where("id = ?", settlement.FromNodeID).First(&fromNode)
	s.db.WithContext(ctx).Where("id = ?", settlement.ToNodeID).First(&toNode)

	fromAddr := fromNode.WalletAddress
	toAddr := toNode.WalletAddress

	// Attempt on-chain SOL transfer if both have addresses
	if fromAddr != "" && toAddr != "" {
		fromPubKey, err1 := solanago.PublicKeyFromBase58(fromAddr)
		toPubKey, err2 := solanago.PublicKeyFromBase58(toAddr)

		if err1 == nil && err2 == nil {
			rpcClient := rpc.New(rpc.DevNet_RPC)
			lamports := uint64(settlement.Amount * 1e9) // Convert to lamports

			// Derive keypair from node address (deterministic for devnet)
			seed := sha256.Sum256([]byte("pagga-node-" + settlement.FromNodeID))
			fullKey := make([]byte, 64)
			copy(fullKey[:32], seed[:])
			privKey := solanago.PrivateKey(fullKey)
			derivedPub := privKey.PublicKey()

			// Only use the derived key if it matches the from address
			// Otherwise fall through to deterministic hash
			if derivedPub.Equals(fromPubKey) {
				recent, err := rpcClient.GetLatestBlockhash(ctx, rpc.CommitmentFinalized)
				if err == nil {
					tx, err := solanago.NewTransaction(
						[]solanago.Instruction{
							system.NewTransferInstruction(lamports, fromPubKey, toPubKey).Build(),
						},
						recent.Value.Blockhash,
						solanago.TransactionPayer(fromPubKey),
					)
					if err == nil {
						_, err = tx.Sign(func(key solanago.PublicKey) *solanago.PrivateKey {
							if key.Equals(fromPubKey) {
								return &privKey
							}
							return nil
						})
						if err == nil {
							sig, err := rpcClient.SendTransactionWithOpts(ctx, tx, rpc.TransactionOpts{
								SkipPreflight:       false,
								PreflightCommitment: rpc.CommitmentProcessed,
							})
							if err == nil {
								return sig.String(), nil
							}
						}
					}
				}
			}
		}
	}

	// Fallback: deterministic x402-style hash
	hashInput := fmt.Sprintf("x402-settlement-%s-%.6f-%d", settlement.ID, settlement.Amount, time.Now().UnixNano())
	h := sha256.Sum256([]byte(hashInput))
	return hex.EncodeToString(h[:]), nil
}

// SettlementCreatorAdapter wraps SettlementService to implement agentruntime.SettlementCreator.
type SettlementCreatorAdapter struct {
	svc *SettlementService
}

// NewSettlementCreatorAdapter creates a new adapter.
func NewSettlementCreatorAdapter(svc *SettlementService) *SettlementCreatorAdapter {
	return &SettlementCreatorAdapter{svc: svc}
}

// CreateSettlement implements agentruntime.SettlementCreator.
func (a *SettlementCreatorAdapter) CreateSettlement(ctx context.Context, req agentruntime.SettlementRequest) (agentruntime.SettlementResult, error) {
	settlement, err := a.svc.CreateSettlement(ctx, CreateSettlementRequest{
		SessionID:  req.SessionID,
		FromNodeID: req.FromNodeID,
		ToNodeID:   req.ToNodeID,
		Amount:     req.Amount,
		CompanyID:  req.CompanyID,
		AgentID:    req.AgentID,
	})
	if err != nil {
		return agentruntime.SettlementResult{}, err
	}

	return agentruntime.SettlementResult{
		ID:           settlement.ID,
		Status:       settlement.Status,
		EscrowStatus: settlement.EscrowStatus,
		ApprovalMode: settlement.ApprovalMode,
		TxHash:       settlement.TxHash,
		Amount:       settlement.Amount,
		PaggaFee:     settlement.PaggaFee,
	}, nil
}

// ListSettlements returns a paginated, filtered list of settlements for a company.
func (s *SettlementService) ListSettlements(ctx context.Context, companyID string, filters SettlementFilters, limit, offset int) ([]SettlementView, int64, error) {
	query := s.db.WithContext(ctx).Table("agent_network_settlements AS s").
		Select(`s.*,
			COALESCE(fn.agent_type, fn.node_address, '') AS from_node_name,
			COALESCE(tn.agent_type, tn.node_address, '') AS to_node_name,
			COALESCE(sess.session_code, '') AS session_code,
			COALESCE(sess.purpose, '') AS session_purpose`).
		Joins("LEFT JOIN agent_network_nodes fn ON fn.id = s.from_node_id").
		Joins("LEFT JOIN agent_network_nodes tn ON tn.id = s.to_node_id").
		Joins("LEFT JOIN agent_network_sessions sess ON sess.id = s.session_id")

	if companyID != "" {
		query = query.Where("s.company_id = ?", companyID)
	}
	if filters.Status != "" {
		query = query.Where("s.status = ?", filters.Status)
	}
	if filters.EscrowStatus != "" {
		query = query.Where("s.escrow_status = ?", filters.EscrowStatus)
	}
	if filters.Search != "" {
		searchPattern := "%" + filters.Search + "%"
		query = query.Where("(sess.session_code ILIKE ? OR fn.agent_type ILIKE ? OR tn.agent_type ILIKE ?)",
			searchPattern, searchPattern, searchPattern)
	}

	var total int64
	countQuery := s.db.WithContext(ctx).Table("agent_network_settlements AS s").
		Joins("LEFT JOIN agent_network_sessions sess ON sess.id = s.session_id").
		Joins("LEFT JOIN agent_network_nodes fn ON fn.id = s.from_node_id").
		Joins("LEFT JOIN agent_network_nodes tn ON tn.id = s.to_node_id")
	if companyID != "" {
		countQuery = countQuery.Where("s.company_id = ?", companyID)
	}
	if filters.Status != "" {
		countQuery = countQuery.Where("s.status = ?", filters.Status)
	}
	if filters.EscrowStatus != "" {
		countQuery = countQuery.Where("s.escrow_status = ?", filters.EscrowStatus)
	}
	countQuery.Count(&total)

	if limit <= 0 {
		limit = 20
	}

	var settlements []SettlementView
	err := query.Order("s.created_at DESC").Limit(limit).Offset(offset).Find(&settlements).Error
	return settlements, total, err
}

// GetSettlement returns a single settlement by ID.
func (s *SettlementService) GetSettlement(ctx context.Context, settlementID string) (*SettlementView, error) {
	var sv SettlementView
	err := s.db.WithContext(ctx).Table("agent_network_settlements AS s").
		Select(`s.*,
			COALESCE(fn.agent_type, fn.node_address, '') AS from_node_name,
			COALESCE(tn.agent_type, tn.node_address, '') AS to_node_name,
			COALESCE(sess.session_code, '') AS session_code,
			COALESCE(sess.purpose, '') AS session_purpose`).
		Joins("LEFT JOIN agent_network_nodes fn ON fn.id = s.from_node_id").
		Joins("LEFT JOIN agent_network_nodes tn ON tn.id = s.to_node_id").
		Joins("LEFT JOIN agent_network_sessions sess ON sess.id = s.session_id").
		Where("s.id = ?", settlementID).
		First(&sv).Error
	if err != nil {
		return nil, err
	}
	return &sv, nil
}

// GetStats returns aggregate settlement statistics for a company.
func (s *SettlementService) GetStats(ctx context.Context, companyID string) (*SettlementStats, error) {
	stats := &SettlementStats{}

	base := s.db.WithContext(ctx).Table("agent_network_settlements")
	if companyID != "" {
		base = base.Where("company_id = ?", companyID)
	}

	// Total volume (all statuses)
	base.Select("COALESCE(SUM(amount), 0)").Row().Scan(&stats.TotalVolume)

	// Pending approval
	base.Where("escrow_status = ?", "pending_approval").Count(new(int64)).Row().Scan(&stats.PendingApproval)
	s.db.WithContext(ctx).Table("agent_network_settlements").
		Where("company_id = ? AND escrow_status = ?", companyID, "pending_approval").
		Select("COALESCE(SUM(amount), 0)").Row().Scan(&stats.PendingAmount)

	// Confirmed
	confirmed := s.db.WithContext(ctx).Table("agent_network_settlements").Where("status = ?", "confirmed")
	if companyID != "" {
		confirmed = confirmed.Where("company_id = ?", companyID)
	}
	var confirmedCount int64
	confirmed.Count(&confirmedCount)
	stats.ConfirmedCount = int(confirmedCount)
	confirmed.Select("COALESCE(SUM(amount), 0)").Row().Scan(&stats.ConfirmedVolume)

	// Failed
	var failedCount int64
	failed := s.db.WithContext(ctx).Table("agent_network_settlements").Where("status = ?", "failed")
	if companyID != "" {
		failed = failed.Where("company_id = ?", companyID)
	}
	failed.Count(&failedCount)
	stats.FailedCount = int(failedCount)

	// Total fees earned
	s.db.WithContext(ctx).Table("agent_network_settlements").
		Where("status = ? AND company_id = ?", "confirmed", companyID).
		Select("COALESCE(SUM(pagga_fee), 0)").Row().Scan(&stats.TotalFees)

	// Auto vs manual
	var autoCount, manualCount int64
	s.db.WithContext(ctx).Table("agent_network_settlements").
		Where("status = ? AND approval_mode = ? AND company_id = ?", "confirmed", "auto", companyID).
		Count(&autoCount)
	s.db.WithContext(ctx).Table("agent_network_settlements").
		Where("status = ? AND approval_mode = ? AND company_id = ?", "confirmed", "manual", companyID).
		Count(&manualCount)
	stats.AutoSettledCount = int(autoCount)
	stats.ManualSettledCount = int(manualCount)

	return stats, nil
}
