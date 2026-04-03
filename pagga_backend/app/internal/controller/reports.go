package controller

import (
	"fmt"
	"net/http"
	"strconv"

	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// ReportController handles report-related HTTP endpoints.
type ReportController struct {
	service *services.ReportService
	log     *logging.Logger
}

// NewReportController creates a new report controller.
func NewReportController(svc *services.ReportService, log *logging.Logger) *ReportController {
	return &ReportController{service: svc, log: log}
}

// RegisterReportRoutes registers all report-related routes.
func RegisterReportRoutes(router *gin.RouterGroup, svc *services.ReportService, log *logging.Logger) {
	ctrl := NewReportController(svc, log)

	reports := router.Group("/reports")
	{
		reports.GET("", ctrl.ListReports)
		reports.POST("/generate", ctrl.GenerateReport)
		reports.GET("/templates", ctrl.ListTemplates)
		reports.GET("/history", ctrl.GetReportHistory)

		// Schedules
		reports.GET("/schedules", ctrl.ListSchedules)
		reports.POST("/schedules", ctrl.CreateSchedule)
		reports.PUT("/schedules/:id", ctrl.UpdateSchedule)
		reports.DELETE("/schedules/:id", ctrl.DeleteSchedule)

		// Single report (after static paths to avoid conflicts)
		reports.GET("/:id", ctrl.GetReport)
		reports.PUT("/:id/status", ctrl.UpdateReportStatus)
		reports.DELETE("/:id", ctrl.DeleteReport)
	}
}

// ListReports returns paginated reports for the authenticated company.
func (rc *ReportController) ListReports(c *gin.Context) {
	companyID := rc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	filters := map[string]interface{}{}
	if t := c.Query("type"); t != "" {
		filters["type"] = t
	}
	if s := c.Query("status"); s != "" {
		filters["status"] = s
	}
	if search := c.Query("search"); search != "" {
		filters["search"] = search
	}

	limit, offset := rc.parsePagination(c)

	reports, total, err := rc.service.ListReports(c.Request.Context(), companyID, filters, limit, offset)
	if err != nil {
		rc.log.Errorf("Failed to list reports: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_list_reports"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"reports": reports,
		"total":   total,
		"limit":   limit,
		"offset":  offset,
	})
}

// GetReport returns a single report with full data.
func (rc *ReportController) GetReport(c *gin.Context) {
	id := c.Param("id")
	report, err := rc.service.GetReport(c.Request.Context(), id)
	if err != nil {
		rc.log.Errorf("Failed to get report: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_get_report"})
		return
	}
	if report == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "report_not_found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"report": report})
}

// GenerateReport triggers agent-based report generation.
func (rc *ReportController) GenerateReport(c *gin.Context) {
	rc.log.Infoln("📊 [GenerateReport] Request received")

	userID := rc.extractUserID(c)
	companyID := rc.extractCompanyID(c)
	if companyID == "" {
		rc.log.Errorln("📊 [GenerateReport] Failed to extract company ID")
		return
	}

	rc.log.Infof("📊 [GenerateReport] UserID: %s, CompanyID: %s", userID, companyID)

	var req struct {
		TemplateSlug string `json:"template_slug" binding:"required"`
		PeriodLabel  string `json:"period_label"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		rc.log.Errorf("📊 [GenerateReport] Invalid request body: %v", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	rc.log.Infof("📊 [GenerateReport] Template: %s, Period: %s", req.TemplateSlug, req.PeriodLabel)
	rc.log.Infoln("📊 [GenerateReport] Calling service.GenerateReport...")

	report, err := rc.service.GenerateReport(c.Request.Context(), companyID, userID, req.TemplateSlug, req.PeriodLabel)
	if err != nil {
		rc.log.Errorf("📊 [GenerateReport] Service failed: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "generation_failed", "details": err.Error()})
		return
	}

	rc.log.Infof("📊 [GenerateReport] Success! Report ID: %s", report.ID)
	c.JSON(http.StatusOK, gin.H{"report": report})
}

// UpdateReportStatus changes the status of a report.
func (rc *ReportController) UpdateReportStatus(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Status string `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}

	if req.Status != "draft" && req.Status != "published" && req.Status != "archived" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_status"})
		return
	}

	if err := rc.service.UpdateReportStatus(c.Request.Context(), id, req.Status); err != nil {
		rc.log.Errorf("Failed to update report status: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "update_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "updated"})
}

