package services

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"time"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// assessableAgents are the agent IDs that participate in the self-assessment cycle.
// internal_cfo is excluded because it's a platform-internal agent, not customer-facing.
var assessableAgents = []string{"cfo", "compliance", "legal", "payroll", "formation", "intelligence"}

// SalesIntelligenceService manages Sales Intelligence cycles, agent
// self-assessments, human questionnaires, action-item scoring, report
// compilation, and proactive sales-signal monitoring.
type SalesIntelligenceService struct {
	db       *gorm.DB
	repo     storage.SalesIntelligenceRepository
	claude   *agentruntime.ClaudeClient
	registry *agentruntime.AgentRegistry
	log      *logging.Logger
	stopCh   chan struct{}
}

// NewSalesIntelligenceService creates and returns a new service.
func NewSalesIntelligenceService(
	db *gorm.DB,
	repo storage.SalesIntelligenceRepository,
	apiKey string,
	log *logging.Logger,
) *SalesIntelligenceService {
	return &SalesIntelligenceService{
		db:       db,
		repo:     repo,
		claude:   agentruntime.NewClaudeClient(apiKey),
		registry: agentruntime.NewAgentRegistry(),
		log:      log,
		stopCh:   make(chan struct{}),
	}
}

// ─── Background Scheduler ────────────────────────────────────────────

// StartScheduler runs a daily background check for cycle triggers and
// sales-signal monitoring. Call once at startup.
func (s *SalesIntelligenceService) StartScheduler(ctx context.Context) {
	ticker := time.NewTicker(24 * time.Hour)
	go func() {
		// Run immediately on startup, then every 24 hours.
		s.runScheduledChecks(ctx)
		for {
			select {
			case <-ticker.C:
				s.runScheduledChecks(ctx)
			case <-s.stopCh:
				ticker.Stop()
				return
			case <-ctx.Done():
				ticker.Stop()
				return
			}
		}
	}()
	s.log.Infoln("📊 Sales Intelligence scheduler started (24h interval)")
}

// Stop gracefully shuts down the background scheduler.
func (s *SalesIntelligenceService) Stop() {
	close(s.stopCh)
}

func (s *SalesIntelligenceService) runScheduledChecks(ctx context.Context) {
	if shouldTrigger, reason := s.CheckTriggerConditions(ctx); shouldTrigger {
		if _, err := s.StartCycle(ctx, reason); err != nil {
			s.log.Errorf("sales intelligence: auto-trigger failed: %v", err)
		}
	}
	if err := s.MonitorSalesSignals(ctx); err != nil {
		s.log.Errorf("sales intelligence: signal monitoring failed: %v", err)
	}
}

// ─── Cycle Lifecycle ─────────────────────────────────────────────────

// CheckTriggerConditions returns (true, reason) if a new cycle should start.
func (s *SalesIntelligenceService) CheckTriggerConditions(ctx context.Context) (bool, string) {
	latest, err := s.repo.GetLatestCycle(ctx)
	if err != nil {
		// No cycles yet — trigger the first one.
		return true, "scheduled"
	}

	daysSinceLast := time.Since(latest.PeriodEnd).Hours() / 24
	if daysSinceLast >= 14 {
		return true, "scheduled"
	}

	// Check for churn spike: >2 companies with transaction volume drop in last 7 days.
	var churnCount int64
	sevenDaysAgo := time.Now().AddDate(0, 0, -7)
	s.db.WithContext(ctx).Model(&models.SalesSignal{}).
		Where("signal_type = ? AND detected_at > ?", "churn", sevenDaysAgo).
		Count(&churnCount)
	if churnCount > 2 {
		return true, "churn_spike"
	}

	// Check for revenue drop: compare last 7 days vs prior 7 days.
	var recentRevenue, priorRevenue float64
	fourteenDaysAgo := time.Now().AddDate(0, 0, -14)
	s.db.WithContext(ctx).Model(&models.TreasuryTransaction{}).
		Where("type = ? AND created_at > ?", "inflow", sevenDaysAgo).
		Select("COALESCE(SUM(amount_usd), 0)").Scan(&recentRevenue)
	s.db.WithContext(ctx).Model(&models.TreasuryTransaction{}).
		Where("type = ? AND created_at > ? AND created_at <= ?", "inflow", fourteenDaysAgo, sevenDaysAgo).
		Select("COALESCE(SUM(amount_usd), 0)").Scan(&priorRevenue)
	if priorRevenue > 0 {
		dropPct := ((priorRevenue - recentRevenue) / priorRevenue) * 100
		if dropPct > 10 {
			return true, "revenue_drop"
		}
	}

	return false, ""
}

