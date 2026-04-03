package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"pagga_backend/app/internal/models"

	"gorm.io/gorm"
)

// ActionQueueService manages the approval pipeline for agent-initiated actions.
// It integrates with the trust system to auto-approve or queue actions for human review.
type ActionQueueService struct {
	db *gorm.DB
}

// NewActionQueueService creates a new ActionQueueService.
func NewActionQueueService(db *gorm.DB) *ActionQueueService {
	return &ActionQueueService{db: db}
}

// trustThresholds defines the minimum trust level needed to auto-approve each action type.
var trustThresholds = map[string]int{
	models.ActionCreateWallet:          2, // Guided — low risk
	models.ActionInitCompliance:        2, // Guided — low risk
	models.ActionInitCapTable:          2, // Guided — low risk
	models.ActionProvisionBankAccount:  3, // Trusted
	models.ActionProvisionCard:         3, // Trusted
	models.ActionSetupOnchainSignature: 4, // Autonomous — always needs approval initially
	// Formation-specific
	models.ActionFileFormation:                5, // Always needs approval — real state filing
	models.ActionPrepareEIN:                   5, // Always needs approval — IRS submission
	models.ActionGenerateOperatingAgreement:   2, // Auto-execute — document generation
	models.ActionGenerateContractorAgreement:  2, // Auto-execute — document generation
}

// CreateProvisioningPlan creates a plan and queues actions for the selected features.
func (s *ActionQueueService) CreateProvisioningPlan(
	ctx context.Context,
	companyID, entityID, workflowID, triggeredBy string,
	features []string,
) (*models.ProvisioningPlan, error) {
	plan := &models.ProvisioningPlan{
		CompanyID:   companyID,
		EntityID:    entityID,
		WorkflowID:  workflowID,
		Status:      models.PlanStatusInProgress,
		TotalActions: len(features),
		TriggeredBy:  triggeredBy,
	}

	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(plan).Error; err != nil {
			return fmt.Errorf("create provisioning plan: %w", err)
		}

		pendingCount := 0
		for i, feature := range features {
			agentID, actionType := models.FeatureToAction(feature)
			if agentID == "" {
				continue
			}

			approvalRequired := s.needsApproval(ctx, companyID, agentID, actionType)

			action := &models.AgentAction{
				CompanyID:          companyID,
				ProvisioningPlanID: plan.ID,
				AgentID:            agentID,
				ActionType:         actionType,
				ApprovalRequired:   approvalRequired,
				Priority:           i + 1,
				Input: models.JSONB{
					"feature_type": feature,
					"entity_id":    entityID,
					"workflow_id":  workflowID,
				},
			}

			if approvalRequired {
				action.Status = models.ActionStatusPendingApproval
				pendingCount++
			} else {
				action.Status = models.ActionStatusApproved
				action.ApprovedBy = "auto"
				now := time.Now()
				action.ApprovedAt = &now
			}

			if err := tx.Create(action).Error; err != nil {
				return fmt.Errorf("create agent action %s: %w", actionType, err)
			}
		}

		plan.PendingApproval = pendingCount
		return tx.Model(plan).Updates(map[string]interface{}{
			"pending_approval": pendingCount,
		}).Error
	})

	if err != nil {
		return nil, err
	}

	// Auto-execute any pre-approved actions asynchronously
	go s.executeApprovedActions(context.Background(), plan.ID)

	return plan, nil
}

