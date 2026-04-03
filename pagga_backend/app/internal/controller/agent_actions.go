package controller

import (
	"net/http"

	"pagga_backend/app/internal/models"

	"github.com/gin-gonic/gin"
)

// GetAgentActions returns all agent actions for the authenticated company.
// Supports filters: status, agent_id, action_type
func (ctrl *Controller) GetAgentActions(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	if companyID == nil || companyID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "company context required"})
		return
	}

	status := c.Query("status")
	agentID := c.Query("agent_id")

	var actions []models.AgentAction
	q := ctrl.db.Where("company_id = ?", companyID)
	if status != "" {
		q = q.Where("status = ?", status)
	}
	if agentID != "" {
		q = q.Where("agent_id = ?", agentID)
	}
	q.Order("created_at DESC").Limit(100).Find(&actions)

	c.JSON(http.StatusOK, gin.H{"actions": actions, "total": len(actions)})
}

// GetAgentAction returns a single agent action by ID.
func (ctrl *Controller) GetAgentAction(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	actionID := c.Param("id")

	var action models.AgentAction
	if err := ctrl.db.Where("id = ? AND company_id = ?", actionID, companyID).First(&action).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "action not found"})
		return
	}

	c.JSON(http.StatusOK, action)
}

// ApproveAgentAction approves a pending agent action.
func (ctrl *Controller) ApproveAgentAction(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	userID, _ := c.Get("user_id")
	actionID := c.Param("id")

	// Verify action belongs to company
	var action models.AgentAction
	if err := ctrl.db.Where("id = ? AND company_id = ?", actionID, companyID).First(&action).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "action not found"})
		return
	}

	approverID := ""
	if uid, ok := userID.(string); ok {
		approverID = uid
	}

	result, err := ctrl.services.ActionQueue.ApproveAction(c.Request.Context(), actionID, approverID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"action": result, "message": "Action approved and execution started"})
}

// RejectAgentAction rejects a pending agent action.
func (ctrl *Controller) RejectAgentAction(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	actionID := c.Param("id")

	// Verify action belongs to company
	var action models.AgentAction
	if err := ctrl.db.Where("id = ? AND company_id = ?", actionID, companyID).First(&action).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "action not found"})
		return
	}

	var body struct {
		Reason string `json:"reason"`
	}
	c.ShouldBindJSON(&body)

	result, err := ctrl.services.ActionQueue.RejectAction(c.Request.Context(), actionID, body.Reason)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"action": result, "message": "Action rejected"})
}

// GetProvisioningPlans returns all provisioning plans for the company.
func (ctrl *Controller) GetProvisioningPlans(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	if companyID == nil || companyID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "company context required"})
		return
	}

	plans, err := ctrl.services.ActionQueue.GetProvisioningPlans(c.Request.Context(), companyID.(string))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch plans"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"plans": plans, "total": len(plans)})
}

// GetProvisioningPlan returns a single provisioning plan with its actions.
func (ctrl *Controller) GetProvisioningPlan(c *gin.Context) {
	planID := c.Param("id")

	plan, err := ctrl.services.ActionQueue.GetProvisioningPlan(c.Request.Context(), planID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "plan not found"})
		return
	}

	c.JSON(http.StatusOK, plan)
}

// GetCompanyFeatures returns all provisioned features for the company.
func (ctrl *Controller) GetCompanyFeatures(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	if companyID == nil || companyID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "company context required"})
		return
	}

	features, err := ctrl.services.ActionQueue.GetCompanyFeatures(c.Request.Context(), companyID.(string))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch features"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"features": features, "total": len(features)})
}

// GetActivityFeed returns a unified activity feed for the company.
func (ctrl *Controller) GetActivityFeed(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	if companyID == nil || companyID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "company context required"})
		return
	}

	actions, err := ctrl.services.ActionQueue.GetActivityFeed(c.Request.Context(), companyID.(string), 30)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch activity"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"feed": actions, "total": len(actions)})
}

