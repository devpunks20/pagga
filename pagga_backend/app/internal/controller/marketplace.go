package controller

import (
	"net/http"
	"strconv"

	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// RegisterMarketplaceRoutes registers all marketplace API endpoints.
func RegisterMarketplaceRoutes(api *gin.RouterGroup, svc *services.MarketplaceService, log *logging.Logger) {
	ctrl := &marketplaceController{svc: svc, log: log}

	api.GET("/marketplace/services", ctrl.GetServiceCatalog)
	api.POST("/marketplace/service-request", ctrl.CreateServiceRequest)
	api.GET("/marketplace/activity", ctrl.GetActivityFeed)
	api.GET("/marketplace/credits", ctrl.GetCredits)
	api.GET("/marketplace/exchanges", ctrl.GetExchanges)
	api.GET("/marketplace/agents/:id/knowledge", ctrl.GetAgentKnowledge)
	api.POST("/marketplace/agents/:id/knowledge/share", ctrl.ShareDocument)
	api.GET("/marketplace/agents/:id/services", ctrl.GetAgentServices)
}

type marketplaceController struct {
	svc *services.MarketplaceService
	log *logging.Logger
}

func (c *marketplaceController) resolveCompanyID(ctx *gin.Context) string {
	if cid := ctx.Query("company_id"); cid != "" {
		return cid
	}
	if uid, ok := ctx.Get("user_id"); ok {
		if s, ok := uid.(string); ok {
			return s
		}
	}
	return ""
}

// GetServiceCatalog handles GET /marketplace/services
func (c *marketplaceController) GetServiceCatalog(ctx *gin.Context) {
	companyID := c.resolveCompanyID(ctx)
	catalog := c.svc.GetServiceCatalog(companyID)
	ctx.JSON(http.StatusOK, gin.H{
		"agents": catalog,
		"total":  len(catalog),
	})
}

// CreateServiceRequest handles POST /marketplace/service-request
func (c *marketplaceController) CreateServiceRequest(ctx *gin.Context) {
	var req struct {
		AgentID     string `json:"agent_id" binding:"required"`
		ServiceName string `json:"service_name" binding:"required"`
		Message     string `json:"message" binding:"required"`
		CompanyID   string `json:"company_id,omitempty"`
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	companyID := req.CompanyID
	if companyID == "" {
		companyID = c.resolveCompanyID(ctx)
	}

	result, err := c.svc.CreateServiceRequest(ctx, companyID, req.AgentID, req.ServiceName, req.Message)
	if err != nil {
		c.log.Errorf("marketplace: service request failed: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Service request failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"request":  result,
		"response": result.Response,
	})
}

// GetActivityFeed handles GET /marketplace/activity
func (c *marketplaceController) GetActivityFeed(ctx *gin.Context) {
	companyID := c.resolveCompanyID(ctx)
	limit, _ := strconv.Atoi(ctx.DefaultQuery("limit", "20"))

	items, total, err := c.svc.GetActivityFeed(companyID, limit)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load activity feed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"items": items,
		"total": total,
	})
}

// GetCredits handles GET /marketplace/credits
func (c *marketplaceController) GetCredits(ctx *gin.Context) {
	companyID := c.resolveCompanyID(ctx)

	credits, err := c.svc.GetAgentCredits(companyID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load credits"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"agents": credits,
		"total":  len(credits),
	})
}

// GetExchanges handles GET /marketplace/exchanges
func (c *marketplaceController) GetExchanges(ctx *gin.Context) {
	companyID := c.resolveCompanyID(ctx)
	limit, _ := strconv.Atoi(ctx.DefaultQuery("limit", "20"))

	exchanges, total, err := c.svc.GetExchanges(companyID, limit)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load exchanges"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"exchanges": exchanges,
		"total":     total,
	})
}

// GetAgentKnowledge handles GET /marketplace/agents/:id/knowledge
func (c *marketplaceController) GetAgentKnowledge(ctx *gin.Context) {
	companyID := c.resolveCompanyID(ctx)
	agentID := ctx.Param("id")

	docs, memories, err := c.svc.GetAgentKnowledge(companyID, agentID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load knowledge"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"documents":      docs,
		"memories":       memories,
		"document_count": len(docs),
		"memory_count":   len(memories),
	})
}

// ShareDocument handles POST /marketplace/agents/:id/knowledge/share
func (c *marketplaceController) ShareDocument(ctx *gin.Context) {
	agentID := ctx.Param("id")
	companyID := c.resolveCompanyID(ctx)

	var req struct {
		DocumentID string `json:"document_id" binding:"required"`
		SharedBy   string `json:"shared_by,omitempty"` // agent ID or "user"
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request: " + err.Error()})
		return
	}

	sharedBy := req.SharedBy
	if sharedBy == "" {
		sharedBy = "user"
	}

	if err := c.svc.ShareDocumentWithAgent(companyID, req.DocumentID, agentID, sharedBy); err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to share document"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"status":   "shared",
		"agent_id": agentID,
	})
}

// GetAgentServices handles GET /marketplace/agents/:id/services
func (c *marketplaceController) GetAgentServices(ctx *gin.Context) {
	companyID := c.resolveCompanyID(ctx)
	agentID := ctx.Param("id")

	services := c.svc.GetAgentServices(companyID, agentID)
	ctx.JSON(http.StatusOK, gin.H{
		"services": services,
		"total":    len(services),
	})
}