// CreateFormationPlan creates a provisioning plan with formation-specific tasks
// (state filing, operating agreement, EIN prep, contractor agreement, cap table, compliance).
// Auto-executable tasks (doc generation) start immediately; filing/EIN need approval.
func (s *ActionQueueService) CreateFormationPlan(
	ctx context.Context,
	companyID, entityID, entityType, jurisdiction, companyName string,
) (*models.ProvisioningPlan, error) {
	formationActions := models.FormationActionsForEntityType(entityType, jurisdiction)

	plan := &models.ProvisioningPlan{
		CompanyID:    companyID,
		EntityID:     entityID,
		Status:       models.PlanStatusInProgress,
		TotalActions: len(formationActions),
		TriggeredBy:  "post_formation",
	}

	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(plan).Error; err != nil {
			return fmt.Errorf("create formation plan: %w", err)
		}

		pendingCount := 0
		for _, fa := range formationActions {
			action := &models.AgentAction{
				CompanyID:          companyID,
				ProvisioningPlanID: plan.ID,
				AgentID:            fa.AgentID,
				ActionType:         fa.ActionType,
				ApprovalRequired:   fa.ApprovalRequired,
				Priority:           fa.Priority,
				Input: models.JSONB{
					"entity_id":    entityID,
					"entity_type":  entityType,
					"jurisdiction": jurisdiction,
					"company_name": companyName,
					"label":        fa.Label,
				},
			}

			if fa.ApprovalRequired {
				action.Status = models.ActionStatusPendingApproval
				pendingCount++
			} else {
				action.Status = models.ActionStatusApproved
				action.ApprovedBy = "auto"
				now := time.Now()
				action.ApprovedAt = &now
			}

			if err := tx.Create(action).Error; err != nil {
				return fmt.Errorf("create formation action %s: %w", fa.ActionType, err)
			}
		}

		plan.PendingApproval = pendingCount
		return tx.Model(plan).Update("pending_approval", pendingCount).Error
	})

	if err != nil {
		return nil, err
	}

	// Reload with actions ordered by priority
	s.db.WithContext(ctx).Preload("Actions", func(db *gorm.DB) *gorm.DB {
		return db.Order("priority ASC")
	}).First(plan, "id = ?", plan.ID)

	// Auto-execute approved actions asynchronously
	go s.executeApprovedActions(context.Background(), plan.ID)

	return plan, nil
}

// needsApproval checks trust level against the threshold for this action type.
func (s *ActionQueueService) needsApproval(ctx context.Context, companyID, agentID, actionType string) bool {
	threshold, ok := trustThresholds[actionType]
	if !ok {
		return true // Unknown action type → always require approval
	}

	var trustState models.TrustState
	err := s.db.WithContext(ctx).
		Where("company_id = ? AND agent_id = ?", companyID, agentID).
		First(&trustState).Error

	if err != nil {
		return true // No trust state → require approval (default trust level 1)
	}

	return trustState.Level < threshold
}

// ApproveAction marks an action as approved and executes it.
func (s *ActionQueueService) ApproveAction(ctx context.Context, actionID, approverUserID string) (*models.AgentAction, error) {
	var action models.AgentAction
	if err := s.db.WithContext(ctx).First(&action, "id = ?", actionID).Error; err != nil {
		return nil, fmt.Errorf("action not found: %w", err)
	}

	if action.Status != models.ActionStatusPendingApproval {
		return nil, fmt.Errorf("action is not pending approval (status: %s)", action.Status)
	}

	now := time.Now()
	action.Status = models.ActionStatusApproved
	action.ApprovedBy = approverUserID
	action.ApprovedAt = &now

	if err := s.db.WithContext(ctx).Save(&action).Error; err != nil {
		return nil, fmt.Errorf("approve action: %w", err)
	}

	// Update plan pending count
	s.db.WithContext(ctx).Model(&models.ProvisioningPlan{}).
		Where("id = ?", action.ProvisioningPlanID).
		Update("pending_approval", gorm.Expr("GREATEST(pending_approval - 1, 0)"))

	// Record trust success (human approved = agent did the right thing by asking)
	s.recordTrustSuccess(ctx, action.CompanyID, action.AgentID)

	// Execute the action
	go s.executeAction(context.Background(), &action)

	return &action, nil
}