// StartCycle creates a new Sales Intelligence cycle and dispatches agent
// self-assessments asynchronously.
func (s *SalesIntelligenceService) StartCycle(ctx context.Context, reason string) (*models.SalesCycle, error) {
	// Determine cycle number.
	nextNumber := 1
	latest, err := s.repo.GetLatestCycle(ctx)
	if err == nil {
		nextNumber = latest.CycleNumber + 1
	}

	now := time.Now()
	cycle := &models.SalesCycle{
		CycleNumber:   nextNumber,
		Status:        "collecting",
		PeriodStart:   now.AddDate(0, 0, -14),
		PeriodEnd:     now,
		TriggerReason: reason,
		Deadline:      now.AddDate(0, 0, 3),
	}

	if err := s.repo.CreateCycle(ctx, cycle); err != nil {
		return nil, fmt.Errorf("create cycle: %w", err)
	}

	s.log.Infof("📊 Sales Intelligence Cycle #%d initiated (reason=%s)", cycle.CycleNumber, reason)

	// Create pending agent assessments and dispatch them.
	var wg sync.WaitGroup
	for _, agentID := range assessableAgents {
		assessment := &models.AgentAssessment{
			CycleID: cycle.ID,
			AgentID: agentID,
			Status:  "pending",
		}
		if err := s.repo.CreateAssessment(ctx, assessment); err != nil {
			s.log.Errorf("create assessment for %s: %v", agentID, err)
			continue
		}
		wg.Add(1)
		go func(aid string) {
			defer wg.Done()
			if err := s.RunAgentAssessment(ctx, cycle, aid); err != nil {
				s.log.Errorf("agent assessment %s: %v", aid, err)
			}
		}(agentID)
	}

	// Create pending human questionnaires for all active team members.
	var members []models.TeamMember
	s.db.WithContext(ctx).Where("status = ?", "ACTIVE").Find(&members)
	for _, m := range members {
		q := &models.HumanQuestionnaire{
			CycleID:   cycle.ID,
			UserID:    fmt.Sprintf("%d", m.ID),
			UserName:  m.Name,
			UserEmail: m.Email,
			Status:    "pending",
		}
		if err := s.repo.CreateQuestionnaire(ctx, q); err != nil {
			s.log.Errorf("create questionnaire for %s: %v", m.Email, err)
		}
	}

	// Wait for all agent assessments to complete (fire-and-forget is also fine,
	// but we wait so the cycle status can be updated promptly).
	go func() {
		wg.Wait()
		s.log.Infof("📊 All agent assessments for Cycle #%d completed", cycle.CycleNumber)
	}()

	return cycle, nil
}

// ─── Agent Self-Assessment ───────────────────────────────────────────

// RunAgentAssessment sends the questionnaire prompt to a single agent and
// stores the structured response.
func (s *SalesIntelligenceService) RunAgentAssessment(ctx context.Context, cycle *models.SalesCycle, agentID string) error {
	spec, ok := s.registry.Get(agentID)
	if !ok {
		return fmt.Errorf("unknown agent: %s", agentID)
	}

	prompt := s.buildAssessmentPrompt(cycle, agentID)

	start := time.Now()
	response, tokens, err := s.claude.SendMessage(ctx, spec.SystemPrompt, prompt, spec.Model)
	duration := time.Since(start).Milliseconds()

	now := time.Now()
	assessment := &models.AgentAssessment{}
	s.db.WithContext(ctx).
		Where("cycle_id = ? AND agent_id = ?", cycle.ID, agentID).
		First(assessment)

	assessment.Prompt = prompt
	assessment.TokensUsed = tokens
	assessment.DurationMs = duration
	assessment.CompletedAt = &now

	if err != nil {
		assessment.Status = "failed"
		assessment.Response = models.JSONB{"error": err.Error()}
		s.repo.UpdateAssessment(ctx, assessment)
		return fmt.Errorf("agent %s assessment call failed: %w", agentID, err)
	}

	// Try to parse as JSON; if not valid JSON, wrap the raw text.
	var parsed map[string]interface{}
	if jsonErr := json.Unmarshal([]byte(response), &parsed); jsonErr != nil {
		// Try extracting JSON from markdown code blocks.
		if extracted, extractErr := agentruntime.ParseJSONResponse(response); extractErr == nil {
			parsed = extracted
		} else {
			parsed = map[string]interface{}{"raw_response": response}
		}
	}

	assessment.Status = "completed"
	assessment.Response = models.JSONB(parsed)
	if err := s.repo.UpdateAssessment(ctx, assessment); err != nil {
		return fmt.Errorf("save assessment %s: %w", agentID, err)
	}

	// Extract improvement proposals if present.
	s.extractProposals(ctx, cycle.ID, agentID, parsed)

	return nil
}

