package models

import "time"

// Template represents a contract template.
type Template struct {
	ID              uint      `json:"id" gorm:"primaryKey"`
	CreatedAt       time.Time `json:"createdAt"`
	UpdatedAt       time.Time `json:"updatedAt"`
	ExternalID      string    `json:"externalId" gorm:"uniqueIndex"`
	Name            string    `json:"name"`
	Emoji           string    `json:"emoji"`
	Description     string    `json:"description"`
	Questions       JSONB     `json:"questions" gorm:"type:jsonb"`
	Tips            JSONB     `json:"tips" gorm:"type:jsonb"`
	Definitions     JSONB     `json:"definitions" gorm:"type:jsonb"`
	Status          string    `json:"status"`
	MultipleParties bool      `json:"multipleParties"`
	Title           string    `json:"title"`
	ParentID        *uint     `json:"parentId" gorm:"index"`
}

// CreateTemplateRequest is the request body for creating a template.
type CreateTemplateRequest struct {
	Name            string                 `json:"name" binding:"required"`
	Emoji           string                 `json:"emoji"`
	Description     string                 `json:"description"`
	Questions       map[string]interface{} `json:"questions"`
	Tips            map[string]interface{} `json:"tips"`
	Definitions     map[string]interface{} `json:"definitions"`
	Status          string                 `json:"status"`
	MultipleParties bool                   `json:"multipleParties"`
	Title           string                 `json:"title" binding:"required"`
	ParentID        *string                `json:"parentId"`
}

// UpdateTemplateRequest is the request body for updating a template.
type UpdateTemplateRequest struct {
	Name            string                 `json:"name"`
	Emoji           string                 `json:"emoji"`
	Description     string                 `json:"description"`
	Questions       map[string]interface{} `json:"questions"`
	Tips            map[string]interface{} `json:"tips"`
	Definitions     map[string]interface{} `json:"definitions"`
	Status          string                 `json:"status"`
	MultipleParties bool                   `json:"multipleParties"`
	Title           string                 `json:"title"`
}

// TemplatesResponse is the response for listing templates.
type TemplatesResponse struct {
	Templates []Template `json:"templates"`
}