// GetDefaultFeatures returns smart default features for an entity type.
func (ctrl *Controller) GetDefaultFeatures(c *gin.Context) {
	workflowID := c.Param("workflowId")

	var workflow models.Workflow
	if err := ctrl.db.First(&workflow, "id = ?", workflowID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "workflow not found"})
		return
	}

	var entity models.Entity
	if err := ctrl.db.First(&entity, workflow.EntityID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "entity not found"})
		return
	}

	defaults := models.DefaultFeatures(entity.EntityType)

	// Build feature info with descriptions
	type FeatureInfo struct {
		Type        string `json:"type"`
		Name        string `json:"name"`
		Description string `json:"description"`
		Provider    string `json:"provider"`
		Default     bool   `json:"default"`
	}

	allFeatures := []FeatureInfo{
		{Type: models.FeatureWallet, Name: "Company Wallet", Description: "Solana wallet for treasury management", Provider: "solana", Default: true},
		{Type: models.FeatureBankAccount, Name: "Bank Account", Description: "Business bank account via Wirex (USD/EUR)", Provider: "wirex", Default: true},
		{Type: models.FeatureVirtualCard, Name: "Virtual Card", Description: "Corporate virtual card with spending limits", Provider: "wirex", Default: true},
		{Type: models.FeatureOnchainSignature, Name: "On-Chain Signature", Description: "Cryptographic document signing with optional blockchain anchoring", Provider: "solana", Default: true},
		{Type: models.FeatureComplianceMonitoring, Name: "Compliance Monitoring", Description: "Automated compliance deadline tracking", Provider: "internal", Default: true},
		{Type: models.FeatureCapTable, Name: "Cap Table", Description: "Equity ownership tracking and management", Provider: "internal", Default: entity.EntityType == "C-Corp"},
	}

	// Mark which ones are in defaults
	defaultSet := make(map[string]bool)
	for _, d := range defaults {
		defaultSet[d] = true
	}
	for i := range allFeatures {
		allFeatures[i].Default = defaultSet[allFeatures[i].Type]
	}

	c.JSON(http.StatusOK, gin.H{
		"entity_type": entity.EntityType,
		"entity_name": entity.CompanyName,
		"features":    allFeatures,
		"defaults":    defaults,
	})
}

// ConfirmFeatures triggers provisioning for selected features.
func (ctrl *Controller) ConfirmFeatures(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	workflowID := c.Param("workflowId")

	var body struct {
		Features []string `json:"features" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "features array required"})
		return
	}

	var workflow models.Workflow
	if err := ctrl.db.First(&workflow, "id = ?", workflowID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "workflow not found"})
		return
	}

	entityID := ""
	if workflow.EntityID != 0 {
		entityID = string(rune(workflow.EntityID))
	}

	plan, err := ctrl.services.ActionQueue.CreateProvisioningPlan(
		c.Request.Context(),
		companyID.(string),
		entityID,
		workflowID,
		"manual",
		body.Features,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"plan":    plan,
		"message": "Provisioning plan created. Pending actions require approval in the Activity Dashboard.",
	})
}

// TriggerAgentEvent allows programmatic triggering of agent actions (webhooks, cron).
func (ctrl *Controller) TriggerAgentEvent(c *gin.Context) {
	companyID, _ := c.Get("company_id")
	if companyID == nil || companyID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "company context required"})
		return
	}

	var body struct {
		AgentID    string                 `json:"agent_id" binding:"required"`
		ActionType string                 `json:"action_type" binding:"required"`
		Input      map[string]interface{} `json:"input"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	plan, err := ctrl.services.ActionQueue.CreateProvisioningPlan(
		c.Request.Context(),
		companyID.(string),
		"", "", "agent",
		[]string{body.ActionType},
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"plan":    plan,
		"message": "Agent event triggered",
	})
}