func (s *SalesIntelligenceService) buildAssessmentPrompt(cycle *models.SalesCycle, agentID string) string {
	return fmt.Sprintf(`SYSTEM: You are running your bi-weekly self-assessment for Sales Intelligence Cycle #%d.
Period: %s to %s.

Review your interaction logs for this period and answer each question honestly.
Be specific — cite exact conversations, customer names (anonymized), and numbers.
Do not generalize. If you don't have data, say "No data available."

Respond with a JSON object containing these keys:

{
  "performance": {
    "task_completion_rate": <number 0-100>,
    "human_escalation_count": <number>,
    "escalation_reasons": ["reason1", "reason2", "reason3"],
    "avg_satisfaction": <number 1.0-5.0 or null>,
    "avg_response_time_seconds": <number>,
    "errors_count": <number>,
    "top_errors": ["error1", "error2", "error3"]
  },
  "sales_impact": {
    "upsell_interactions": [
      {"customer": "...", "product": "...", "revenue_impact": "..."}
    ],
    "unmet_demand": [
      {"request": "...", "customer_count": <number>}
    ],
    "churn_signals": [
      {"customer": "...", "signal": "...", "recommended_action": "..."}
    ]
  },
  "automation_opportunities": [
    {"task": "...", "current_time_minutes": <number>, "proposed_solution": "..."}
  ],
  "self_improvement": {
    "worst_interaction": {
      "description": "...",
      "root_cause": "...",
      "proposed_fix": "..."
    },
    "knowledge_gaps": [
      {"topic": "...", "impact": "high|medium|low"}
    ],
    "proposed_patch": {
      "current": "...",
      "proposed": "...",
      "expected_impact": "..."
    },
    "confidence_matrix": {
      "complex_multi_entity_formation": <1-5>,
      "cross_border_compliance": <1-5>,
      "treasury_optimization_100k": <1-5>,
      "audit_preparation": <1-5>,
      "payroll_tax_edge_cases": <1-5>,
      "customer_objection_handling": <1-5>,
      "upsell_opportunity_recognition": <1-5>
    }
  }
}`, cycle.CycleNumber,
		cycle.PeriodStart.Format("2006-01-02"),
		cycle.PeriodEnd.Format("2006-01-02"))
}

func (s *SalesIntelligenceService) extractProposals(ctx context.Context, cycleID, agentID string, parsed map[string]interface{}) {
	si, ok := parsed["self_improvement"].(map[string]interface{})
	if !ok {
		return
	}
	patch, ok := si["proposed_patch"].(map[string]interface{})
	if !ok {
		return
	}

	current, _ := patch["current"].(string)
	proposed, _ := patch["proposed"].(string)
	impact, _ := patch["expected_impact"].(string)

	if current == "" && proposed == "" {
		return
	}

	// Categorize: anything touching pricing, compliance, or customer comms needs human review.
	category := "auto_apply"
	lowerProposed := strings.ToLower(proposed)
	if strings.Contains(lowerProposed, "pric") ||
		strings.Contains(lowerProposed, "compliance") ||
		strings.Contains(lowerProposed, "customer") ||
		strings.Contains(lowerProposed, "tone") {
		category = "human_review"
	}

	proposal := &models.ImprovementProposal{
		CycleID:          cycleID,
		AgentID:          agentID,
		Category:         category,
		CurrentBehavior:  current,
		ProposedBehavior: proposed,
		ExpectedImpact:   impact,
		Status:           "proposed",
	}
	if err := s.repo.CreateProposal(ctx, proposal); err != nil {
		s.log.Errorf("create proposal for %s: %v", agentID, err)
	}
}

