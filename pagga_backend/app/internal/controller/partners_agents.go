package controller

import (
	"context"
	"net/http"
	"strconv"

	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// PartnersAgentsController handles partners and agents marketplace endpoints
type PartnersAgentsController struct {
	partnerService    *services.PartnerService
	agentsService     *services.AgentsMarketplaceService
	taskExecutor      *services.AgentTaskExecutor
	privyWallet       *services.PrivyWalletService
	log               *logging.Logger
}

// NewPartnersAgentsController creates a new controller
func NewPartnersAgentsController(
	partnerSvc *services.PartnerService,
	agentsSvc *services.AgentsMarketplaceService,
	taskExec *services.AgentTaskExecutor,
	log *logging.Logger,
	privyWallet ...*services.PrivyWalletService,
) *PartnersAgentsController {
	ctrl := &PartnersAgentsController{
		partnerService: partnerSvc,
		agentsService:  agentsSvc,
		taskExecutor:   taskExec,
		log:            log,
	}
	if len(privyWallet) > 0 {
		ctrl.privyWallet = privyWallet[0]
	}
	return ctrl
}

// ========== Partner Management ==========

// CreatePartner creates a new partner from questionnaire
// @Summary Create partner from questionnaire
// @Tags Partners
// @Accept json
// @Produce json
// @Param partner body services.CreatePartnerRequest true "Partner data"
// @Success 200 {object} models.Partner
// @Router /api/v1/partners [post]
func (pac *PartnersAgentsController) CreatePartner(c *gin.Context) {
	userID := c.GetString("user_id")

	var req services.CreatePartnerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	partner, err := pac.partnerService.CreatePartner(userID, req)
	if err != nil {
		pac.log.Errorf("Failed to create partner: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create partner"})
		return
	}

	c.JSON(http.StatusOK, partner)
}

// ImportPartner creates a partner from uploaded file
// @Summary Import partner from file (JSON/CSV)
// @Tags Partners
// @Accept multipart/form-data
// @Produce json
// @Param file formData file true "Partner data file (.json or .csv)"
// @Success 200 {object} models.Partner
// @Router /api/v1/partners/import [post]
func (pac *PartnersAgentsController) ImportPartner(c *gin.Context) {
	userID := c.GetString("user_id")

	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File is required"})
		return
	}

	partner, warnings, err := pac.partnerService.ImportPartnerFromFile(userID, file)
	if err != nil {
		pac.log.Errorf("Failed to import partner: %v", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"partner":  partner,
		"warnings": warnings,
	})
}

// GetPartner retrieves partner details
// @Summary Get partner details
// @Tags Partners
// @Produce json
// @Param id path int true "Partner ID"
// @Success 200 {object} models.Partner
// @Router /api/v1/partners/{id} [get]
func (pac *PartnersAgentsController) GetPartner(c *gin.Context) {
	userID := c.GetString("user_id")
	partnerID := c.Param("id")

	if partnerID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Missing partner ID"})
		return
	}

	partner, err := pac.partnerService.GetPartnerByExternalID(partnerID, userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Partner not found"})
		return
	}

	c.JSON(http.StatusOK, partner)
}

// GetPartnerByExternalID retrieves partner by external ID
// @Summary Get partner by external ID
// @Tags Partners
// @Produce json
// @Param externalId path string true "Partner External ID"
// @Success 200 {object} models.Partner
// @Router /api/v1/partners/external/{externalId} [get]
func (pac *PartnersAgentsController) GetPartnerByExternalID(c *gin.Context) {
	userID := c.GetString("user_id")
	externalID := c.Param("externalId")

	partner, err := pac.partnerService.GetPartnerByExternalID(externalID, userID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Partner not found"})
		return
	}

	c.JSON(http.StatusOK, partner)
}

// ListPartners returns list of partners with filters
// @Summary List partners
// @Tags Partners
// @Produce json
// @Param industry query string false "Industry filter"
// @Param businessType query string false "Business type filter"
// @Param isWeb3Native query bool false "Web3 native filter"
// @Param status query string false "Status filter"
// @Param limit query int false "Limit" default(50)
// @Param offset query int false "Offset" default(0)
// @Success 200 {object} object
// @Router /api/v1/partners [get]
func (pac *PartnersAgentsController) ListPartners(c *gin.Context) {
	userID := c.GetString("user_id")

	filters := make(map[string]interface{})
	if industry := c.Query("industry"); industry != "" {
		filters["industry"] = industry
	}
	if businessType := c.Query("businessType"); businessType != "" {
		filters["businessType"] = businessType
	}
	if isWeb3Native := c.Query("isWeb3Native"); isWeb3Native != "" {
		filters["isWeb3Native"] = isWeb3Native == "true"
	}
	if status := c.Query("status"); status != "" {
		filters["status"] = status
	}

	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	partners, total, err := pac.partnerService.ListPartners(userID, filters, limit, offset)
	if err != nil {
		pac.log.Errorf("Failed to list partners: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list partners"})
		return
	}

	// Async: sync any missing Solana wallet addresses from Privy (non-blocking).
	// Uses context.Background() so the sync continues after the HTTP response is sent.
	if pac.privyWallet != nil {
		svc := pac.privyWallet
		log := pac.log
		go func() {
			if synced, err := svc.SyncPartnerWallets(context.Background()); err != nil {
				log.Errorf("Background wallet sync error: %v", err)
			} else if synced > 0 {
				log.Infof("Background wallet sync: updated %d partners", synced)
			}
		}()
	}

	c.JSON(http.StatusOK, gin.H{
		"partners": partners,
		"pagination": gin.H{
			"total":   total,
			"limit":   limit,
			"offset":  offset,
			"hasMore": int64(offset+limit) < total,
		},
	})
}