// RejectAction marks an action as rejected.
func (s *ActionQueueService) RejectAction(ctx context.Context, actionID, reason string) (*models.AgentAction, error) {
	var action models.AgentAction
	if err := s.db.WithContext(ctx).First(&action, "id = ?", actionID).Error; err != nil {
		return nil, fmt.Errorf("action not found: %w", err)
	}

	if action.Status != models.ActionStatusPendingApproval {
		return nil, fmt.Errorf("action is not pending approval (status: %s)", action.Status)
	}

	now := time.Now()
	action.Status = models.ActionStatusRejected
	action.ErrorMessage = reason
	action.CompletedAt = &now

	if err := s.db.WithContext(ctx).Save(&action).Error; err != nil {
		return nil, fmt.Errorf("reject action: %w", err)
	}

	// Update plan counters
	s.db.WithContext(ctx).Model(&models.ProvisioningPlan{}).
		Where("id = ?", action.ProvisioningPlanID).
		Updates(map[string]interface{}{
			"pending_approval": gorm.Expr("GREATEST(pending_approval - 1, 0)"),
		})

	s.checkPlanCompletion(ctx, action.ProvisioningPlanID)

	return &action, nil
}

// executeApprovedActions runs all approved (not yet executing) actions in a plan.
func (s *ActionQueueService) executeApprovedActions(ctx context.Context, planID string) {
	var actions []models.AgentAction
	s.db.WithContext(ctx).
		Where("provisioning_plan_id = ? AND status = ?", planID, models.ActionStatusApproved).
		Find(&actions)

	for i := range actions {
		s.executeAction(ctx, &actions[i])
	}
}

// executeAction runs the provisioning logic for a single action.
func (s *ActionQueueService) executeAction(ctx context.Context, action *models.AgentAction) {
	now := time.Now()
	action.Status = models.ActionStatusExecuting
	action.StartedAt = &now
	s.db.WithContext(ctx).Save(action)

	var result models.JSONB
	var execErr error

	switch action.ActionType {
	case models.ActionCreateWallet:
		result, execErr = s.provisionWallet(ctx, action)
	case models.ActionProvisionBankAccount:
		result, execErr = s.provisionBankAccount(ctx, action)
	case models.ActionProvisionCard:
		result, execErr = s.provisionCard(ctx, action)
	case models.ActionSetupOnchainSignature:
		result, execErr = s.setupOnchainSignature(ctx, action)
	case models.ActionInitCompliance:
		result, execErr = s.initCompliance(ctx, action)
	case models.ActionInitCapTable:
		result, execErr = s.initCapTable(ctx, action)
	// Formation-specific executors
	case models.ActionGenerateOperatingAgreement:
		result, execErr = s.generateOperatingAgreement(ctx, action)
	case models.ActionGenerateContractorAgreement:
		result, execErr = s.generateContractorAgreement(ctx, action)
	case models.ActionFileFormation:
		result, execErr = s.executeFileFormation(ctx, action)
	case models.ActionPrepareEIN:
		result, execErr = s.executeEINPrep(ctx, action)
	default:
		execErr = fmt.Errorf("unknown action type: %s", action.ActionType)
	}

	completed := time.Now()
	if execErr != nil {
		action.Status = models.ActionStatusFailed
		action.ErrorMessage = execErr.Error()
		action.CompletedAt = &completed
	} else {
		action.Status = models.ActionStatusCompleted
		action.Output = result
		action.CompletedAt = &completed

		// Create the CompanyFeature record
		featureType, _ := action.Input["feature_type"].(string)
		if featureType != "" {
			s.createCompanyFeature(ctx, action, featureType, result)
		}
	}

	s.db.WithContext(ctx).Save(action)

	// Update plan counters
	if action.ProvisioningPlanID != "" {
		s.db.WithContext(ctx).Model(&models.ProvisioningPlan{}).
			Where("id = ?", action.ProvisioningPlanID).
			Update("completed_actions", gorm.Expr("completed_actions + 1"))

		s.checkPlanCompletion(ctx, action.ProvisioningPlanID)
	}
}

// createCompanyFeature creates a CompanyFeature record for a completed action.
func (s *ActionQueueService) createCompanyFeature(ctx context.Context, action *models.AgentAction, featureType string, metadata models.JSONB) {
	now := time.Now()
	feature := &models.CompanyFeature{
		CompanyID:     action.CompanyID,
		FeatureType:   featureType,
		Status:        "active",
		Provider:      s.getProvider(featureType),
		AgentActionID: action.ID,
		Metadata:      metadata,
		ActivatedAt:   &now,
	}

	// Upsert: if feature already exists, update it
	s.db.WithContext(ctx).
		Where("company_id = ? AND feature_type = ?", action.CompanyID, featureType).
		Assign(feature).
		FirstOrCreate(feature)
}