// ─── Human Questionnaire ─────────────────────────────────────────────

// SubmitHumanQuestionnaire records a team member's questionnaire responses.
func (s *SalesIntelligenceService) SubmitHumanQuestionnaire(
	ctx context.Context,
	cycleID, userID string,
	responses map[string]interface{},
) error {
	q, err := s.repo.GetQuestionnaireByUser(ctx, cycleID, userID)
	if err != nil {
		return fmt.Errorf("questionnaire not found: %w", err)
	}

	now := time.Now()
	q.Status = "submitted"
	q.Responses = models.JSONB(responses)
	q.SubmittedAt = &now

	return s.repo.UpdateQuestionnaire(ctx, q)
}

// ─── Report Compilation ──────────────────────────────────────────────

// CompileReport gathers all assessments and questionnaires for a cycle,
// sends the compilation prompt to the Intelligence Agent, scores action
// items, and stores the final report.
func (s *SalesIntelligenceService) CompileReport(ctx context.Context, cycleID string) error {
	cycle, err := s.repo.GetCycleByID(ctx, cycleID)
	if err != nil {
		return fmt.Errorf("cycle not found: %w", err)
	}

	cycle.Status = "compiling"
	s.repo.UpdateCycle(ctx, cycle)

	assessments, err := s.repo.GetAssessmentsByCycle(ctx, cycleID)
	if err != nil {
		return fmt.Errorf("fetch assessments: %w", err)
	}

	questionnaires, err := s.repo.GetQuestionnairesByCycle(ctx, cycleID)
	if err != nil {
		return fmt.Errorf("fetch questionnaires: %w", err)
	}

	// Get previous cycle's action items for review section.
	var prevActions []models.ActionItem
	if cycle.CycleNumber > 1 {
		prevCycles, _, _ := s.repo.ListCycles(ctx, 2, 0)
		if len(prevCycles) >= 2 {
			prevActions, _ = s.repo.GetActionItemsByCycle(ctx, prevCycles[1].ID)
		}
	}

	prompt := s.buildCompilationPrompt(cycle, assessments, questionnaires, prevActions)

	// Use intelligence agent's system prompt and model.
	spec, _ := s.registry.Get("intelligence")
	response, _, err := s.claude.SendMessage(ctx, spec.SystemPrompt, prompt, spec.Model)
	if err != nil {
		return fmt.Errorf("compile report LLM call: %w", err)
	}

	// Parse structured JSON from response.
	var reportData map[string]interface{}
	if jsonErr := json.Unmarshal([]byte(response), &reportData); jsonErr != nil {
		if extracted, extractErr := agentruntime.ParseJSONResponse(response); extractErr == nil {
			reportData = extracted
		} else {
			reportData = map[string]interface{}{"raw_report": response}
		}
	}

	now := time.Now()
	cycle.ReportJSON = models.JSONB(reportData)
	cycle.ReportHTML = response // Keep the full text as HTML fallback.
	cycle.Status = "completed"
	cycle.CompletedAt = &now

	if err := s.repo.UpdateCycle(ctx, cycle); err != nil {
		return fmt.Errorf("save report: %w", err)
	}

	// Extract and score action items from the report.
	s.extractAndScoreActionItems(ctx, cycleID, reportData)

	s.log.Infof("📊 Sales Intelligence Cycle #%d report compiled", cycle.CycleNumber)
	return nil
}

