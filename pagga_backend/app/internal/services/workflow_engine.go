package services

import (
	"fmt"
	"time"

	"pagga_backend/app/internal/models"
	"gorm.io/gorm"
)

// WorkflowEngine manages multi-step workflow execution
type WorkflowEngine struct {
	db *gorm.DB
}

// NewWorkflowEngine creates a new workflow engine
func NewWorkflowEngine(db *gorm.DB) *WorkflowEngine {
	return &WorkflowEngine{db: db}
}

// WorkflowDefinition defines the steps for a workflow type
type WorkflowDefinition struct {
	WorkflowType string
	Steps        []WorkflowStepDefinition
}

// WorkflowStepDefinition defines a single step
type WorkflowStepDefinition struct {
	Name             string
	Order            int
	RequiresApproval bool
	AutoExecute      bool
	Handler          string
}

// GetIncorporationWorkflow returns the 7-step incorporation workflow
func (we *WorkflowEngine) GetIncorporationWorkflow() *WorkflowDefinition {
	return &WorkflowDefinition{
		WorkflowType: "incorporation",
		Steps: []WorkflowStepDefinition{
			{Name: "intake", Order: 1, RequiresApproval: false, AutoExecute: true, Handler: "validateIntake"},
			{Name: "name_check", Order: 2, RequiresApproval: false, AutoExecute: true, Handler: "checkNameAvailability"},
			{Name: "document_generation", Order: 3, RequiresApproval: false, AutoExecute: true, Handler: "generateDocuments"},
			{Name: "review", Order: 4, RequiresApproval: true, AutoExecute: false, Handler: "presentForReview"},
			{Name: "filing", Order: 5, RequiresApproval: false, AutoExecute: true, Handler: "submitFiling"},
			{Name: "ein_application", Order: 6, RequiresApproval: true, AutoExecute: false, Handler: "applyForEIN"},
			{Name: "post_formation_setup", Order: 7, RequiresApproval: false, AutoExecute: true, Handler: "completeFormation"},
		},
	}
}

// CreateWorkflowSteps creates workflow step records
func (we *WorkflowEngine) CreateWorkflowSteps(workflowID uint, definition *WorkflowDefinition) error {
	for _, stepDef := range definition.Steps {
		step := &models.WorkflowStep{
			WorkflowID:       workflowID,
			StepName:         stepDef.Name,
			StepOrder:        stepDef.Order,
			Status:           "pending",
			RequiresApproval: stepDef.RequiresApproval,
			StepData:         models.JSONB{},
		}
		if err := we.db.Create(step).Error; err != nil {
			return fmt.Errorf("failed to create step %s: %w", stepDef.Name, err)
		}
	}
	return nil
}

// AdvanceWorkflow moves workflow to next step
func (we *WorkflowEngine) AdvanceWorkflow(workflowID uint, currentStep string) error {
	var workflow models.Workflow
	if err := we.db.Preload("Steps").First(&workflow, workflowID).Error; err != nil {
		return err
	}

	// Find current step
	var currentStepRecord *models.WorkflowStep
	for i := range workflow.Steps {
		if workflow.Steps[i].StepName == currentStep {
			currentStepRecord = &workflow.Steps[i]
			break
		}
	}

	if currentStepRecord == nil {
		return fmt.Errorf("current step %s not found", currentStep)
	}

	// Mark current step as completed
	now := time.Now()
	currentStepRecord.Status = "completed"
	currentStepRecord.CompletedAt = &now
	we.db.Save(currentStepRecord)

	// Find next step
	nextStepOrder := currentStepRecord.StepOrder + 1
	var nextStep *models.WorkflowStep
	for i := range workflow.Steps {
		if workflow.Steps[i].StepOrder == nextStepOrder {
			nextStep = &workflow.Steps[i]
			break
		}
	}

	if nextStep == nil {
		// No more steps - mark workflow as completed
		workflow.Status = "completed"
		workflow.CompletedAt = &now
		we.db.Save(&workflow)
		return nil
	}

	// Advance to next step
	workflow.CurrentStep = nextStep.StepName
	workflow.StepsCompleted = append(workflow.StepsCompleted, currentStep)
	nextStep.Status = "in_progress"
	nextStep.StartedAt = &now

	we.db.Save(&workflow)
	we.db.Save(nextStep)

	return nil
}

