package services

import (
	"context"
	"fmt"
	"time"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// ReportService handles report generation, persistence, and scheduling.
type ReportService struct {
	db           *gorm.DB
	repo         storage.ReportRepository
	agentRuntime *agentruntime.Router
	log          *logging.Logger
	stopCh       chan struct{}
}

// NewReportService creates a new report service.
func NewReportService(
	db *gorm.DB,
	repo storage.ReportRepository,
	rt *agentruntime.Router,
	log *logging.Logger,
) *ReportService {
	return &ReportService{
		db:           db,
		repo:         repo,
		agentRuntime: rt,
		log:          log,
		stopCh:       make(chan struct{}),
	}
}

// ── Report CRUD ──────────────────────────────────────────────────────

// SaveFromChat implements agentruntime.ReportSaver for the router hook.
func (s *ReportService) SaveFromChat(
	ctx context.Context,
	companyID, chatMessageID, agentID, rawMarkdown string,
	meta map[string]interface{},
) error {
	_, err := s.SaveReportFromChat(ctx, companyID, chatMessageID, agentID, rawMarkdown, meta)
	return err
}

// SaveReportFromChat persists a report detected from a chat response.
func (s *ReportService) SaveReportFromChat(
	ctx context.Context,
	companyID string,
	chatMessageID string,
	agentID string,
	rawMarkdown string,
	meta map[string]interface{},
) (*models.Report, error) {
	title := agentruntime.ExtractReportTitle(rawMarkdown)
	snippet := rawMarkdown
	if len(snippet) > 500 {
		snippet = snippet[:500]
	}
	reportType := agentruntime.DetectReportType(title + " " + snippet)
	periodLabel := agentruntime.ExtractPeriodLabel(title)

	version, err := s.repo.GetNextVersion(ctx, companyID, reportType, periodLabel)
	if err != nil {
		version = 1
	}

	report := &models.Report{
		CompanyID:      companyID,
		Title:          title,
		Type:           reportType,
		Status:         "published",
		RawMarkdown:    rawMarkdown,
		GenerationMeta: models.JSONB(meta),
		PeriodLabel:    periodLabel,
		Version:        version,
		GeneratedBy:    agentID,
		ChatMessageID:  &chatMessageID,
	}

	if err := s.repo.Create(ctx, report); err != nil {
		return nil, fmt.Errorf("save report: %w", err)
	}

	return report, nil
}

// GenerateReport triggers agent-based report generation and persists the result.
func (s *ReportService) GenerateReport(
	ctx context.Context,
	companyID string,
	userID string,
	templateSlug string,
	periodLabel string,
) (*models.Report, error) {
	s.log.Infof("📊 [Service] GenerateReport started - Company: %s, Template: %s, Period: %s", companyID, templateSlug, periodLabel)

	template, err := s.repo.GetTemplateBySlug(ctx, templateSlug)
	if err != nil {
		s.log.Errorf("📊 [Service] Failed to lookup template: %v", err)
		return nil, fmt.Errorf("lookup template: %w", err)
	}
	if template == nil {
		s.log.Errorf("📊 [Service] Template not found: %s", templateSlug)
		return nil, fmt.Errorf("template not found: %s", templateSlug)
	}
	s.log.Infof("📊 [Service] Template found: %s (ID: %s)", template.Name, template.ID)

	prompt := fmt.Sprintf("Generate a %s report", template.Name)
	if periodLabel != "" {
		prompt += fmt.Sprintf(" for %s", periodLabel)
	}
	prompt += ". Include all relevant metrics, tables, and analysis."
	s.log.Infof("📊 [Service] Calling agent runtime with prompt: %s", prompt)

	result, err := s.agentRuntime.HandleMessage(ctx, companyID, userID, prompt, nil)
	if err != nil {
		s.log.Errorf("📊 [Service] Agent generation failed: %v", err)
		return nil, fmt.Errorf("agent generation failed: %w", err)
	}
	s.log.Infof("📊 [Service] Agent completed - Tokens: %d, Time: %dms", result.TokensUsed, result.ExecutionTimeMs)

	version, _ := s.repo.GetNextVersion(ctx, companyID, templateSlug, periodLabel)
	s.log.Infof("📊 [Service] Creating report version %d", version)

	report := &models.Report{
		CompanyID:   companyID,
		Title:       fmt.Sprintf("%s — %s", template.Name, periodLabel),
		Type:        templateSlug,
		Status:      "published",
		RawMarkdown: result.Response,
		GenerationMeta: models.JSONB{
			"tokens_used":       result.TokensUsed,
			"execution_time_ms": result.ExecutionTimeMs,
			"agents_used":       result.AgentsUsed,
			"primary_agent":     result.PrimaryAgent,
		},
		PeriodLabel: periodLabel,
		Version:     version,
		GeneratedBy: template.AgentID,
		TemplateID:  &template.ID,
	}

	s.log.Infoln("📊 [Service] Saving report to database...")
	if err := s.repo.Create(ctx, report); err != nil {
		s.log.Errorf("📊 [Service] Failed to save report: %v", err)
		return nil, fmt.Errorf("save report: %w", err)
	}

	s.log.Infof("📊 [Service] Report created successfully with ID: %s", report.ID)
	return report, nil
}

// ListReports returns paginated reports for a company.
func (s *ReportService) ListReports(ctx context.Context, companyID string, filters map[string]interface{}, limit, offset int) ([]models.Report, int64, error) {
	return s.repo.GetByCompanyID(ctx, companyID, filters, limit, offset)
}

// GetReport returns a single report with all data.
func (s *ReportService) GetReport(ctx context.Context, id string) (*models.Report, error) {
	return s.repo.GetByID(ctx, id)
}

// GetReportByChatMessage returns a report linked to a chat message.
func (s *ReportService) GetReportByChatMessage(ctx context.Context, chatMessageID string) (*models.Report, error) {
	return s.repo.GetByChatMessageID(ctx, chatMessageID)
}

// UpdateReportStatus changes the status of a report.
func (s *ReportService) UpdateReportStatus(ctx context.Context, id string, status string) error {
	return s.repo.UpdateStatus(ctx, id, status)
}

// DeleteReport removes a report.
func (s *ReportService) DeleteReport(ctx context.Context, id string) error {
	return s.repo.Delete(ctx, id)
}

// GetReportHistory returns version history for a report type + period.
func (s *ReportService) GetReportHistory(ctx context.Context, companyID, reportType, periodLabel string) ([]models.Report, error) {
	return s.repo.GetVersionHistory(ctx, companyID, reportType, periodLabel)
}

// ── Templates ────────────────────────────────────────────────────────

// ListTemplates returns all active report templates.
func (s *ReportService) ListTemplates(ctx context.Context) ([]models.ReportTemplate, error) {
	return s.repo.ListTemplates(ctx, true)
}

// ── Schedules ────────────────────────────────────────────────────────

// CreateSchedule creates a new recurring report schedule.
func (s *ReportService) CreateSchedule(ctx context.Context, companyID, templateID, frequency string) (*models.ReportSchedule, error) {
	schedule := &models.ReportSchedule{
		CompanyID:  companyID,
		TemplateID: templateID,
		Frequency:  frequency,
		NextRunAt:  computeNextRun(frequency, time.Now()),
		Enabled:    true,
	}

	if err := s.repo.CreateSchedule(ctx, schedule); err != nil {
		return nil, fmt.Errorf("create schedule: %w", err)
	}

	return s.repo.GetScheduleByID(ctx, schedule.ID)
}

// UpdateSchedule updates a schedule.
func (s *ReportService) UpdateSchedule(ctx context.Context, id string, enabled *bool, frequency *string) error {
	schedule, err := s.repo.GetScheduleByID(ctx, id)
	if err != nil {
		return err
	}
	if schedule == nil {
		return fmt.Errorf("schedule not found")
	}

	if enabled != nil {
		schedule.Enabled = *enabled
	}
	if frequency != nil {
		schedule.Frequency = *frequency
		schedule.NextRunAt = computeNextRun(*frequency, time.Now())
	}

	return s.repo.UpdateSchedule(ctx, schedule)
}

// DeleteSchedule removes a schedule.
func (s *ReportService) DeleteSchedule(ctx context.Context, id string) error {
	return s.repo.DeleteSchedule(ctx, id)
}

// ListSchedules returns all schedules for a company.
func (s *ReportService) ListSchedules(ctx context.Context, companyID string) ([]models.ReportSchedule, error) {
	return s.repo.ListSchedulesByCompany(ctx, companyID)
}

// ── Scheduler ────────────────────────────────────────────────────────

// StartScheduler begins the background scheduling loop.
func (s *ReportService) StartScheduler(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Hour)
	go func() {
		for {
			select {
			case <-ticker.C:
				s.runDueSchedules(ctx)
			case <-s.stopCh:
				ticker.Stop()
				return
			case <-ctx.Done():
				ticker.Stop()
				return
			}
		}
	}()
	s.log.Infoln("📊 Report scheduler started (1h interval)")
}