func (s *SalesIntelligenceService) buildCompilationPrompt(
	cycle *models.SalesCycle,
	assessments []models.AgentAssessment,
	questionnaires []models.HumanQuestionnaire,
	prevActions []models.ActionItem,
) string {
	var b strings.Builder

	b.WriteString(fmt.Sprintf("Compile the Sales Intelligence Report for Cycle #%d.\n", cycle.CycleNumber))
	b.WriteString(fmt.Sprintf("Period: %s to %s\n\n", cycle.PeriodStart.Format("2006-01-02"), cycle.PeriodEnd.Format("2006-01-02")))

	b.WriteString("=== AGENT SELF-ASSESSMENTS ===\n\n")
	for _, a := range assessments {
		b.WriteString(fmt.Sprintf("--- %s (status: %s) ---\n", a.AgentID, a.Status))
		respJSON, _ := json.Marshal(a.Response)
		b.WriteString(string(respJSON))
		b.WriteString("\n\n")
	}

	b.WriteString("=== HUMAN QUESTIONNAIRES ===\n\n")
	for _, q := range questionnaires {
		b.WriteString(fmt.Sprintf("--- %s (%s, status: %s) ---\n", q.UserName, q.UserEmail, q.Status))
		qJSON, _ := json.Marshal(q.Responses)
		b.WriteString(string(qJSON))
		b.WriteString("\n\n")
	}

	if len(prevActions) > 0 {
		b.WriteString("=== PREVIOUS CYCLE ACTION ITEMS ===\n\n")
		for _, a := range prevActions {
			b.WriteString(fmt.Sprintf("- [%s] %s (score=%.1f, owner=%s, outcome=%s)\n",
				a.Status, a.Title, a.TotalScore, a.Owner, a.Outcome))
		}
		b.WriteString("\n")
	}

	b.WriteString(`COMPILE THE REPORT AS A JSON OBJECT WITH THIS EXACT STRUCTURE:

{
  "executive_summary": {
    "biggest_win": "...",
    "biggest_risk": "...",
    "top_action": "..."
  },
  "revenue_signals": {
    "expansion_opportunities": ["..."],
    "at_risk_accounts": ["..."],
    "lost_revenue_analysis": "..."
  },
  "product_gaps": [
    {"feature": "...", "frequency": <number>, "revenue_potential": "..."}
  ],
  "competitive_intelligence": {
    "competitors_mentioned": ["..."],
    "our_strengths": ["..."],
    "our_weaknesses": ["..."]
  },
  "agent_performance": [
    {"agent": "...", "completion_rate": <number>, "escalation_count": <number>, "quality": <number>, "top_issue": "..."}
  ],
  "top_action_items": [
    {
      "title": "...",
      "description": "...",
      "owner": "...",
      "deadline_days": <number>,
      "expected_impact": "...",
      "revenue_impact_score": <1-10>,
      "effort_inverse_score": <1-10>,
      "confidence_score": <1-10>
    }
  ],
  "experiments": [
    {"hypothesis": "...", "experiment": "...", "success_metric": "...", "effort": "small|medium|large"}
  ],
  "metrics_to_watch": ["...", "...", "..."],
  "previous_cycle_review": [
    {"action": "...", "status": "...", "result": "..."}
  ]
}`)

	return b.String()
}

func (s *SalesIntelligenceService) extractAndScoreActionItems(ctx context.Context, cycleID string, report map[string]interface{}) {
	items, ok := report["top_action_items"].([]interface{})
	if !ok {
		return
	}

	for _, raw := range items {
		item, ok := raw.(map[string]interface{})
		if !ok {
			continue
		}

		title, _ := item["title"].(string)
		description, _ := item["description"].(string)
		owner, _ := item["owner"].(string)
		revScore := toInt(item["revenue_impact_score"])
		effortScore := toInt(item["effort_inverse_score"])
		confScore := toInt(item["confidence_score"])

		actionItem := &models.ActionItem{
			CycleID:            cycleID,
			Title:              title,
			Description:        description,
			Source:             "report",
			Owner:              owner,
			RevenueImpactScore: revScore,
			EffortInverseScore: effortScore,
			ConfidenceScore:    confScore,
			Status:             "pending",
		}
		// TotalScore is computed in BeforeCreate hook.
		if err := s.repo.CreateActionItem(ctx, actionItem); err != nil {
			s.log.Errorf("create action item: %v", err)
		}
	}
}

// ─── Sales Signal Monitoring ─────────────────────────────────────────

