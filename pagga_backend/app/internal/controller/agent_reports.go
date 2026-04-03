package controller

import (
	"fmt"
	"net/http"
	"time"

	"pagga_backend/app/internal/models"

	"github.com/gin-gonic/gin"
)

// suppress unused import
var _ = models.AgentReport{}

// GetAgentReports handles GET /agent/reports
func (c *Controller) GetAgentReports(ctx *gin.Context) {
	companyID := ctx.Query("company_id")
	if companyID == "" {
		userID, _ := ctx.Get("user_id")
		if uid, ok := userID.(string); ok {
			companyID = uid
		}
	}

	limitStr := ctx.DefaultQuery("limit", "20")
	offsetStr := ctx.DefaultQuery("offset", "0")
	agentFilter := ctx.Query("agent_id")

	limit := 20
	offset := 0
	fmt.Sscanf(limitStr, "%d", &limit)
	fmt.Sscanf(offsetStr, "%d", &offset)
	if limit > 100 {
		limit = 100
	}

	query := c.db.Model(&models.AgentReport{}).Where("company_id = ?", companyID)
	if agentFilter != "" {
		query = query.Where("agent_id = ?", agentFilter)
	}

	var total int64
	query.Count(&total)

	var reports []models.AgentReport
	if err := query.Order("created_at DESC").Offset(offset).Limit(limit).Find(&reports).Error; err != nil {
		c.log.Errorf("Failed to fetch agent reports: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch reports"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"reports": reports,
		"total":   total,
	})
}

// GetAgentActivity handles GET /agent/activity
func (c *Controller) GetAgentActivity(ctx *gin.Context) {
	companyID := ctx.Query("company_id")
	if companyID == "" {
		userID, _ := ctx.Get("user_id")
		if uid, ok := userID.(string); ok {
			companyID = uid
		}
	}

	limitStr := ctx.DefaultQuery("limit", "20")
	limit := 20
	fmt.Sscanf(limitStr, "%d", &limit)
	if limit > 100 {
		limit = 100
	}

	type ActivityEntry struct {
		ID         string `json:"id"`
		AgentID    string `json:"agent_id"`
		Action     string `json:"action"`
		Status     string `json:"status"`
		TokensUsed int    `json:"tokens_used"`
		DurationMs int64  `json:"duration_ms"`
		CreatedAt  string `json:"created_at"`
	}

	var activity []ActivityEntry
	err := c.db.Table("agent_runtime_tasks").
		Select("id, agent_id, action, status, tokens_used, duration_ms, created_at").
		Where("company_id = ?", companyID).
		Order("created_at DESC").
		Limit(limit).
		Find(&activity).Error

	if err != nil {
		c.log.Errorf("Failed to fetch agent activity: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch activity"})
		return
	}

	var total int64
	c.db.Table("agent_runtime_tasks").Where("company_id = ?", companyID).Count(&total)

	ctx.JSON(http.StatusOK, gin.H{
		"activity": activity,
		"total":    total,
	})
}

// GetAgentStats handles GET /agent/stats
func (c *Controller) GetAgentStats(ctx *gin.Context) {
	companyID := ctx.Query("company_id")
	if companyID == "" {
		userID, _ := ctx.Get("user_id")
		if uid, ok := userID.(string); ok {
			companyID = uid
		}
	}

	type AgentStat struct {
		AgentID        string  `json:"agent_id"`
		TasksCompleted int     `json:"tasks_completed"`
		TasksFailed    int     `json:"tasks_failed"`
		TotalTokens    int     `json:"total_tokens"`
		AvgDurationMs  float64 `json:"avg_duration_ms"`
		LastActiveAt   *string `json:"last_active_at"`
	}

	// Get task stats grouped by agent
	var taskStats []struct {
		AgentID        string  `json:"agent_id"`
		TasksCompleted int     `json:"tasks_completed"`
		TasksFailed    int     `json:"tasks_failed"`
		TotalTokens    int     `json:"total_tokens"`
		AvgDurationMs  float64 `json:"avg_duration_ms"`
		LastActiveAt   *string `json:"last_active_at"`
	}

	err := c.db.Table("agent_runtime_tasks").
		Select(`agent_id,
			SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as tasks_completed,
			SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as tasks_failed,
			COALESCE(SUM(tokens_used), 0) as total_tokens,
			COALESCE(AVG(duration_ms), 0) as avg_duration_ms,
			MAX(created_at)::text as last_active_at`).
		Where("company_id = ?", companyID).
		Group("agent_id").
		Find(&taskStats).Error

	if err != nil {
		c.log.Errorf("Failed to fetch agent stats: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch stats"})
		return
	}

	// Get report counts per agent
	type ReportCount struct {
		AgentID string `json:"agent_id"`
		Count   int    `json:"count"`
	}
	var reportCounts []ReportCount
	c.db.Table("agent_reports").
		Select("agent_id, COUNT(*) as count").
		Where("company_id = ?", companyID).
		Group("agent_id").
		Find(&reportCounts)

	reportMap := make(map[string]int)
	for _, rc := range reportCounts {
		reportMap[rc.AgentID] = rc.Count
	}

	// Merge into response
	agents := make([]gin.H, 0, len(taskStats))
	for _, ts := range taskStats {
		agents = append(agents, gin.H{
			"agent_id":         ts.AgentID,
			"tasks_completed":  ts.TasksCompleted,
			"tasks_failed":     ts.TasksFailed,
			"total_tokens":     ts.TotalTokens,
			"avg_duration_ms":  ts.AvgDurationMs,
			"last_active_at":   ts.LastActiveAt,
			"reports_generated": reportMap[ts.AgentID],
		})
	}

	ctx.JSON(http.StatusOK, gin.H{
		"agents": agents,
	})
}