// DeleteReport removes a report.
func (rc *ReportController) DeleteReport(c *gin.Context) {
	id := c.Param("id")
	if err := rc.service.DeleteReport(c.Request.Context(), id); err != nil {
		rc.log.Errorf("Failed to delete report: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "delete_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "deleted"})
}

// GetReportHistory returns version history for a report type.
func (rc *ReportController) GetReportHistory(c *gin.Context) {
	companyID := rc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	reportType := c.Query("type")
	periodLabel := c.Query("period_label")

	if reportType == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "type_required"})
		return
	}

	reports, err := rc.service.GetReportHistory(c.Request.Context(), companyID, reportType, periodLabel)
	if err != nil {
		rc.log.Errorf("Failed to get report history: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "history_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"reports": reports})
}

// ListTemplates returns all active report templates.
func (rc *ReportController) ListTemplates(c *gin.Context) {
	templates, err := rc.service.ListTemplates(c.Request.Context())
	if err != nil {
		rc.log.Errorf("Failed to list templates: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "templates_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"templates": templates})
}

// ── Schedules ────────────────────────────────────────────────────────

// CreateSchedule creates a new report schedule.
func (rc *ReportController) CreateSchedule(c *gin.Context) {
	companyID := rc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	var req struct {
		TemplateID string `json:"template_id" binding:"required"`
		Frequency  string `json:"frequency" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	if req.Frequency != "daily" && req.Frequency != "weekly" && req.Frequency != "monthly" && req.Frequency != "quarterly" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_frequency"})
		return
	}

	schedule, err := rc.service.CreateSchedule(c.Request.Context(), companyID, req.TemplateID, req.Frequency)
	if err != nil {
		rc.log.Errorf("Failed to create schedule: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "create_schedule_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"schedule": schedule})
}

// ListSchedules returns all schedules for the company.
func (rc *ReportController) ListSchedules(c *gin.Context) {
	companyID := rc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	schedules, err := rc.service.ListSchedules(c.Request.Context(), companyID)
	if err != nil {
		rc.log.Errorf("Failed to list schedules: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "schedules_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"schedules": schedules})
}

// UpdateSchedule modifies a schedule.
func (rc *ReportController) UpdateSchedule(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Enabled   *bool   `json:"enabled"`
		Frequency *string `json:"frequency"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request"})
		return
	}

	if err := rc.service.UpdateSchedule(c.Request.Context(), id, req.Enabled, req.Frequency); err != nil {
		rc.log.Errorf("Failed to update schedule: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "update_schedule_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "updated"})
}

// DeleteSchedule removes a schedule.
func (rc *ReportController) DeleteSchedule(c *gin.Context) {
	id := c.Param("id")
	if err := rc.service.DeleteSchedule(c.Request.Context(), id); err != nil {
		rc.log.Errorf("Failed to delete schedule: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "delete_schedule_failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "deleted"})
}

// ── Helpers ──────────────────────────────────────────────────────────

func (rc *ReportController) extractUserID(c *gin.Context) string {
	userID, _ := c.Get("user_id")
	userIDStr, _ := userID.(string)
	return userIDStr
}

func (rc *ReportController) extractCompanyID(c *gin.Context) string {
	companyID, exists := c.Get("company_id")
	if !exists {
		// Fall back to user_id
		userID, _ := c.Get("user_id")
		if userIDStr, ok := userID.(string); ok {
			return userIDStr
		}
		c.JSON(http.StatusUnauthorized, gin.H{"error": "not_authenticated"})
		return ""
	}
	if companyIDStr, ok := companyID.(string); ok {
		return companyIDStr
	}
	// Handle uint company IDs
	if companyIDUint, ok := companyID.(uint); ok {
		return fmt.Sprintf("%d", companyIDUint)
	}
	userID, _ := c.Get("user_id")
	if userIDStr, ok := userID.(string); ok {
		return userIDStr
	}
	c.JSON(http.StatusUnauthorized, gin.H{"error": "not_authenticated"})
	return ""
}

func (rc *ReportController) parsePagination(c *gin.Context) (int, int) {
	limit := 50
	offset := 0
	if l, err := strconv.Atoi(c.Query("limit")); err == nil && l > 0 {
		limit = l
		if limit > 200 {
			limit = 200
		}
	}
	if o, err := strconv.Atoi(c.Query("offset")); err == nil && o >= 0 {
		offset = o
	}
	return limit, offset
}