func (s *ActionQueueService) getProvider(featureType string) string {
	switch featureType {
	case models.FeatureBankAccount, models.FeatureVirtualCard:
		return "wirex"
	case models.FeatureOnchainSignature, models.FeatureWallet:
		return "solana"
	default:
		return "internal"
	}
}

// checkPlanCompletion checks if all actions in a plan are done and updates status.
func (s *ActionQueueService) checkPlanCompletion(ctx context.Context, planID string) {
	if planID == "" {
		return
	}

	var plan models.ProvisioningPlan
	if err := s.db.WithContext(ctx).First(&plan, "id = ?", planID).Error; err != nil {
		return
	}

	var counts struct {
		Total     int64
		Completed int64
		Failed    int64
		Rejected  int64
		Pending   int64
	}

	s.db.WithContext(ctx).Model(&models.AgentAction{}).
		Where("provisioning_plan_id = ?", planID).
		Count(&counts.Total)
	s.db.WithContext(ctx).Model(&models.AgentAction{}).
		Where("provisioning_plan_id = ? AND status = ?", planID, models.ActionStatusCompleted).
		Count(&counts.Completed)
	s.db.WithContext(ctx).Model(&models.AgentAction{}).
		Where("provisioning_plan_id = ? AND status = ?", planID, models.ActionStatusFailed).
		Count(&counts.Failed)
	s.db.WithContext(ctx).Model(&models.AgentAction{}).
		Where("provisioning_plan_id = ? AND status = ?", planID, models.ActionStatusRejected).
		Count(&counts.Rejected)
	s.db.WithContext(ctx).Model(&models.AgentAction{}).
		Where("provisioning_plan_id = ? AND status = ?", planID, models.ActionStatusPendingApproval).
		Count(&counts.Pending)

	done := counts.Completed + counts.Failed + counts.Rejected
	if done == counts.Total && counts.Pending == 0 {
		now := time.Now()
		status := models.PlanStatusCompleted
		if counts.Failed > 0 || counts.Rejected > 0 {
			if counts.Completed > 0 {
				status = models.PlanStatusPartial
			} else {
				status = models.PlanStatusFailed
			}
		}
		s.db.WithContext(ctx).Model(&plan).Updates(map[string]interface{}{
			"status":       status,
			"completed_at": &now,
		})
	}
}

// recordTrustSuccess increments the success count for agent+company trust.
func (s *ActionQueueService) recordTrustSuccess(ctx context.Context, companyID, agentID string) {
	s.db.WithContext(ctx).Exec(`
		INSERT INTO trust_states (id, company_id, agent_id, level, success_count, correction_count, threshold_amount, updated_at)
		VALUES (gen_random_uuid(), ?, ?, 1, 1, 0, 1000.00, NOW())
		ON CONFLICT (company_id, agent_id)
		DO UPDATE SET
			success_count = trust_states.success_count + 1,
			correction_rate = CAST(trust_states.correction_count AS FLOAT) / GREATEST(trust_states.success_count + 1, 1),
			updated_at = NOW()
	`, companyID, agentID)
}

// --- Provisioning implementations ---
// Each method calls the appropriate external API or internal service.

func (s *ActionQueueService) provisionWallet(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	entityID, _ := action.Input["entity_id"].(string)
	if entityID == "" {
		return nil, fmt.Errorf("entity_id required for wallet provisioning")
	}

	// Check if wallet already exists for this company
	var existing models.CompanyWallet
	err := s.db.WithContext(ctx).
		Where("company_id = ? AND is_primary = ?", action.CompanyID, true).
		First(&existing).Error
	if err == nil {
		return models.JSONB{
			"status":         "already_exists",
			"wallet_address": existing.WalletAddress,
			"network":        existing.Network,
		}, nil
	}

	// Derive deterministic wallet address from company external ID
	var company models.Company
	if err := s.db.WithContext(ctx).First(&company, "id = ? OR external_id = ?", action.CompanyID, action.CompanyID).Error; err != nil {
		return nil, fmt.Errorf("company not found: %w", err)
	}

	// Create wallet record (actual address derivation happens in the wallet service)
	wallet := &models.CompanyWallet{
		CompanyID:     company.ID,
		WalletAddress: fmt.Sprintf("pending-%s", company.ExternalID),
		ChainType:     "solana",
		Network:       "solana-devnet",
		Label:         "operating",
		IsPrimary:     true,
		Status:        "active",
	}
	if err := s.db.WithContext(ctx).Create(wallet).Error; err != nil {
		return nil, fmt.Errorf("create wallet: %w", err)
	}

	return models.JSONB{
		"status":         "created",
		"wallet_id":      wallet.ID,
		"wallet_address": wallet.WalletAddress,
		"network":        wallet.Network,
	}, nil
}

