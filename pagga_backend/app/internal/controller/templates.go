package controller

import (
	"net/http"

	"pagga_backend/app/internal/models"

	"github.com/gin-gonic/gin"
)

// GetTemplates returns all templates.
// @Summary Получить шаблоны
// @Description Получает список всех шаблонов
// @Tags Templates
// @Accept json
// @Produce json
// @Success 200 {object} models.TemplatesResponse
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /templates [get]
func (c *Controller) GetTemplates(ctx *gin.Context) {
	templates, err := c.storage.Template.GetAll(ctx)
	if err != nil {
		c.log.Errorf("error getting templates: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "templates_get_failed"})
		return
	}
	ctx.JSON(http.StatusOK, models.TemplatesResponse{Templates: templates})
}

// GetTemplate returns a single template by external ID.
// @Summary Получить шаблон
// @Description Получает шаблон по ID
// @Tags Templates
// @Accept json
// @Produce json
// @Param id path string true "Template External ID"
// @Success 200 {object} models.Template
// @Failure 401 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /templates/{id} [get]
func (c *Controller) GetTemplate(ctx *gin.Context) {
	id := ctx.Param("id")
	if id == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "id_required"})
		return
	}
	template, err := c.storage.Template.GetByID(ctx, id)
	if err != nil {
		c.log.Errorf("error getting template: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "template_get_failed"})
		return
	}
	if template == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "template_not_found"})
		return
	}
	ctx.JSON(http.StatusOK, template)
}

// CreateTemplate creates a new template.
// @Summary Создать шаблон
// @Description Создает новый шаблон
// @Tags Templates
// @Accept json
// @Produce json
// @Param request body models.CreateTemplateRequest true "Данные шаблона"
// @Success 201 {object} models.Template
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /templates [post]
func (c *Controller) CreateTemplate(ctx *gin.Context) {
	var req models.CreateTemplateRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "message": err.Error()})
		return
	}
	template := &models.Template{
		Name:            req.Name,
		Emoji:           req.Emoji,
		Description:     req.Description,
		Questions:       req.Questions,
		Tips:            req.Tips,
		Definitions:     req.Definitions,
		Status:          req.Status,
		MultipleParties: req.MultipleParties,
		Title:           req.Title,
	}
	if req.ParentID != nil && *req.ParentID != "" {
		parent, err := c.storage.Template.GetByID(ctx, *req.ParentID)
		if err == nil && parent != nil {
			template.ParentID = &parent.ID
		}
	}
	if err := c.storage.Template.Create(ctx, template); err != nil {
		c.log.Errorf("error creating template: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "template_create_failed"})
		return
	}
	ctx.JSON(http.StatusCreated, template)
}

// UpdateTemplate updates an existing template.
// @Summary Обновить шаблон
// @Description Обновляет существующий шаблон
// @Tags Templates
// @Accept json
// @Produce json
// @Param id path string true "Template External ID"
// @Param request body models.UpdateTemplateRequest true "Данные для обновления"
// @Success 200 {object} models.Template
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /templates/{id} [put]
func (c *Controller) UpdateTemplate(ctx *gin.Context) {
	id := ctx.Param("id")
	if id == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "id_required"})
		return
	}
	template, err := c.storage.Template.GetByID(ctx, id)
	if err != nil || template == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "template_not_found"})
		return
	}
	var req models.UpdateTemplateRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "message": err.Error()})
		return
	}
	if req.Name != "" {
		template.Name = req.Name
	}
	if req.Emoji != "" {
		template.Emoji = req.Emoji
	}
	if req.Description != "" {
		template.Description = req.Description
	}
	if req.Questions != nil {
		template.Questions = req.Questions
	}
	if req.Tips != nil {
		template.Tips = req.Tips
	}
	if req.Definitions != nil {
		template.Definitions = req.Definitions
	}
	if req.Status != "" {
		template.Status = req.Status
	}
	template.MultipleParties = req.MultipleParties
	if req.Title != "" {
		template.Title = req.Title
	}
	if err := c.storage.Template.Update(ctx, template); err != nil {
		c.log.Errorf("error updating template: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "template_update_failed"})
		return
	}
	ctx.JSON(http.StatusOK, template)
}

// DeleteTemplate deletes a template.
// @Summary Удалить шаблон
// @Description Удаляет шаблон по ID
// @Tags Templates
// @Accept json
// @Produce json
// @Param id path string true "Template External ID"
// @Success 204
// @Failure 401 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /templates/{id} [delete]
func (c *Controller) DeleteTemplate(ctx *gin.Context) {
	id := ctx.Param("id")
	if id == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "id_required"})
		return
	}
	template, err := c.storage.Template.GetByID(ctx, id)
	if err != nil || template == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "template_not_found"})
		return
	}
	if err := c.storage.Template.Delete(ctx, id); err != nil {
		c.log.Errorf("error deleting template: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "template_delete_failed"})
		return
	}
	ctx.Status(http.StatusNoContent)
}
