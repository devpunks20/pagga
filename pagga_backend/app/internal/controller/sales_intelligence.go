package controller

import (
	"net/http"
	"strconv"

	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// SalesIntelligenceController handles HTTP endpoints for the Sales
// Intelligence cycle system.
type SalesIntelligenceController struct {
	service *services.SalesIntelligenceService
	log     *logging.Logger
}

// NewSalesIntelligenceController creates a new controller.
func NewSalesIntelligenceController(svc *services.SalesIntelligenceService, log *logging.Logger) *SalesIntelligenceController {
	return &SalesIntelligenceController{service: svc, log: log}
}

// ── Cycles ───────────────────────────────────────────────────────────

// TriggerCycle manually starts a new Sales Intelligence cycle.
func (sc *SalesIntelligenceController) TriggerCycle(c *gin.Context) {
	var req struct {
		Reason string `json:"reason"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.Reason == "" {
		req.Reason = "manual"
	}

	cycle, err := sc.service.StartCycle(c.Request.Context(), req.Reason)
	if err != nil {
		sc.log.Errorf("trigger cycle: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "cycle_creation_failed", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"cycle": cycle})
}

// ListCycles returns a paginated list of cycles.
func (sc *SalesIntelligenceController) ListCycles(c *gin.Context) {
	limit := 20
	offset := 0
	if l, err := strconv.Atoi(c.Query("limit")); err == nil && l > 0 {
		limit = l
	}
	if o, err := strconv.Atoi(c.Query("offset")); err == nil && o >= 0 {
		offset = o
	}

	cycles, total, err := sc.service.ListCycles(c.Request.Context(), limit, offset)
	if err != nil {
		sc.log.Errorf("list cycles: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "list_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"cycles": cycles, "total": total, "limit": limit, "offset": offset})
}

// GetCycle returns a single cycle with its report.
func (sc *SalesIntelligenceController) GetCycle(c *gin.Context) {
	id := c.Param("id")
	cycle, err := sc.service.GetCycleByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "cycle_not_found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"cycle": cycle})
}

// ── Agent Assessments ────────────────────────────────────────────────

// GetAssessments returns all agent assessments for a cycle.
func (sc *SalesIntelligenceController) GetAssessments(c *gin.Context) {
	cycleID := c.Param("id")
	assessments, err := sc.service.GetAssessmentsByCycle(c.Request.Context(), cycleID)
	if err != nil {
		sc.log.Errorf("get assessments: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "fetch_failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"assessments": assessments})
}

// ── Human Questionnaires ─────────────────────────────────────────────

// GetQuestionnaires returns all human questionnaires for a cycle.
func (sc *SalesIntelligenceController) GetQuestionnaires(c *gin.Context) {
	cycleID := c.Param("id")
	questionnaires, err := sc.service.GetQuestionnairesByCycle(c.Request.Context(), cycleID)
	if err != nil {
		sc.log.Errorf("get questionnaires: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "fetch_failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"questionnaires": questionnaires})
}

// SubmitQuestionnaire records a team member's questionnaire responses.
func (sc *SalesIntelligenceController) SubmitQuestionnaire(c *gin.Context) {
	cycleID := c.Param("id")
	userID, _ := c.Get("user_id")
	userIDStr, _ := userID.(string)

	var req struct {
		Responses map[string]interface{} `json:"responses"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	if err := sc.service.SubmitHumanQuestionnaire(c.Request.Context(), cycleID, userIDStr, req.Responses); err != nil {
		sc.log.Errorf("submit questionnaire: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "submit_failed", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "submitted"})
}

// ── Report ───────────────────────────────────────────────────────────

// CompileReport triggers report compilation for a cycle.
func (sc *SalesIntelligenceController) CompileReport(c *gin.Context) {
	cycleID := c.Param("id")

	if err := sc.service.CompileReport(c.Request.Context(), cycleID); err != nil {
		sc.log.Errorf("compile report: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "compilation_failed", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "compiled"})
}

// ── Action Items ─────────────────────────────────────────────────────

// GetActionItems returns scored action items for a cycle.
func (sc *SalesIntelligenceController) GetActionItems(c *gin.Context) {
	cycleID := c.Param("id")
	items, err := sc.service.GetActionItemsByCycle(c.Request.Context(), cycleID)
	if err != nil {
		sc.log.Errorf("get action items: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "fetch_failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"action_items": items})
}

// UpdateActionItem updates an action item's status, owner, or outcome.
func (sc *SalesIntelligenceController) UpdateActionItem(c *gin.Context) {
	id := c.Param("id")

	var req struct {
		Status   string `json:"status"`
		Owner    string `json:"owner"`
		Outcome  string `json:"outcome"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	item, err := sc.service.GetActionItemByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "action_item_not_found"})
		return
	}

	if req.Status != "" {
		item.Status = req.Status
	}
	if req.Owner != "" {
		item.Owner = req.Owner
	}
	if req.Outcome != "" {
		item.Outcome = req.Outcome
	}

	if err := sc.service.UpdateActionItem(c.Request.Context(), item); err != nil {
		sc.log.Errorf("update action item: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "update_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"action_item": item})
}

// ── Improvement Proposals ────────────────────────────────────────────

// GetProposals returns improvement proposals for a cycle.
func (sc *SalesIntelligenceController) GetProposals(c *gin.Context) {
	cycleID := c.Param("id")
	proposals, err := sc.service.GetProposalsByCycle(c.Request.Context(), cycleID)
	if err != nil {
		sc.log.Errorf("get proposals: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "fetch_failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"proposals": proposals})
}

// UpdateProposal updates a proposal's status (approve/reject).
func (sc *SalesIntelligenceController) UpdateProposal(c *gin.Context) {
	id := c.Param("id")

	var req struct {
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	proposal, err := sc.service.GetProposalByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "proposal_not_found"})
		return
	}

	if req.Status != "" {
		proposal.Status = req.Status
	}

	if err := sc.service.UpdateProposal(c.Request.Context(), proposal); err != nil {
		sc.log.Errorf("update proposal: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "update_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"proposal": proposal})
}

// ── Sales Signals ────────────────────────────────────────────────────

// GetSignals returns active sales signals.
func (sc *SalesIntelligenceController) GetSignals(c *gin.Context) {
	signals, err := sc.service.GetActiveSignals(c.Request.Context())
	if err != nil {
		sc.log.Errorf("get signals: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "fetch_failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"signals": signals})
}

// UpdateSignal updates a signal's status (acknowledge/action/dismiss).
func (sc *SalesIntelligenceController) UpdateSignal(c *gin.Context) {
	id := c.Param("id")

	var req struct {
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	signal, err := sc.service.GetSignalByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "signal_not_found"})
		return
	}

	if req.Status != "" {
		signal.Status = req.Status
	}

	if err := sc.service.UpdateSignal(c.Request.Context(), signal); err != nil {
		sc.log.Errorf("update signal: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "update_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"signal": signal})
}