func (s *ActionQueueService) provisionBankAccount(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	// In production: call Wirex API to create business account
	// For now: create a placeholder that will be linked to Wirex on activation
	return models.JSONB{
		"status":   "provisioned",
		"provider": "wirex",
		"message":  "Bank account creation initiated via Wirex. Complete KYC to activate.",
		"currencies": []string{"USD", "EUR"},
	}, nil
}

func (s *ActionQueueService) provisionCard(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	// In production: call Wirex card API
	// For now: create a placeholder
	return models.JSONB{
		"status":   "provisioned",
		"provider": "wirex",
		"type":     "virtual",
		"message":  "Virtual card creation initiated via Wirex. Complete KYC to activate.",
	}, nil
}

func (s *ActionQueueService) setupOnchainSignature(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	entityID, _ := action.Input["entity_id"].(string)
	if entityID == "" {
		return nil, fmt.Errorf("entity_id required for on-chain signature setup")
	}

	// Derive signing keypair from entity (same pattern as wallet derivation)
	var entity models.Entity
	if err := s.db.WithContext(ctx).First(&entity, "id = ?", entityID).Error; err != nil {
		return nil, fmt.Errorf("entity not found: %w", err)
	}

	// For now: store the signing capability metadata
	// In production: derive Ed25519 keypair from entity.ExternalID seed
	return models.JSONB{
		"status":     "configured",
		"provider":   "solana",
		"entity_id":  entity.ID,
		"modes":      []string{"offchain", "onchain"},
		"message":    "On-chain signature capability configured. Off-chain signing available immediately. On-chain anchoring available for high-value documents.",
	}, nil
}

func (s *ActionQueueService) initCompliance(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	entityID, _ := action.Input["entity_id"].(string)
	if entityID == "" {
		return nil, fmt.Errorf("entity_id required for compliance initialization")
	}

	var entity models.Entity
	if err := s.db.WithContext(ctx).First(&entity, "id = ?", entityID).Error; err != nil {
		return nil, fmt.Errorf("entity not found: %w", err)
	}

	// Create compliance deadlines based on jurisdiction
	deadlines := s.buildComplianceDeadlines(entity)
	for _, d := range deadlines {
		s.db.WithContext(ctx).Create(&d)
	}

	return models.JSONB{
		"status":          "initialized",
		"deadlines_count": len(deadlines),
		"entity_id":       entity.ID,
		"jurisdiction":    entity.Jurisdiction,
	}, nil
}

func (s *ActionQueueService) buildComplianceDeadlines(entity models.Entity) []models.ComplianceDeadline {
	now := time.Now()
	year := now.Year()
	var deadlines []models.ComplianceDeadline

	base := models.ComplianceDeadline{
		EntityID: entity.ID,
		Status:   "upcoming",
	}

	switch entity.Jurisdiction {
	case "DE":
		// Delaware annual report: March 1
		ar := base
		ar.DeadlineType = "annual_report"
		ar.DueDate = time.Date(year+1, 3, 1, 0, 0, 0, 0, time.UTC)
		deadlines = append(deadlines, ar)

		// Delaware franchise tax: March 1
		ft := base
		ft.DeadlineType = "franchise_tax"
		ft.DueDate = time.Date(year+1, 3, 1, 0, 0, 0, 0, time.UTC)
		deadlines = append(deadlines, ft)

	case "WY":
		// Wyoming annual report: first day of anniversary month
		ar := base
		ar.DeadlineType = "annual_report"
		ar.DueDate = time.Date(year+1, now.Month(), 1, 0, 0, 0, 0, time.UTC)
		deadlines = append(deadlines, ar)
	}

	// BOI report: 90 days from formation for new entities (post-2024)
	boi := base
	boi.DeadlineType = "boi_report"
	boi.DueDate = now.AddDate(0, 0, 90)
	deadlines = append(deadlines, boi)

	return deadlines
}