// GetUnifiedActivityFeed handles GET /agent/activity/unified
// Returns a merged, chronologically-sorted feed of runtime tasks AND provisioning actions.
func (c *Controller) GetUnifiedActivityFeed(ctx *gin.Context) {
	companyID := ctx.Query("company_id")
	if companyID == "" {
		userID, _ := ctx.Get("user_id")
		if uid, ok := userID.(string); ok {
			companyID = uid
		}
	}

	limitStr := ctx.DefaultQuery("limit", "50")
	agentFilter := ctx.Query("agent_id")
	limit := 50
	fmt.Sscanf(limitStr, "%d", &limit)
	if limit > 100 {
		limit = 100
	}

	type UnifiedEntry struct {
		ID         string `json:"id"`
		Source     string `json:"source"`
		AgentID    string `json:"agent_id"`
		Action     string `json:"action"`
		Status     string `json:"status"`
		TokensUsed int    `json:"tokens_used"`
		DurationMs int64  `json:"duration_ms"`
		CreatedAt  string `json:"created_at"`
	}

	// Build query args
	args := []interface{}{companyID}
	agentClause := ""
	if agentFilter != "" {
		agentClause = " AND agent_id = ?"
		args = append(args, agentFilter)
	}

	// UNION ALL both tables, sorted by time
	query := fmt.Sprintf(`
		(SELECT id::text, 'runtime' as source, agent_id, action, status,
		        COALESCE(tokens_used, 0) as tokens_used, COALESCE(duration_ms, 0) as duration_ms,
		        created_at::text
		 FROM agent_runtime_tasks
		 WHERE company_id = ?%s)
		UNION ALL
		(SELECT id::text, 'provisioning' as source, agent_id, action_type as action, status,
		        0 as tokens_used, 0 as duration_ms,
		        created_at::text
		 FROM agent_actions
		 WHERE company_id = ?%s)
		ORDER BY created_at DESC
		LIMIT ?
	`, agentClause, agentClause)

	// Duplicate args for the second half of UNION
	unionArgs := make([]interface{}, 0, len(args)*2+1)
	unionArgs = append(unionArgs, args...)
	unionArgs = append(unionArgs, args...)
	unionArgs = append(unionArgs, limit)

	var entries []UnifiedEntry
	if err := c.db.Raw(query, unionArgs...).Scan(&entries).Error; err != nil {
		c.log.Errorf("Failed to fetch unified activity: %v", err)
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{Error: "Failed to fetch activity"})
		return
	}

	var runtimeTotal, provisioningTotal int64
	runtimeQ := c.db.Table("agent_runtime_tasks").Where("company_id = ?", companyID)
	provisioningQ := c.db.Table("agent_actions").Where("company_id = ?", companyID)
	if agentFilter != "" {
		runtimeQ = runtimeQ.Where("agent_id = ?", agentFilter)
		provisioningQ = provisioningQ.Where("agent_id = ?", agentFilter)
	}
	runtimeQ.Count(&runtimeTotal)
	provisioningQ.Count(&provisioningTotal)

	ctx.JSON(http.StatusOK, gin.H{
		"entries":             entries,
		"total":              runtimeTotal + provisioningTotal,
		"runtime_total":      runtimeTotal,
		"provisioning_total": provisioningTotal,
	})
}

// GetDashboardSummary handles GET /agent/dashboard-summary
// Returns high-level stats for the activity dashboard.
func (c *Controller) GetDashboardSummary(ctx *gin.Context) {
	companyID := ctx.Query("company_id")
	if companyID == "" {
		userID, _ := ctx.Get("user_id")
		if uid, ok := userID.(string); ok {
			companyID = uid
		}
	}

	today := time.Now().Truncate(24 * time.Hour)

	type TodayStats struct {
		TasksToday   int64 `json:"tasks_today"`
		TokensToday  int64 `json:"tokens_today"`
		ActiveAgents int64 `json:"active_agents_today"`
	}
	var todayStats TodayStats
	c.db.Table("agent_runtime_tasks").
		Select("COUNT(*) as tasks_today, COALESCE(SUM(tokens_used), 0) as tokens_today, COUNT(DISTINCT agent_id) as active_agents_today").
		Where("company_id = ? AND created_at >= ?", companyID, today).
		Scan(&todayStats)

	type AllTimeStats struct {
		TotalTasks    int64   `json:"total_tasks"`
		TotalTokens   int64   `json:"total_tokens"`
		AvgDurationMs float64 `json:"avg_duration_ms"`
	}
	var allTimeStats AllTimeStats
	c.db.Table("agent_runtime_tasks").
		Select("COUNT(*) as total_tasks, COALESCE(SUM(tokens_used), 0) as total_tokens, COALESCE(AVG(duration_ms), 0) as avg_duration_ms").
		Where("company_id = ?", companyID).
		Scan(&allTimeStats)

	var pendingApprovals int64
	c.db.Table("agent_actions").
		Where("company_id = ? AND status = 'pending_approval'", companyID).
		Count(&pendingApprovals)

	ctx.JSON(http.StatusOK, gin.H{
		"tasks_today":        todayStats.TasksToday,
		"tokens_today":       todayStats.TokensToday,
		"active_agents_today": todayStats.ActiveAgents,
		"total_tasks":        allTimeStats.TotalTasks,
		"total_tokens":       allTimeStats.TotalTokens,
		"pending_approvals":  pendingApprovals,
		"avg_duration_ms":    allTimeStats.AvgDurationMs,
	})
}