// Stop gracefully shuts down the scheduler.
func (s *ReportService) Stop() {
	close(s.stopCh)
}

func (s *ReportService) runDueSchedules(ctx context.Context) {
	schedules, err := s.repo.GetDueSchedules(ctx)
	if err != nil {
		s.log.Errorf("📊 Failed to get due schedules: %v", err)
		return
	}

	for _, schedule := range schedules {
		go s.runScheduledReport(ctx, schedule)
	}
}

func (s *ReportService) runScheduledReport(ctx context.Context, schedule models.ReportSchedule) {
	templateSlug := ""
	if schedule.Template != nil {
		templateSlug = schedule.Template.Slug
	}

	periodLabel := time.Now().Format("January 2006")

	s.log.Infof("📊 Running scheduled report: %s for company %s", templateSlug, schedule.CompanyID[:8])

	report, err := s.GenerateReport(ctx, schedule.CompanyID, "scheduler", templateSlug, periodLabel)
	if err != nil {
		s.log.Errorf("📊 Scheduled report failed: %v", err)
		return
	}

	report.ScheduleID = &schedule.ID
	_ = s.repo.Update(ctx, report)

	now := time.Now()
	schedule.LastRunAt = &now
	schedule.NextRunAt = computeNextRun(schedule.Frequency, now)
	_ = s.repo.UpdateSchedule(ctx, &schedule)
}

func computeNextRun(frequency string, from time.Time) time.Time {
	switch frequency {
	case "daily":
		return from.Add(24 * time.Hour)
	case "weekly":
		return from.AddDate(0, 0, 7)
	case "monthly":
		return from.AddDate(0, 1, 0)
	case "quarterly":
		return from.AddDate(0, 3, 0)
	default:
		return from.AddDate(0, 1, 0)
	}
}