func (s *ActionQueueService) initCapTable(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	entityID, _ := action.Input["entity_id"].(string)
	if entityID == "" {
		return nil, fmt.Errorf("entity_id required for cap table initialization")
	}

	var entity models.Entity
	if err := s.db.WithContext(ctx).Preload("Members").First(&entity, "id = ?", entityID).Error; err != nil {
		return nil, fmt.Errorf("entity not found: %w", err)
	}

	// Build cap table summary from members
	capTable := make([]map[string]interface{}, 0, len(entity.Members))
	for _, m := range entity.Members {
		capTable = append(capTable, map[string]interface{}{
			"name":                 m.Name,
			"email":                m.Email,
			"role":                 m.Role,
			"ownership_percentage": m.OwnershipPercentage,
		})
	}

	return models.JSONB{
		"status":            "initialized",
		"entity_id":         entity.ID,
		"entity_type":       entity.EntityType,
		"authorized_shares": 10000000, // 10M default for C-Corp
		"members":           capTable,
	}, nil
}

// --- Formation-specific executor methods ---

func (s *ActionQueueService) generateOperatingAgreement(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	companyName, _ := action.Input["company_name"].(string)
	entityType, _ := action.Input["entity_type"].(string)
	jurisdiction, _ := action.Input["jurisdiction"].(string)

	docName := "Operating Agreement"
	if strings.ToLower(entityType) == "c_corp" || strings.ToLower(entityType) == "c-corp" {
		docName = "Corporate Bylaws"
	}

	return models.JSONB{
		"status":        "generated",
		"document_name": docName,
		"company_name":  companyName,
		"entity_type":   entityType,
		"jurisdiction":  jurisdiction,
		"message":       fmt.Sprintf("%s generated for %s. Ready for review and signing.", docName, companyName),
	}, nil
}

func (s *ActionQueueService) generateContractorAgreement(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	companyName, _ := action.Input["company_name"].(string)

	return models.JSONB{
		"status":        "generated",
		"document_name": "Contractor Agreement Template (w/ IP assignment + NDA)",
		"company_name":  companyName,
		"includes":      []string{"IP Assignment", "NDA", "Work-for-Hire Clause", "Confidentiality"},
		"message":       fmt.Sprintf("Contractor agreement template with IP assignment and NDA generated for %s.", companyName),
	}, nil
}

func (s *ActionQueueService) executeFileFormation(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	companyName, _ := action.Input["company_name"].(string)
	jurisdiction, _ := action.Input["jurisdiction"].(string)
	entityType, _ := action.Input["entity_type"].(string)

	docType := "Articles of Organization"
	if strings.ToLower(entityType) == "c_corp" || strings.ToLower(entityType) == "c-corp" {
		docType = "Certificate of Incorporation"
	}

	// Mark as ready to file — actual state API submission is a future integration
	return models.JSONB{
		"status":        "ready_to_file",
		"document_type": docType,
		"company_name":  companyName,
		"jurisdiction":  jurisdiction,
		"filing_method": "electronic",
		"estimated_processing": "3-5 business days (standard), 1-2 days (expedited)",
		"message":       fmt.Sprintf("%s for %s prepared and ready for filing with %s.", docType, companyName, jurisdiction),
	}, nil
}