// UpdatePartner updates partner information
// @Summary Update partner
// @Tags Partners
// @Accept json
// @Produce json
// @Param id path int true "Partner ID"
// @Param updates body map[string]interface{} true "Updates"
// @Success 200 {object} models.Partner
// @Router /api/v1/partners/{id} [patch]
func (pac *PartnersAgentsController) UpdatePartner(c *gin.Context) {
	userID := c.GetString("user_id")
	partnerID := c.Param("id")

	if partnerID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Missing partner ID"})
		return
	}

	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	partner, err := pac.partnerService.UpdatePartnerByExternalID(partnerID, userID, updates)
	if err != nil {
		pac.log.Errorf("Failed to update partner: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update partner"})
		return
	}

	c.JSON(http.StatusOK, partner)
}

// DeletePartner deletes a partner
// @Summary Delete partner
// @Tags Partners
// @Param id path int true "Partner ID"
// @Success 200 {object} object
// @Router /api/v1/partners/{id} [delete]
func (pac *PartnersAgentsController) DeletePartner(c *gin.Context) {
	userID := c.GetString("user_id")
	partnerID := c.Param("id")

	if partnerID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Missing partner ID"})
		return
	}

	if err := pac.partnerService.DeletePartnerByExternalID(partnerID, userID); err != nil {
		pac.log.Errorf("Failed to delete partner: %v", err)
		if err.Error() == "partner not found" {
			c.JSON(http.StatusNotFound, gin.H{"error": "Partner not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete partner"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Partner deleted successfully"})
}

// ========== Agents Marketplace ==========

// ListAgents returns available agents in marketplace
// @Summary List available AI agents
// @Tags Agents
// @Produce json
// @Param category query string false "Category filter (Legal, Financial, Operations)"
// @Param status query string false "Status filter (active, beta, coming-soon)"
// @Param pricingModel query string false "Pricing model filter (free, usage, subscription)"
// @Success 200 {object} object
// @Router /api/v1/agents [get]
func (pac *PartnersAgentsController) ListAgents(c *gin.Context) {
	filters := make(map[string]interface{})
	if category := c.Query("category"); category != "" {
		filters["category"] = category
	}
	if status := c.Query("status"); status != "" {
		filters["status"] = status
	}
	if pricingModel := c.Query("pricingModel"); pricingModel != "" {
		filters["pricingModel"] = pricingModel
	}

	agents, err := pac.agentsService.ListAgents(filters)
	if err != nil {
		pac.log.Errorf("Failed to list agents: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list agents"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"agents": agents,
		"total":  len(agents),
	})
}

// GetAgent retrieves agent details
// @Summary Get agent details
// @Tags Agents
// @Produce json
// @Param id path int true "Agent ID"
// @Success 200 {object} models.AIAgent
// @Router /api/v1/agents/{id} [get]
func (pac *PartnersAgentsController) GetAgent(c *gin.Context) {
	agentID, _ := strconv.ParseUint(c.Param("id"), 10, 32)

	agent, err := pac.agentsService.GetAgent(uint(agentID))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Agent not found"})
		return
	}

	c.JSON(http.StatusOK, agent)
}

// ========== Agent Connections ==========

// ConnectAgent connects an agent to a partner
// @Summary Connect agent to partner
// @Tags Agent Connections
// @Accept json
// @Produce json
// @Param partnerId path int true "Partner ID"
// @Param connection body services.ConnectAgentRequest true "Connection data"
// @Success 200 {object} models.PartnerAgent
// @Router /api/v1/partners/{partnerId}/agents [post]
func (pac *PartnersAgentsController) ConnectAgent(c *gin.Context) {
	partnerID, _ := strconv.ParseUint(c.Param("id"), 10, 32)

	var req services.ConnectAgentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	partnerAgent, err := pac.agentsService.ConnectAgent(uint(partnerID), req)
	if err != nil {
		pac.log.Errorf("Failed to connect agent: %v", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, partnerAgent)
}

// DisconnectAgent disconnects an agent from a partner
// @Summary Disconnect agent from partner
// @Tags Agent Connections
// @Param partnerId path int true "Partner ID"
// @Param agentId path int true "Agent ID"
// @Success 200 {object} object
// @Router /api/v1/partners/{partnerId}/agents/{agentId} [delete]
func (pac *PartnersAgentsController) DisconnectAgent(c *gin.Context) {
	partnerID, _ := strconv.ParseUint(c.Param("id"), 10, 32)
	agentID, _ := strconv.ParseUint(c.Param("agentId"), 10, 32)

	if err := pac.agentsService.DisconnectAgent(uint(partnerID), uint(agentID)); err != nil {
		pac.log.Errorf("Failed to disconnect agent: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Agent disconnected successfully",
	})
}

// UpdateAgentConfig updates agent configuration
// @Summary Update agent configuration
// @Tags Agent Connections
// @Accept json
// @Produce json
// @Param partnerId path int true "Partner ID"
// @Param agentId path int true "Agent ID"
// @Param updates body map[string]interface{} true "Configuration updates"
// @Success 200 {object} models.PartnerAgent
// @Router /api/v1/partners/{partnerId}/agents/{agentId} [patch]
func (pac *PartnersAgentsController) UpdateAgentConfig(c *gin.Context) {
	partnerID, _ := strconv.ParseUint(c.Param("id"), 10, 32)
	agentID, _ := strconv.ParseUint(c.Param("agentId"), 10, 32)

	var updates map[string]interface{}
	if err := c.ShouldBindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	partnerAgent, err := pac.agentsService.UpdateAgentConfig(uint(partnerID), uint(agentID), updates)
	if err != nil {
		pac.log.Errorf("Failed to update agent config: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, partnerAgent)
}

// ListPartnerAgents returns all connected agents for a partner
// @Summary List partner's connected agents
// @Tags Agent Connections
// @Produce json
// @Param partnerId path int true "Partner ID"
// @Success 200 {object} object
// @Router /api/v1/partners/{partnerId}/agents [get]
func (pac *PartnersAgentsController) ListPartnerAgents(c *gin.Context) {
	partnerID, _ := strconv.ParseUint(c.Param("id"), 10, 32)

	agents, err := pac.agentsService.ListPartnerAgents(uint(partnerID))
	if err != nil {
		pac.log.Errorf("Failed to list partner agents: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list agents"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"agents": agents,
		"total":  len(agents),
	})
}

// ========== Agent Tasks ==========

// GetAgentTasks returns task history for a partner-agent connection
// @Summary Get agent task history
// @Tags Agent Tasks
// @Produce json
// @Param partnerId path int true "Partner ID"
// @Param agentId path int true "Agent ID"
// @Param status query string false "Status filter"
// @Param startDate query string false "Start date filter"
// @Param endDate query string false "End date filter"
// @Param limit query int false "Limit" default(50)
// @Param offset query int false "Offset" default(0)
// @Success 200 {object} object
// @Router /api/v1/partners/{partnerId}/agents/{agentId}/tasks [get]
func (pac *PartnersAgentsController) GetAgentTasks(c *gin.Context) {
	partnerID, _ := strconv.ParseUint(c.Param("id"), 10, 32)
	agentID, _ := strconv.ParseUint(c.Param("agentId"), 10, 32)

	filters := make(map[string]interface{})
	if status := c.Query("status"); status != "" {
		filters["status"] = status
	}
	if startDate := c.Query("startDate"); startDate != "" {
		filters["startDate"] = startDate
	}
	if endDate := c.Query("endDate"); endDate != "" {
		filters["endDate"] = endDate
	}

	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	tasks, total, err := pac.taskExecutor.GetTaskHistory(uint(partnerID), uint(agentID), filters, limit, offset)
	if err != nil {
		pac.log.Errorf("Failed to get task history: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get tasks"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"tasks": tasks,
		"pagination": gin.H{
			"total":  total,
			"limit":  limit,
			"offset": offset,
		},
	})
}

// TriggerAgent manually triggers an agent task
// @Summary Trigger agent manually
// @Tags Agent Tasks
// @Accept json
// @Produce json
// @Param partnerId path int true "Partner ID"
// @Param agentId path int true "Agent ID"
// @Param trigger body services.TriggerTaskRequest true "Task data"
// @Success 200 {object} models.AgentTask
// @Router /api/v1/partners/{partnerId}/agents/{agentId}/trigger [post]
func (pac *PartnersAgentsController) TriggerAgent(c *gin.Context) {
	partnerID, _ := strconv.ParseUint(c.Param("id"), 10, 32)
	agentID, _ := strconv.ParseUint(c.Param("agentId"), 10, 32)

	var req services.TriggerTaskRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	task, err := pac.taskExecutor.TriggerAgentTask(uint(partnerID), uint(agentID), req)
	if err != nil {
		pac.log.Errorf("Failed to trigger agent: %v", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, task)
}