// MarkStepCompleted marks a step as completed
func (we *WorkflowEngine) MarkStepCompleted(workflowID uint, stepName string) error {
	var step models.WorkflowStep
	if err := we.db.Where("workflow_id = ? AND step_name = ?", workflowID, stepName).First(&step).Error; err != nil {
		return err
	}

	now := time.Now()
	step.Status = "completed"
	step.CompletedAt = &now
	return we.db.Save(&step).Error
}

// MarkStepFailed marks a step as failed
func (we *WorkflowEngine) MarkStepFailed(workflowID uint, stepName string, errorMessage string) error {
	var step models.WorkflowStep
	if err := we.db.Where("workflow_id = ? AND step_name = ?", workflowID, stepName).First(&step).Error; err != nil {
		return err
	}

	step.Status = "failed"
	step.ErrorMessage = errorMessage
	if err := we.db.Save(&step).Error; err != nil {
		return err
	}

	// Mark workflow as failed
	var workflow models.Workflow
	if err := we.db.First(&workflow, workflowID).Error; err != nil {
		return err
	}
	workflow.Status = "failed"
	return we.db.Save(&workflow).Error
}

// ApproveStep approves a step that requires approval
func (we *WorkflowEngine) ApproveStep(workflowID uint, stepName string, approvedBy string) error {
	var step models.WorkflowStep
	if err := we.db.Where("workflow_id = ? AND step_name = ?", workflowID, stepName).First(&step).Error; err != nil {
		return err
	}

	if !step.RequiresApproval {
		return fmt.Errorf("step %s does not require approval", stepName)
	}

	now := time.Now()
	step.ApprovedBy = approvedBy
	step.ApprovedAt = &now
	step.Status = "completed"
	step.CompletedAt = &now

	return we.db.Save(&step).Error
}

// GetWorkflowProgress returns progress information
func (we *WorkflowEngine) GetWorkflowProgress(workflowID uint) (map[string]interface{}, error) {
	var workflow models.Workflow
	if err := we.db.Preload("Steps").First(&workflow, workflowID).Error; err != nil {
		return nil, err
	}

	totalSteps := len(workflow.Steps)
	completedSteps := 0
	for _, step := range workflow.Steps {
		if step.Status == "completed" {
			completedSteps++
		}
	}

	percentComplete := 0
	if totalSteps > 0 {
		percentComplete = (completedSteps * 100) / totalSteps
	}

	return map[string]interface{}{
		"workflow_id":      workflow.ExternalID,
		"workflow_type":    workflow.WorkflowType,
		"status":           workflow.Status,
		"current_step":     workflow.CurrentStep,
		"total_steps":      totalSteps,
		"completed_steps":  completedSteps,
		"percent_complete": percentComplete,
		"started_at":       workflow.StartedAt,
		"completed_at":     workflow.CompletedAt,
		"steps":            workflow.Steps,
	}, nil
}

// RetryFailedStep retries a failed step
func (we *WorkflowEngine) RetryFailedStep(workflowID uint, stepName string) error {
	var step models.WorkflowStep
	if err := we.db.Where("workflow_id = ? AND step_name = ?", workflowID, stepName).First(&step).Error; err != nil {
		return err
	}

	if step.Status != "failed" {
		return fmt.Errorf("step %s is not in failed state", stepName)
	}

	// Reset step to in_progress
	now := time.Now()
	step.Status = "in_progress"
	step.StartedAt = &now
	step.ErrorMessage = ""

	return we.db.Save(&step).Error
}
