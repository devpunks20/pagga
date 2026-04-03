package services

import (
	"context"
	"errors"
	"fmt"
	"time"

	"pagga_backend/app/internal/models"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// FormationAgent handles company incorporation and entity compliance
type FormationAgent struct {
	db              *gorm.DB
	legalAgent      *LegalAgent
	workflowEngine  *WorkflowEngine
	stateAPIService *StateAPIService
	paggaService    *PaggaService
}

// FormationIntakeRequest represents the initial incorporation request
type FormationIntakeRequest struct {
	CompanyName      string                `json:"company_name" binding:"required"`
	EntityType       string                `json:"entity_type" binding:"required,oneof=LLC C-Corp"`
	Jurisdiction     string                `json:"jurisdiction" binding:"required,oneof=DE WY"`
	Members          []MemberInfo          `json:"members" binding:"required,min=1"`
	RegisteredAgent  string                `json:"registered_agent"`
	PrincipalAddress models.Address        `json:"principal_address" binding:"required"`
}

// MemberInfo represents a member/officer in the intake
type MemberInfo struct {
	Name                string         `json:"name" binding:"required"`
	Email               string         `json:"email" binding:"required,email"`
	Role                string         `json:"role" binding:"required,oneof=member manager director officer"`
	OwnershipPercentage float64        `json:"ownership_percentage"`
	Address             models.Address `json:"address"`
}

// FormationResponse represents the response after intake validation
type FormationResponse struct {
	EntityID       string `json:"entity_id"`
	WorkflowID     string `json:"workflow_id"`
	CurrentStep    string `json:"current_step"`
	NextAction     string `json:"next_action"`
	RequiresApproval bool `json:"requires_approval"`
	Message        string `json:"message"`
}

// NewFormationAgent creates a new formation agent
func NewFormationAgent(db *gorm.DB, paggaService *PaggaService) *FormationAgent {
	return &FormationAgent{
		db:              db,
		legalAgent:      NewLegalAgent(db),
		workflowEngine:  NewWorkflowEngine(db),
		stateAPIService: NewStateAPIService(),
		paggaService:    paggaService,
	}
}

// StartIncorporation initiates the 7-step incorporation workflow
func (fa *FormationAgent) StartIncorporation(userID string, req FormationIntakeRequest) (*FormationResponse, error) {
	// Step 1: Validate intake
	if err := fa.validateIntake(req); err != nil {
		return nil, fmt.Errorf("intake validation failed: %w", err)
	}

	// Determine registered agent — Pagga provides this as a built-in service
	registeredAgent := req.RegisteredAgent
	if registeredAgent == "" || registeredAgent == "pagga_default" {
		if req.Jurisdiction == "WY" {
			registeredAgent = "Pagga Registered Agent — 1712 Pioneer Ave, Suite 500, Cheyenne, WY 82001"
		} else {
			registeredAgent = "Pagga Registered Agent — 850 New Burton Rd, Suite 201, Dover, DE 19904"
		}
	}

	// Create entity record
	entity := &models.Entity{
		ExternalID:       uuid.New().String(),
		UserID:           userID,
		CompanyName:      req.CompanyName,
		LegalName:        fa.formatLegalName(req.CompanyName, req.EntityType, req.Jurisdiction),
		EntityType:       req.EntityType,
		Jurisdiction:     req.Jurisdiction,
		Status:           "draft",
		RegisteredAgent:  registeredAgent,
		PrincipalAddress: req.PrincipalAddress,
	}

	if err := fa.db.Create(entity).Error; err != nil {
		return nil, fmt.Errorf("failed to create entity: %w", err)
	}

	// Create members
	for _, m := range req.Members {
		member := &models.EntityMember{
			EntityID:            entity.ID,
			Name:                m.Name,
			Email:               m.Email,
			Role:                m.Role,
			OwnershipPercentage: m.OwnershipPercentage,
			Address:             m.Address,
			IsActive:            true,
		}
		if err := fa.db.Create(member).Error; err != nil {
			return nil, fmt.Errorf("failed to create member: %w", err)
		}
	}

	// Initialize incorporation workflow
	workflow := &models.Workflow{
		ExternalID:     uuid.New().String(),
		EntityID:       entity.ID,
		WorkflowType:   "incorporation",
		CurrentStep:    "name_check",
		Status:         "in_progress",
		StepsCompleted: []string{},
		StepData:       models.JSONB{},
		StartedAt:      time.Now(),
	}

	if err := fa.db.Create(workflow).Error; err != nil {
		return nil, fmt.Errorf("failed to create workflow: %w", err)
	}

	// Execute Step 2: Name availability check
	nameAvailable, err := fa.checkNameAvailability(req.CompanyName, req.Jurisdiction)
	if err != nil {
		return nil, fmt.Errorf("name check failed: %w", err)
	}

	if !nameAvailable {
		return &FormationResponse{
			EntityID:    entity.ExternalID,
			WorkflowID:  workflow.ExternalID,
			CurrentStep: "name_check",
			NextAction:  "choose_alternative_name",
			Message:     fmt.Sprintf("Company name '%s' is not available in %s. Please choose an alternative.", req.CompanyName, req.Jurisdiction),
		}, nil
	}

	// Mark name check as completed
	workflow.CurrentStep = "document_generation"
	workflow.StepsCompleted = []string{"intake", "name_check"}
	fa.db.Save(workflow)

	// Trigger document generation (async)
	go fa.generateFormationDocuments(entity.ID, workflow.ID)

	return &FormationResponse{
		EntityID:    entity.ExternalID,
		WorkflowID:  workflow.ExternalID,
		CurrentStep: "document_generation",
		NextAction:  "wait_for_documents",
		Message:     "Name is available! Generating formation documents...",
	}, nil
}

// validateIntake validates the intake request
func (fa *FormationAgent) validateIntake(req FormationIntakeRequest) error {
	// Validate company name
	if len(req.CompanyName) < 3 {
		return errors.New("company name must be at least 3 characters")
	}
	if len(req.CompanyName) > 100 {
		return errors.New("company name must be less than 100 characters")
	}

	// Validate entity type for jurisdiction
	if req.Jurisdiction == "WY" && req.EntityType == "C-Corp" {
		return errors.New("Wyoming C-Corp formation not yet supported")
	}

	// Validate ownership percentages sum to 100%
	totalOwnership := 0.0
	for _, m := range req.Members {
		totalOwnership += m.OwnershipPercentage
	}
	if totalOwnership > 0 && (totalOwnership < 99.99 || totalOwnership > 100.01) {
		return fmt.Errorf("ownership percentages must sum to 100%%, got %.2f%%", totalOwnership)
	}

	// Validate at least one member
	if len(req.Members) == 0 {
		return errors.New("at least one member is required")
	}

	return nil
}

// checkNameAvailability checks if company name is available
func (fa *FormationAgent) checkNameAvailability(companyName, jurisdiction string) (bool, error) {
	// Call state API to check name availability
	return fa.stateAPIService.CheckNameAvailability(companyName, jurisdiction)
}

// formatLegalName formats the legal entity name
func (fa *FormationAgent) formatLegalName(companyName, entityType, jurisdiction string) string {
	suffix := ""
	if entityType == "LLC" {
		suffix = "LLC"
	} else if entityType == "C-Corp" {
		suffix = "Inc."
	}
	return fmt.Sprintf("%s, %s", companyName, suffix)
}

// generateFormationDocuments triggers Legal Agent to generate documents
func (fa *FormationAgent) generateFormationDocuments(entityID, workflowID uint) error {
	// Load entity and members
	var entity models.Entity
	if err := fa.db.Preload("Members").First(&entity, entityID).Error; err != nil {
		return err
	}

	// Determine which documents to generate
	documents := fa.getRequiredDocuments(entity.EntityType, entity.Jurisdiction)

	// Call Legal Agent
	documentIDs, err := fa.legalAgent.GenerateFormationDocuments(&entity, documents)
	if err != nil {
		fa.workflowEngine.MarkStepFailed(workflowID, "document_generation", err.Error())
		return err
	}

	// Update workflow
	var workflow models.Workflow
	if err := fa.db.First(&workflow, workflowID).Error; err != nil {
		return err
	}

	workflow.CurrentStep = "review"
	workflow.StepsCompleted = append(workflow.StepsCompleted, "document_generation")
	workflow.StepData["document_ids"] = documentIDs
	fa.db.Save(&workflow)

	return nil
}

// getRequiredDocuments returns list of required documents for entity type
func (fa *FormationAgent) getRequiredDocuments(entityType, jurisdiction string) []string {
	if jurisdiction == "DE" {
		if entityType == "LLC" {
			return []string{"certificate_of_formation", "operating_agreement"}
		}
		return []string{"certificate_of_incorporation", "bylaws", "initial_board_consent", "incorporator_action"}
	} else if jurisdiction == "WY" {
		return []string{"articles_of_organization", "operating_agreement"}
	}
	return []string{}
}

// ApproveDocuments handles founder approval of generated documents
func (fa *FormationAgent) ApproveDocuments(workflowID string, approvedBy string) (*FormationResponse, error) {
	var workflow models.Workflow
	if err := fa.db.Where("external_id = ?", workflowID).Preload("Entity").First(&workflow).Error; err != nil {
		return nil, err
	}

	if workflow.CurrentStep != "review" {
		return nil, fmt.Errorf("workflow is not in review step, current step: %s", workflow.CurrentStep)
	}

	// Mark approval
	workflow.CurrentStep = "filing"
	workflow.StepsCompleted = append(workflow.StepsCompleted, "review")
	workflow.StepData["approved_by"] = approvedBy
	workflow.StepData["approved_at"] = time.Now()
	fa.db.Save(&workflow)

	// Trigger filing submission (async)
	go fa.submitStateFiling(workflow.EntityID, workflow.ID)

	return &FormationResponse{
		EntityID:    workflow.Entity.ExternalID,
		WorkflowID:  workflow.ExternalID,
		CurrentStep: "filing",
		NextAction:  "wait_for_state_approval",
		Message:     "Documents approved! Submitting filing to state...",
	}, nil
}

// submitStateFiling submits the filing to the state
func (fa *FormationAgent) submitStateFiling(entityID, workflowID uint) error {
	var entity models.Entity
	if err := fa.db.First(&entity, entityID).Error; err != nil {
		return err
	}

	var workflow models.Workflow
	if err := fa.db.First(&workflow, workflowID).Error; err != nil {
		return err
	}

	// Determine filing type
	filingType := "certificate_of_formation"
	if entity.EntityType == "C-Corp" {
		filingType = "certificate_of_incorporation"
	} else if entity.Jurisdiction == "WY" {
		filingType = "articles_of_organization"
	}

	// Extract document IDs from workflow step data (JSONB returns []interface{})
	var docIDs models.JSONArray
	if rawIDs, ok := workflow.StepData["document_ids"]; ok {
		switch ids := rawIDs.(type) {
		case []string:
			docIDs = ids
		case []interface{}:
			for _, id := range ids {
				if s, ok := id.(string); ok {
					docIDs = append(docIDs, s)
				}
			}
		case models.JSONArray:
			docIDs = ids
		}
	}

	// Create filing record
	filing := &models.Filing{
		ExternalID:   uuid.New().String(),
		EntityID:     entityID,
		FilingType:   filingType,
		Jurisdiction: entity.Jurisdiction,
		Status:       "pending",
		DocumentIDs:  docIDs,
		Expedited:    false,
	}
	fa.db.Create(filing)

	// Create Pagga wholesale order for this filing
	if fa.paggaService != nil {
		go func() {
			if _, err := fa.paggaService.CreateOrderFromWorkflow(context.Background(), entityID, workflowID, filing.ID); err != nil {
				fmt.Printf("Warning: failed to create Pagga order for entity %d: %v\n", entityID, err)
			}
		}()
	}

	// Submit to state API
	stateConfirmation, err := fa.stateAPIService.SubmitFiling(filing)
	if err != nil {
		filing.Status = "rejected"
		filing.RejectionReason = err.Error()
		fa.db.Save(filing)
		fa.workflowEngine.MarkStepFailed(workflowID, "filing", err.Error())
		return err
	}

	// Update filing
	now := time.Now()
	filing.Status = "submitted"
	filing.SubmittedAt = &now
	filing.StateConfirmation = stateConfirmation
	fa.db.Save(filing)

	// Update workflow
	workflow.CurrentStep = "ein_application"
	workflow.StepsCompleted = append(workflow.StepsCompleted, "filing")
	workflow.StepData["state_confirmation"] = stateConfirmation
	fa.db.Save(&workflow)

	return nil
}

// GetWorkflowStatus returns current workflow status
func (fa *FormationAgent) GetWorkflowStatus(workflowID string) (*FormationResponse, error) {
	var workflow models.Workflow
	if err := fa.db.Where("external_id = ?", workflowID).Preload("Entity").Preload("Steps").First(&workflow).Error; err != nil {
		return nil, err
	}

	return &FormationResponse{
		EntityID:    workflow.Entity.ExternalID,
		WorkflowID:  workflow.ExternalID,
		CurrentStep: workflow.CurrentStep,
		NextAction:  fa.getNextAction(workflow.CurrentStep),
		Message:     fa.getStepMessage(workflow.CurrentStep, workflow.Status),
	}, nil
}

// getNextAction determines next action based on current step
func (fa *FormationAgent) getNextAction(currentStep string) string {
	actions := map[string]string{
		"name_check":           "confirm_name",
		"document_generation":  "wait_for_documents",
		"review":               "approve_documents",
		"filing":               "wait_for_state_approval",
		"ein_application":      "wait_for_ein",
		"post_formation_setup": "complete",
	}
	return actions[currentStep]
}

// getStepMessage returns user-friendly message for step
func (fa *FormationAgent) getStepMessage(currentStep, status string) string {
	if status == "failed" {
		return "An error occurred. Our team has been notified."
	}
	if status == "completed" {
		return "Your company is fully incorporated!"
	}

	messages := map[string]string{
		"name_check":           "Checking name availability...",
		"document_generation":  "Generating your formation documents...",
		"review":               "Documents ready for review",
		"filing":               "Filing submitted to state. Expected turnaround: 3-5 business days",
		"ein_application":      "EIN application in progress. Expected turnaround: 4-7 business days",
		"post_formation_setup": "Setting up your entity records...",
	}
	return messages[currentStep]
}
