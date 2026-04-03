package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// shortID safely truncates an ID for logging (avoids slice bounds panic).
func shortID(id string) string {
	if len(id) <= 8 {
		return id
	}
	return id[:8]
}

// ScheduledTask defines a recurring agent task.
type ScheduledTask struct {
	AgentID    string
	ReportType string
	Interval   time.Duration
	Prompt     string
	TitleFn    func(time.Time) string
}

// scheduledTasks defines all proactive agent tasks.
var scheduledTasks = []ScheduledTask{
	{
		AgentID:    "cfo",
		ReportType: "treasury_summary",
		Interval:   24 * time.Hour,
		Prompt:     "Generate a daily treasury summary. Include current balances across all wallets, highlight significant transactions from the last 24 hours, calculate net cash flow, and flag any concerns. Format as a concise executive brief for the company founder.",
		TitleFn:    func(t time.Time) string { return "Daily Treasury Summary — " + t.Format("Jan 2") },
	},
	{
		AgentID:    "compliance",
		ReportType: "compliance_review",
		Interval:   7 * 24 * time.Hour,
		Prompt:     "Run a weekly compliance review. Check all counterparties for screening status changes, identify overdue re-screenings, and summarize the current compliance posture. Flag any actions the founder needs to take.",
		TitleFn:    func(t time.Time) string { return "Weekly Compliance Review — " + t.Format("Jan 2") },
	},
	{
		AgentID:    "legal",
		ReportType: "contract_review",
		Interval:   7 * 24 * time.Hour,
		Prompt:     "Run a weekly contract status review. List all contracts by status (pending signature, active, expiring within 30 days). Highlight any that need attention or renewal. Provide a brief summary for the founder.",
		TitleFn:    func(t time.Time) string { return "Weekly Contract Review — " + t.Format("Jan 2") },
	},
	{
		AgentID:    "intelligence",
		ReportType: "anomaly_detection",
		Interval:   24 * time.Hour,
		Prompt:     "Run daily anomaly detection on the company's recent transactions. Look for unusual patterns, unexpected large outflows, duplicate payments, or activity that deviates from established patterns. Report findings concisely.",
		TitleFn:    func(t time.Time) string { return "Daily Anomaly Scan — " + t.Format("Jan 2") },
	},
	{
		AgentID:    "formation",
		ReportType: "entity_status",
		Interval:   7 * 24 * time.Hour,
		Prompt:     "Check the status of all company entities. Report on filing deadlines approaching, annual report due dates, or state compliance requirements. Summarize entity health for the founder.",
		TitleFn:    func(t time.Time) string { return "Entity Status Check — " + t.Format("Jan 2") },
	},
	{
		AgentID:    "payroll",
		ReportType: "payroll_summary",
		Interval:   7 * 24 * time.Hour,
		Prompt:     "Provide a weekly payroll readiness summary. Summarize any contractor payment requests or payroll-related conversations from the past week. Note that full payroll automation is coming soon.",
		TitleFn:    func(t time.Time) string { return "Payroll Readiness — " + t.Format("Jan 2") },
	},
}

// AgentSchedulerService runs proactive agent tasks on a schedule.
type AgentSchedulerService struct {
	db     *gorm.DB
	router *agentruntime.Router
	log    *logging.Logger
	stopCh chan struct{}
}

// NewAgentSchedulerService creates a new scheduler.
func NewAgentSchedulerService(
	db *gorm.DB,
	router *agentruntime.Router,
	log *logging.Logger,
) *AgentSchedulerService {
	return &AgentSchedulerService{
		db:     db,
		router: router,
		log:    log,
		stopCh: make(chan struct{}),
	}
}

// StartScheduler begins the background scheduling loop.
func (s *AgentSchedulerService) StartScheduler(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Hour)
	go func() {
		// Run on startup after a short delay to let other services initialize
		time.Sleep(30 * time.Second)
		s.runAllChecks(ctx)
		for {
			select {
			case <-ticker.C:
				s.runAllChecks(ctx)
			case <-s.stopCh:
				ticker.Stop()
				return
			case <-ctx.Done():
				ticker.Stop()
				return
			}
		}
	}()
	s.log.Infoln("🤖 Agent Scheduler started (1h tick interval)")
}

