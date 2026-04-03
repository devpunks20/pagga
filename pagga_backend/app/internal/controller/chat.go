package controller

import (
	"net/http"

	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
)

// SendMessageRequest for POST /chat/message
type SendMessageRequest struct {
	Message             string              `json:"message" binding:"required"`
	ConversationHistory []services.Message  `json:"conversationHistory"`
	Context             *ChatContext        `json:"context,omitempty"`
}

// ChatContext provides additional context for the conversation
type ChatContext struct {
	ContractType string `json:"contractType,omitempty"`
	CompanyID    string `json:"companyId,omitempty"`
	TemplateID   string `json:"templateId,omitempty"`
}

// SendMessageResponse for chat endpoint
type SendMessageResponse struct {
	Content      string   `json:"content"`
	StopReason   string   `json:"stopReason"`
	Suggestions  []string `json:"suggestions,omitempty"`
	NextQuestion string   `json:"nextQuestion,omitempty"`
}

// GenerateQuestionsRequest for POST /chat/questions
type GenerateQuestionsRequest struct {
	ContractType string `json:"contractType" binding:"required"`
}

// SendMessage handles chat message from user.
// @Summary Send chat message
// @Description Send a message to Claude AI for contract generation assistance
// @Tags Chat
// @Accept json
// @Produce json
// @Param request body SendMessageRequest true "Chat message"
// @Success 200 {object} SendMessageResponse
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /chat/message [post]
func (c *Controller) SendMessage(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req SendMessageRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "details": err.Error()})
		return
	}

	// Call Claude API with conversation history
	response, err := c.services.Chat.SendMessage(ctx, req.Message, req.ConversationHistory)
	if err != nil {
		c.log.Errorf("error sending message to Claude: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "chat_service_failed", "details": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, SendMessageResponse{
		Content:      response.Content,
		StopReason:   response.StopReason,
		Suggestions:  response.Suggestions,
		NextQuestion: response.NextQuestion,
	})
}

// GenerateQuestions generates initial questions for a contract type.
// @Summary Generate contract questions
// @Description Generate initial questions for a specific contract type
// @Tags Chat
// @Accept json
// @Produce json
// @Param request body GenerateQuestionsRequest true "Contract type"
// @Success 200 {object} SendMessageResponse
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /chat/questions [post]
func (c *Controller) GenerateQuestions(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req GenerateQuestionsRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request_body", "details": err.Error()})
		return
	}

	// Generate questions for contract type
	response, err := c.services.Chat.GenerateContractQuestions(ctx, req.ContractType)
	if err != nil {
		c.log.Errorf("error generating questions: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "chat_service_failed", "details": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, SendMessageResponse{
		Content:      response.Content,
		StopReason:   response.StopReason,
		Suggestions:  response.Suggestions,
		NextQuestion: response.NextQuestion,
	})
}
