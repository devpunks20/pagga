package controller

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"pagga_backend/app/internal/agentruntime"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/services"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// FeedbackController handles message feedback HTTP endpoints.
type FeedbackController struct {
	db            *gorm.DB
	agentRuntime  *agentruntime.Router
	memoryService *services.CompanyMemoryService
	log           *logging.Logger
}

// NewFeedbackController creates a new feedback controller.
func NewFeedbackController(
	db *gorm.DB,
	agentRuntime *agentruntime.Router,
	memoryService *services.CompanyMemoryService,
	log *logging.Logger,
) *FeedbackController {
	return &FeedbackController{
		db:            db,
		agentRuntime:  agentRuntime,
		memoryService: memoryService,
		log:           log,
	}
}

type submitFeedbackRequest struct {
	MessageID  string `json:"message_id" binding:"required"`
	Rating     string `json:"rating" binding:"required"`
	Correction string `json:"correction,omitempty"`
}

// SubmitFeedback handles POST /chat/agent/feedback
func (fc *FeedbackController) SubmitFeedback(c *gin.Context) {
	companyID := fc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	var req submitFeedbackRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	if req.Rating != "positive" && req.Rating != "negative" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid_rating", "details": "rating must be 'positive' or 'negative'"})
		return
	}

	// Look up the chat message to get agent_id and content from metadata
	var chatMsg struct {
		ID        string          `gorm:"column:id"`
		CompanyID string          `gorm:"column:company_id"`
		Content   string          `gorm:"column:content"`
		Metadata  json.RawMessage `gorm:"column:metadata"`
		RequestID string          `gorm:"column:request_id"`
	}
	if err := fc.db.Table("chat_messages").
		Select("id, company_id, content, metadata, request_id").
		Where("id = ? AND company_id = ? AND role = 'assistant'", req.MessageID, companyID).
		First(&chatMsg).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "message_not_found"})
		return
	}

	// Extract agent_id from metadata
	agentID := "unknown"
	if len(chatMsg.Metadata) > 0 {
		var meta map[string]interface{}
		if err := json.Unmarshal(chatMsg.Metadata, &meta); err == nil {
			if aid, ok := meta["agent_id"].(string); ok && aid != "" {
				agentID = aid
			}
		}
	}

	// If agent_id not in metadata, try to get from the request's runtime task
	if agentID == "unknown" && chatMsg.RequestID != "" {
		var taskAgentID string
		fc.db.Table("agent_runtime_tasks").
			Select("agent_id").
			Where("request_id = ?", chatMsg.RequestID).
			Order("created_at DESC").
			Limit(1).
			Scan(&taskAgentID)
		if taskAgentID != "" {
			agentID = taskAgentID
		}
	}

	// Check for duplicate feedback
	var existing int64
	fc.db.Model(&models.MessageFeedback{}).Where("message_id = ?", req.MessageID).Count(&existing)
	if existing > 0 {
		c.JSON(http.StatusConflict, gin.H{"error": "feedback_already_submitted"})
		return
	}

	// Save feedback
	feedback := &models.MessageFeedback{
		CompanyID:  companyID,
		MessageID:  req.MessageID,
		AgentID:    agentID,
		Rating:     req.Rating,
		Correction: req.Correction,
	}
	if err := fc.db.Create(feedback).Error; err != nil {
		fc.log.Errorf("Failed to save feedback: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_save_feedback"})
		return
	}

	// Update trust state via guardrails
	guardrails := fc.agentRuntime.GetExecutor().GetGuardrails()

	if req.Rating == "positive" {
		if err := guardrails.RecordSuccess(c.Request.Context(), companyID, agentID); err != nil {
			fc.log.Warnf("Failed to record success: %v", err)
		}
	} else {
		if err := guardrails.RecordCorrection(c.Request.Context(), companyID, agentID); err != nil {
			fc.log.Warnf("Failed to record correction: %v", err)
		}

		// Create correction memory if correction text provided
		if req.Correction != "" {
			topic := generateCorrectionTopic(req.Correction)

			// Capture the original wrong answer for few-shot correction injection
			originalResponse := chatMsg.Content
			if len(originalResponse) > 500 {
				originalResponse = originalResponse[:500] + "..."
			}

			memory := &models.CompanyMemory{
				CompanyID:        companyID,
				AgentID:          agentID,
				Category:         "correction",
				Topic:            topic,
				Content:          req.Correction,
				OriginalResponse: originalResponse,
				Confidence:       0.95,
				Shared:           true,
				Source:           "feedback",
				SourceMessageID:  req.MessageID,
			}
			if err := fc.memoryService.Create(c.Request.Context(), memory); err != nil {
				fc.log.Warnf("Failed to create correction memory: %v", err)
			}
		}
	}

	// Evaluate auto-promotion/demotion
	if err := guardrails.EvaluatePromotion(c.Request.Context(), companyID, agentID); err != nil {
		fc.log.Warnf("Failed to evaluate promotion: %v", err)
	}

	c.JSON(http.StatusOK, gin.H{"status": "ok", "feedback": feedback})
}

// GetFeedbackStats handles GET /chat/agent/feedback/stats
func (fc *FeedbackController) GetFeedbackStats(c *gin.Context) {
	companyID := fc.extractCompanyID(c)
	if companyID == "" {
		return
	}

	type agentStat struct {
		AgentID       string `json:"agent_id"`
		PositiveCount int    `json:"positive_count"`
		NegativeCount int    `json:"negative_count"`
	}

	var stats []agentStat
	fc.db.Table("message_feedbacks").
		Select(`agent_id,
			SUM(CASE WHEN rating = 'positive' THEN 1 ELSE 0 END) as positive_count,
			SUM(CASE WHEN rating = 'negative' THEN 1 ELSE 0 END) as negative_count`).
		Where("company_id = ?", companyID).
		Group("agent_id").
		Find(&stats)

	// Enrich with trust levels
	type enrichedStat struct {
		AgentID       string `json:"agent_id"`
		PositiveCount int    `json:"positive_count"`
		NegativeCount int    `json:"negative_count"`
		TrustLevel    int    `json:"trust_level"`
	}

	var enriched []enrichedStat
	for _, s := range stats {
		es := enrichedStat{
			AgentID:       s.AgentID,
			PositiveCount: s.PositiveCount,
			NegativeCount: s.NegativeCount,
			TrustLevel:    1,
		}
		var level int
		if err := fc.db.Table("trust_states").
			Select("level").
			Where("company_id = ? AND agent_id = ?", companyID, s.AgentID).
			Scan(&level).Error; err == nil && level > 0 {
			es.TrustLevel = level
		}
		enriched = append(enriched, es)
	}

	c.JSON(http.StatusOK, gin.H{"agents": enriched})
}

func (fc *FeedbackController) extractCompanyID(c *gin.Context) string {
	companyID, exists := c.Get("company_id")
	if !exists {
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
	c.JSON(http.StatusUnauthorized, gin.H{"error": "not_authenticated"})
	return ""
}

// generateCorrectionTopic creates a snake_case topic from correction text.
func generateCorrectionTopic(correction string) string {
	words := strings.Fields(strings.ToLower(correction))
	if len(words) > 5 {
		words = words[:5]
	}
	topic := strings.Join(words, "_")
	// Remove non-alphanumeric chars except underscores
	var clean []rune
	for _, r := range topic {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == '_' {
			clean = append(clean, r)
		}
	}
	result := string(clean)
	if len(result) > 60 {
		result = result[:60]
	}
	if result == "" {
		result = fmt.Sprintf("correction_%d", len(correction))
	}
	return result
}