// MonitorSalesSignals checks all companies for churn and upsell signals.
func (s *SalesIntelligenceService) MonitorSalesSignals(ctx context.Context) error {
	// Get all companies with wallets.
	var wallets []models.CompanyWallet
	s.db.WithContext(ctx).Find(&wallets)

	// Build set of unique company IDs (CompanyWallet.CompanyID is uint).
	companyIDs := make(map[uint]bool)
	for _, w := range wallets {
		companyIDs[w.CompanyID] = true
	}

	sevenDaysAgo := time.Now().AddDate(0, 0, -7)
	thirtyDaysAgo := time.Now().AddDate(0, 0, -30)
	fourteenDaysAgo := time.Now().AddDate(0, 0, -14)
	now := time.Now()

	for cid := range companyIDs {
		companyID := fmt.Sprintf("%d", cid)
		// ── Churn signals ───────────────────────────────────

		// 1. Transaction volume drop (>50% vs 30-day avg)
		var recent30Count, recent7Count int64
		s.db.WithContext(ctx).Model(&models.TreasuryTransaction{}).
			Where("company_id = ? AND created_at > ?", companyID, thirtyDaysAgo).
			Count(&recent30Count)
		s.db.WithContext(ctx).Model(&models.TreasuryTransaction{}).
			Where("company_id = ? AND created_at > ?", companyID, sevenDaysAgo).
			Count(&recent7Count)

		if recent30Count > 0 {
			avgWeekly := float64(recent30Count) / 4.0
			if avgWeekly > 0 && float64(recent7Count) < avgWeekly*0.5 {
				s.createSignalIfNew(ctx, companyID, "churn", "transaction_volume_drop",
					fmt.Sprintf(">50%% drop vs 30-day avg"),
					fmt.Sprintf("7-day: %d, avg weekly: %.0f", recent7Count, avgWeekly),
					"high",
					"Flag for outreach — significant transaction volume decrease",
					now)
			}
		}

		// 2. No agent interaction (>14 days silence)
		var lastChat models.ChatMessage
		err := s.db.WithContext(ctx).
			Where("company_id = ? AND role = ?", companyID, "user").
			Order("created_at DESC").
			First(&lastChat).Error
		if err == nil && lastChat.CreatedAt.Before(fourteenDaysAgo) {
			s.createSignalIfNew(ctx, companyID, "churn", "no_interaction",
				">14 days silence",
				fmt.Sprintf("last interaction: %s", lastChat.CreatedAt.Format("2006-01-02")),
				"medium",
				"Trigger re-engagement campaign",
				now)
		}

		// ── Upsell signals ──────────────────────────────────

		// 3. Treasury balance growth (>$50K added in 7 days)
		var recentInflow float64
		s.db.WithContext(ctx).Model(&models.TreasuryTransaction{}).
			Where("company_id = ? AND type = ? AND created_at > ?", companyID, "inflow", sevenDaysAgo).
			Select("COALESCE(SUM(amount_usd), 0)").Scan(&recentInflow)
		if recentInflow > 50000 {
			s.createSignalIfNew(ctx, companyID, "upsell", "treasury_balance_growth",
				">$50K inflow in 7 days",
				fmt.Sprintf("$%.0f", recentInflow),
				"high",
				"Suggest yield optimization or premium treasury management",
				now)
		}

		// 4. Transaction volume spike (>2x vs 30-day avg)
		if recent30Count > 0 {
			avgWeekly := float64(recent30Count) / 4.0
			if avgWeekly > 0 && float64(recent7Count) > avgWeekly*2 {
				s.createSignalIfNew(ctx, companyID, "upsell", "transaction_volume_spike",
					">2x vs 30-day avg",
					fmt.Sprintf("7-day: %d, avg weekly: %.0f", recent7Count, avgWeekly),
					"medium",
					"Suggest premium plan for higher volume",
					now)
			}
		}
	}

	return nil
}

// createSignalIfNew creates a SalesSignal only if one with the same company,
// type, and name doesn't already exist in detected/acknowledged state.
func (s *SalesIntelligenceService) createSignalIfNew(
	ctx context.Context,
	companyID, signalType, signalName, threshold, actualValue, severity, action string,
	detectedAt time.Time,
) {
	var existing int64
	s.db.WithContext(ctx).Model(&models.SalesSignal{}).
		Where("company_id = ? AND signal_type = ? AND signal_name = ? AND status IN ?",
			companyID, signalType, signalName, []string{"detected", "acknowledged"}).
		Count(&existing)
	if existing > 0 {
		return
	}

	signal := &models.SalesSignal{
		CompanyID:         companyID,
		SignalType:        signalType,
		SignalName:        signalName,
		Threshold:         threshold,
		ActualValue:       actualValue,
		Severity:          severity,
		RecommendedAction: action,
		Status:            "detected",
		DetectedAt:        detectedAt,
	}
	if err := s.repo.CreateSignal(ctx, signal); err != nil {
		s.log.Errorf("create signal %s/%s for %s: %v", signalType, signalName, companyID, err)
	}
}

