package services

import (
	"fmt"
	"time"

	"pagga_backend/app/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// AgentTaskExecutor handles agent task execution and management
type AgentTaskExecutor struct {
	db                 *gorm.DB
	contractGenerator  *ContractGeneratorService
}

// NewAgentTaskExecutor creates a new task executor
func NewAgentTaskExecutor(db *gorm.DB, contractGen *ContractGeneratorService) *AgentTaskExecutor {
	return &AgentTaskExecutor{
		db:                db,
		contractGenerator: contractGen,
	}
}

// TriggerTaskRequest represents a manual task trigger request
type TriggerTaskRequest struct {
	TaskType string                 `json:"taskType"`
	Input    map[string]interface{} `json:"input"`
}

// TriggerAgentTask manually triggers an agent task
func (ate *AgentTaskExecutor) TriggerAgentTask(partnerID uint, agentID uint, req TriggerTaskRequest) (*models.AgentTask, error) {
	// Get partner-agent connection
	var partnerAgent models.PartnerAgent
	if err := ate.db.Where("partner_id = ? AND agent_id = ? AND status = 'active'", partnerID, agentID).
		First(&partnerAgent).Error; err != nil {
		return nil, fmt.Errorf("active agent connection not found")
	}

	// Create task
	task := &models.AgentTask{
		ExternalID:     uuid.New().String(),
		PartnerAgentID: partnerAgent.ID,
		PartnerID:      partnerID,
		AgentID:        agentID,
		TaskType:       req.TaskType,
		TaskInput:      req.Input,
		Status:         "pending",
		RetryCount:     0,
	}

	if err := ate.db.Create(task).Error; err != nil {
		return nil, fmt.Errorf("failed to create task: %w", err)
	}

	// Execute task asynchronously
	go ate.executeTask(task.ID)

	return task, nil
}

// GetTaskHistory returns task history for a partner-agent connection
func (ate *AgentTaskExecutor) GetTaskHistory(partnerID uint, agentID uint, filters map[string]interface{}, limit, offset int) ([]models.AgentTask, int64, error) {
	var tasks []models.AgentTask
	var total int64

	query := ate.db.Model(&models.AgentTask{}).
		Where("partner_id = ? AND agent_id = ?", partnerID, agentID)

	// Apply filters
	if status, ok := filters["status"].(string); ok && status != "" {
		query = query.Where("status = ?", status)
	}
	if startDate, ok := filters["startDate"].(string); ok && startDate != "" {
		query = query.Where("created_at >= ?", startDate)
	}
	if endDate, ok := filters["endDate"].(string); ok && endDate != "" {
		query = query.Where("created_at <= ?", endDate)
	}

	// Count total
	query.Count(&total)

	// Fetch with pagination
	if err := query.Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&tasks).Error; err != nil {
		return nil, 0, err
	}

	return tasks, total, nil
}

// GetTask retrieves task details
func (ate *AgentTaskExecutor) GetTask(taskID uint) (*models.AgentTask, error) {
	var task models.AgentTask

	if err := ate.db.Preload("PartnerAgent").
		Preload("Partner").
		Preload("Agent").
		First(&task, taskID).Error; err != nil {
		return nil, err
	}

	return &task, nil
}

// ProcessPendingTasks processes all pending tasks (called by background job)
func (ate *AgentTaskExecutor) ProcessPendingTasks() error {
	var tasks []models.AgentTask

	// Get all pending tasks
	if err := ate.db.Where("status = ?", "pending").
		Limit(100).
		Find(&tasks).Error; err != nil {
		return err
	}

	// Execute each task
	for _, task := range tasks {
		go ate.executeTask(task.ID)
	}

	return nil
}

// executeTask executes a single task
func (ate *AgentTaskExecutor) executeTask(taskID uint) {
	var task models.AgentTask

	// Load task with relationships
	if err := ate.db.Preload("PartnerAgent").
		Preload("Agent").
		First(&task, taskID).Error; err != nil {
		return
	}

	// Mark as running
	startTime := time.Now()
	task.Status = "running"
	task.StartedAt = &startTime
	ate.db.Save(&task)

	// Execute based on agent type
	result, cost, err := ate.executeByAgentSlug(task.Agent.Slug, task.TaskType, task.TaskInput, task.PartnerAgent.Config)

	completedTime := time.Now()
	duration := completedTime.Sub(startTime).Milliseconds()

	if err != nil {
		// Mark as failed
		task.Status = "failed"
		task.ErrorMessage = err.Error()
		task.CompletedAt = &completedTime
		task.DurationMs = int(duration)
		ate.db.Save(&task)

		// Increment failed count
		ate.db.Model(&models.PartnerAgent{}).Where("id = ?", task.PartnerAgentID).
			UpdateColumn("tasks_failed", gorm.Expr("tasks_failed + 1"))

		// Retry logic
		if task.RetryCount < 3 {
			task.Status = "pending"
			task.RetryCount++
			ate.db.Save(&task)
		}

		return
	}

	// Mark as completed
	task.Status = "completed"
	task.TaskOutput = result
	task.CostAmount = cost
	task.CompletedAt = &completedTime
	task.DurationMs = int(duration)
	ate.db.Save(&task)

	// Update partner agent stats
	ate.db.Model(&models.PartnerAgent{}).Where("id = ?", task.PartnerAgentID).Updates(map[string]interface{}{
		"tasks_completed":      gorm.Expr("tasks_completed + 1"),
		"total_cost_amount":    gorm.Expr("total_cost_amount + ?", cost),
		"last_run_at":          time.Now(),
	})

	// Update agent global stats
	ate.db.Model(&models.AIAgent{}).Where("id = ?", task.AgentID).
		UpdateColumn("total_tasks_completed", gorm.Expr("total_tasks_completed + 1"))
}

