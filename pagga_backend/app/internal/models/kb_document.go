package models

import (
	"time"

	"github.com/google/uuid"
	pgvector "github.com/pgvector/pgvector-go"
	"gorm.io/gorm"
)

// KBDocument stores metadata for uploaded company knowledge base documents.
type KBDocument struct {
	ID         string    `gorm:"type:uuid;primaryKey" json:"id"`
	CompanyID  string    `gorm:"type:uuid;not null;index:idx_kb_doc_company" json:"company_id"`
	Title      string    `gorm:"type:varchar(500);not null" json:"title"`
	FileName   string    `gorm:"type:varchar(500);not null" json:"file_name"`
	FileSize   int64     `gorm:"not null" json:"file_size"`
	MimeType   string    `gorm:"type:varchar(100)" json:"mime_type"`
	FileKey    string    `gorm:"type:varchar(500)" json:"file_key"`
	Status     string    `gorm:"type:varchar(20);default:'processing'" json:"status"` // processing, indexed, error
	ErrorMsg   string    `gorm:"type:text" json:"error_msg,omitempty"`
	PageCount  int       `gorm:"default:0" json:"page_count"`
	ChunkCount int       `gorm:"default:0" json:"chunk_count"`
	UploadedBy string    `gorm:"type:uuid" json:"uploaded_by"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

func (d *KBDocument) BeforeCreate(tx *gorm.DB) error {
	if d.ID == "" {
		d.ID = uuid.New().String()
	}
	return nil
}

// KBChunk stores a text chunk with its vector embedding from a knowledge base document.
type KBChunk struct {
	ID         string          `gorm:"type:uuid;primaryKey" json:"id"`
	DocumentID string          `gorm:"type:uuid;not null;index:idx_kb_chunk_doc" json:"document_id"`
	CompanyID  string          `gorm:"type:uuid;not null" json:"company_id"`
	ChunkIndex int             `gorm:"not null" json:"chunk_index"`
	Content    string          `gorm:"type:text;not null" json:"content"`
	TokenCount int             `gorm:"default:0" json:"token_count"`
	Embedding  pgvector.Vector `gorm:"type:vector(512)" json:"-"`
	CreatedAt  time.Time       `json:"created_at"`
}

func (c *KBChunk) BeforeCreate(tx *gorm.DB) error {
	if c.ID == "" {
		c.ID = uuid.New().String()
	}
	return nil
}