// ─── Scoring ─────────────────────────────────────────────────────────

// ScoreActionItems recalculates TotalScore for all action items in a cycle.
func (s *SalesIntelligenceService) ScoreActionItems(ctx context.Context, cycleID string) error {
	items, err := s.repo.GetActionItemsByCycle(ctx, cycleID)
	if err != nil {
		return err
	}
	for i := range items {
		items[i].TotalScore = float64(items[i].RevenueImpactScore)*0.5 +
			float64(items[i].EffortInverseScore)*0.3 +
			float64(items[i].ConfidenceScore)*0.2
		if err := s.repo.UpdateActionItem(ctx, &items[i]); err != nil {
			s.log.Errorf("score action item %s: %v", items[i].ID, err)
		}
	}
	return nil
}

// ─── Read-through accessors (used by controller) ────────────────────

func (s *SalesIntelligenceService) GetCycleByID(ctx context.Context, id string) (*models.SalesCycle, error) {
	return s.repo.GetCycleByID(ctx, id)
}

func (s *SalesIntelligenceService) ListCycles(ctx context.Context, limit, offset int) ([]models.SalesCycle, int64, error) {
	return s.repo.ListCycles(ctx, limit, offset)
}

func (s *SalesIntelligenceService) GetAssessmentsByCycle(ctx context.Context, cycleID string) ([]models.AgentAssessment, error) {
	return s.repo.GetAssessmentsByCycle(ctx, cycleID)
}

func (s *SalesIntelligenceService) GetQuestionnairesByCycle(ctx context.Context, cycleID string) ([]models.HumanQuestionnaire, error) {
	return s.repo.GetQuestionnairesByCycle(ctx, cycleID)
}

func (s *SalesIntelligenceService) GetActionItemsByCycle(ctx context.Context, cycleID string) ([]models.ActionItem, error) {
	return s.repo.GetActionItemsByCycle(ctx, cycleID)
}

func (s *SalesIntelligenceService) GetActionItemByID(ctx context.Context, id string) (*models.ActionItem, error) {
	var item models.ActionItem
	if err := s.db.WithContext(ctx).Where("id = ?", id).First(&item).Error; err != nil {
		return nil, err
	}
	return &item, nil
}

func (s *SalesIntelligenceService) UpdateActionItem(ctx context.Context, item *models.ActionItem) error {
	return s.repo.UpdateActionItem(ctx, item)
}

func (s *SalesIntelligenceService) GetProposalsByCycle(ctx context.Context, cycleID string) ([]models.ImprovementProposal, error) {
	return s.repo.GetProposalsByCycle(ctx, cycleID)
}

func (s *SalesIntelligenceService) GetProposalByID(ctx context.Context, id string) (*models.ImprovementProposal, error) {
	var p models.ImprovementProposal
	if err := s.db.WithContext(ctx).Where("id = ?", id).First(&p).Error; err != nil {
		return nil, err
	}
	return &p, nil
}

func (s *SalesIntelligenceService) UpdateProposal(ctx context.Context, p *models.ImprovementProposal) error {
	return s.repo.UpdateProposal(ctx, p)
}

func (s *SalesIntelligenceService) GetActiveSignals(ctx context.Context) ([]models.SalesSignal, error) {
	return s.repo.GetActiveSignals(ctx)
}

func (s *SalesIntelligenceService) GetSignalByID(ctx context.Context, id string) (*models.SalesSignal, error) {
	var sig models.SalesSignal
	if err := s.db.WithContext(ctx).Where("id = ?", id).First(&sig).Error; err != nil {
		return nil, err
	}
	return &sig, nil
}

func (s *SalesIntelligenceService) UpdateSignal(ctx context.Context, sig *models.SalesSignal) error {
	return s.repo.UpdateSignal(ctx, sig)
}

// ─── Helpers ─────────────────────────────────────────────────────────

func toInt(v interface{}) int {
	switch n := v.(type) {
	case float64:
		return int(n)
	case int:
		return n
	case json.Number:
		i, _ := n.Int64()
		return int(i)
	default:
		return 0
	}
}