func (s *ActionQueueService) executeEINPrep(ctx context.Context, action *models.AgentAction) (models.JSONB, error) {
	companyName, _ := action.Input["company_name"].(string)
	entityType, _ := action.Input["entity_type"].(string)

	irsEntityType := "Limited Liability Company"
	if strings.ToLower(entityType) == "c_corp" || strings.ToLower(entityType) == "c-corp" {
		irsEntityType = "Corporation"
	}

	return models.JSONB{
		"status":          "prepared",
		"form":            "IRS Form SS-4",
		"company_name":    companyName,
		"irs_entity_type": irsEntityType,
		"application_method": "online (IRS.gov) or fax",
		"estimated_processing": "4-7 business days (online is immediate during business hours)",
		"message":         fmt.Sprintf("EIN application (SS-4) prepared for %s. Apply at IRS.gov or submit via fax.", companyName),
	}, nil
}

// --- Query methods for API/dashboard ---

// GetPendingActions returns actions awaiting approval for a company.
func (s *ActionQueueService) GetPendingActions(ctx context.Context, companyID string) ([]models.AgentAction, error) {
	var actions []models.AgentAction
	err := s.db.WithContext(ctx).
		Where("company_id = ? AND status = ?", companyID, models.ActionStatusPendingApproval).
		Order("priority ASC, created_at ASC").
		Find(&actions).Error
	return actions, err
}

// GetActionHistory returns completed/failed/rejected actions for a company.
func (s *ActionQueueService) GetActionHistory(ctx context.Context, companyID string, limit int) ([]models.AgentAction, error) {
	if limit <= 0 {
		limit = 50
	}
	var actions []models.AgentAction
	err := s.db.WithContext(ctx).
		Where("company_id = ? AND status IN ?", companyID,
			[]string{models.ActionStatusCompleted, models.ActionStatusFailed, models.ActionStatusRejected, models.ActionStatusExecuting}).
		Order("created_at DESC").
		Limit(limit).
		Find(&actions).Error
	return actions, err
}

// GetProvisioningPlans returns all provisioning plans for a company.
func (s *ActionQueueService) GetProvisioningPlans(ctx context.Context, companyID string) ([]models.ProvisioningPlan, error) {
	var plans []models.ProvisioningPlan
	err := s.db.WithContext(ctx).
		Preload("Actions").
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Find(&plans).Error
	return plans, err
}

// GetProvisioningPlan returns a single plan with its actions.
func (s *ActionQueueService) GetProvisioningPlan(ctx context.Context, planID string) (*models.ProvisioningPlan, error) {
	var plan models.ProvisioningPlan
	err := s.db.WithContext(ctx).
		Preload("Actions", func(db *gorm.DB) *gorm.DB {
			return db.Order("priority ASC")
		}).
		First(&plan, "id = ?", planID).Error
	if err != nil {
		return nil, err
	}
	return &plan, nil
}

// GetCompanyFeatures returns all provisioned features for a company.
func (s *ActionQueueService) GetCompanyFeatures(ctx context.Context, companyID string) ([]models.CompanyFeature, error) {
	var features []models.CompanyFeature
	err := s.db.WithContext(ctx).
		Where("company_id = ?", companyID).
		Order("created_at ASC").
		Find(&features).Error
	return features, err
}

// GetActivityFeed returns a unified feed of recent agent actions for a company.
func (s *ActionQueueService) GetActivityFeed(ctx context.Context, companyID string, limit int) ([]models.AgentAction, error) {
	if limit <= 0 {
		limit = 30
	}
	var actions []models.AgentAction
	err := s.db.WithContext(ctx).
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Limit(limit).
		Find(&actions).Error
	return actions, err
}

// FormationPlanAdapter wraps ActionQueueService to implement agentruntime.FormationPlanCreator.
type FormationPlanAdapter struct {
	svc *ActionQueueService
}

// NewFormationPlanAdapter creates a new adapter.
func NewFormationPlanAdapter(svc *ActionQueueService) *FormationPlanAdapter {
	return &FormationPlanAdapter{svc: svc}
}

// CreateFormationPlan implements agentruntime.FormationPlanCreator.
func (a *FormationPlanAdapter) CreateFormationPlan(ctx context.Context, companyID, entityID, entityType, jurisdiction, companyName string) (interface{}, error) {
	return a.svc.CreateFormationPlan(ctx, companyID, entityID, entityType, jurisdiction, companyName)
}