// Stop gracefully shuts down the scheduler.
func (s *AgentSchedulerService) Stop() {
	close(s.stopCh)
}

// runAllChecks iterates active companies and runs due tasks.
func (s *AgentSchedulerService) runAllChecks(ctx context.Context) {
	companies := s.getActiveCompanies(ctx)
	if len(companies) == 0 {
		return
	}

	s.log.Infof("🤖 Agent Scheduler: checking %d active companies", len(companies))

	for _, companyID := range companies {
		for _, task := range scheduledTasks {
			if s.isDue(ctx, companyID, task) {
				go s.runTask(ctx, companyID, task)
			}
		}
	}
}

// getActiveCompanies returns company IDs that have at least one wallet provisioned.
func (s *AgentSchedulerService) getActiveCompanies(ctx context.Context) []string {
	var companyIDs []string
	s.db.WithContext(ctx).
		Table("company_wallets").
		Distinct("company_id").
		Pluck("company_id", &companyIDs)
	return companyIDs
}

// isDue checks whether a scheduled task should run for a company.
func (s *AgentSchedulerService) isDue(ctx context.Context, companyID string, task ScheduledTask) bool {
	var lastReport models.AgentReport
	err := s.db.WithContext(ctx).
		Where("company_id = ? AND report_type = ?", companyID, task.ReportType).
		Order("created_at DESC").
		First(&lastReport).Error

	if err != nil {
		// No previous report — it's due
		return true
	}

	return time.Since(lastReport.CreatedAt) >= task.Interval
}

// runTask executes a single scheduled task and stores the report.
func (s *AgentSchedulerService) runTask(ctx context.Context, companyID string, task ScheduledTask) {
	s.log.Infof("🤖 Running scheduled %s for company %s", task.ReportType, shortID(companyID))
	startTime := time.Now()

	result, err := s.router.RunScheduledTask(ctx, companyID, task.AgentID, task.Prompt)

	report := models.AgentReport{
		CompanyID:  companyID,
		AgentID:    task.AgentID,
		ReportType: task.ReportType,
		Title:      task.TitleFn(time.Now()),
		CreatedAt:  time.Now(),
	}

	if err != nil {
		s.log.Errorf("🤖 Scheduled %s failed for %s: %v", task.ReportType, shortID(companyID), err)
		report.Status = "failed"
		report.Content = fmt.Sprintf("Scheduled task failed: %v", err)
		report.Summary = "Task failed — see content for details"
		report.DurationMs = time.Since(startTime).Milliseconds()
	} else {
		report.Status = "completed"
		report.Content = result.Response
		report.Summary = extractSummary(result.Response)
		report.TokensUsed = result.TokensUsed
		report.DurationMs = result.DurationMs
	}

	if err := s.db.Create(&report).Error; err != nil {
		s.log.Errorf("🤖 Failed to save report for %s/%s: %v", shortID(companyID), task.ReportType, err)
	}
}

// extractSummary pulls the first meaningful line from a response as a summary.
func extractSummary(content string) string {
	lines := strings.Split(content, "\n")
	for _, line := range lines {
		trimmed := strings.TrimSpace(line)
		// Skip markdown headers and empty lines
		if trimmed == "" || strings.HasPrefix(trimmed, "#") || strings.HasPrefix(trimmed, "---") {
			continue
		}
		// Strip leading markdown formatting
		trimmed = strings.TrimLeft(trimmed, "*_")
		trimmed = strings.TrimRight(trimmed, "*_")
		trimmed = strings.TrimSpace(trimmed)
		if len(trimmed) > 0 {
			if len(trimmed) > 200 {
				return trimmed[:200] + "..."
			}
			return trimmed
		}
	}
	if len(content) > 200 {
		return content[:200] + "..."
	}
	return content
}