// executeByAgentSlug routes task execution to appropriate handler
func (ate *AgentTaskExecutor) executeByAgentSlug(slug string, taskType string, input map[string]interface{}, config map[string]interface{}) (map[string]interface{}, float64, error) {
	switch slug {
	case "contract-generator":
		return ate.executeContractGeneration(taskType, input, config)
	case "invoice-automation":
		return ate.executeInvoiceAutomation(taskType, input, config)
	case "compliance-monitor":
		return ate.executeComplianceMonitoring(taskType, input, config)
	case "cfo-assistant":
		return ate.executeCFOAssistant(taskType, input, config)
	case "payroll-processor":
		return ate.executePayrollProcessing(taskType, input, config)
	case "intelligence-dashboard":
		return ate.executeIntelligenceDashboard(taskType, input, config)
	default:
		return nil, 0, fmt.Errorf("unsupported agent: %s", slug)
	}
}

// Agent-specific execution handlers

func (ate *AgentTaskExecutor) executeContractGeneration(taskType string, input map[string]interface{}, config map[string]interface{}) (map[string]interface{}, float64, error) {
	if taskType != "generate_contract" {
		return nil, 0, fmt.Errorf("unsupported task type: %s", taskType)
	}

	// Use existing contract generator service
	templateID, ok := input["templateId"].(string)
	if !ok {
		return nil, 0, fmt.Errorf("templateId is required")
	}

	parties, ok := input["parties"].([]interface{})
	if !ok {
		return nil, 0, fmt.Errorf("parties are required")
	}

	_ = input["parameters"].(map[string]interface{})

	// Call contract generation (simplified - would use actual service)
	result := map[string]interface{}{
		"contractId":       uuid.New().String(),
		"contractExternalId": fmt.Sprintf("ctr_%s", uuid.New().String()[:8]),
		"contractUrl":      "/dashboard/legal/contracts/...",
		"generatedAt":      time.Now(),
		"templateUsed":     templateID,
		"partyCount":       len(parties),
	}

	return result, 5.00, nil // $5 per contract
}

func (ate *AgentTaskExecutor) executeInvoiceAutomation(taskType string, input map[string]interface{}, config map[string]interface{}) (map[string]interface{}, float64, error) {
	// Stub implementation
	result := map[string]interface{}{
		"invoiceId":  uuid.New().String(),
		"status":     "sent",
		"sentAt":     time.Now(),
	}

	return result, 0, nil // Subscription-based pricing
}

func (ate *AgentTaskExecutor) executeComplianceMonitoring(taskType string, input map[string]interface{}, config map[string]interface{}) (map[string]interface{}, float64, error) {
	// Stub implementation
	result := map[string]interface{}{
		"complianceStatus": "compliant",
		"checksPerformed":  15,
		"issues":           []string{},
		"checkedAt":        time.Now(),
	}

	return result, 0, nil // Subscription-based pricing
}

func (ate *AgentTaskExecutor) executeCFOAssistant(taskType string, input map[string]interface{}, config map[string]interface{}) (map[string]interface{}, float64, error) {
	// Stub implementation
	result := map[string]interface{}{
		"forecastGenerated": true,
		"period":           "Q1 2026",
		"confidence":        "85%",
	}

	return result, 0, nil // Subscription-based pricing
}

func (ate *AgentTaskExecutor) executePayrollProcessing(taskType string, input map[string]interface{}, config map[string]interface{}) (map[string]interface{}, float64, error) {
	// Stub implementation
	paymentsCount := 1
	if count, ok := input["paymentsCount"].(float64); ok {
		paymentsCount = int(count)
	}

	result := map[string]interface{}{
		"paymentsProcessed": paymentsCount,
		"totalAmount":       input["totalAmount"],
		"processedAt":       time.Now(),
	}

	return result, float64(paymentsCount) * 2.00, nil // $2 per payment
}

func (ate *AgentTaskExecutor) executeIntelligenceDashboard(taskType string, input map[string]interface{}, config map[string]interface{}) (map[string]interface{}, float64, error) {
	// Stub implementation
	result := map[string]interface{}{
		"reportGenerated": true,
		"reportType":      input["reportType"],
		"generatedAt":     time.Now(),
		"dataPoints":      147,
	}

	return result, 0, nil // Free
}
