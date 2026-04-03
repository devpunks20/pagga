package storage

import (
	"context"
	"fmt"
	"strings"

	"pagga_backend/app/internal/models"

	pgvector "github.com/pgvector/pgvector-go"
	"gorm.io/gorm"
)

// KBRepository handles persistence for knowledge base documents and chunks.
type KBRepository interface {
	// Documents
	CreateDocument(ctx context.Context, doc *models.KBDocument) error
	UpdateDocument(ctx context.Context, doc *models.KBDocument) error
	GetDocumentByID(ctx context.Context, id string) (*models.KBDocument, error)
	ListDocuments(ctx context.Context, companyID string, limit, offset int) ([]models.KBDocument, int64, error)
	DeleteDocument(ctx context.Context, id string) error

	// Chunks
	CreateChunks(ctx context.Context, chunks []models.KBChunk) error
	DeleteChunksByDocumentID(ctx context.Context, documentID string) error
	ListChunksByDocumentID(ctx context.Context, documentID string, limit, offset int) ([]models.KBChunk, int64, error)

	// Similarity search
	SearchSimilar(ctx context.Context, companyID string, embedding []float32, limit int) ([]models.KBChunk, error)
}

type kbRepository struct {
	db *gorm.DB
}

// NewKBRepository creates a new knowledge base repository.
func NewKBRepository(db *gorm.DB) KBRepository {
	return &kbRepository{db: db}
}

// --- Document methods ---

func (r *kbRepository) CreateDocument(ctx context.Context, doc *models.KBDocument) error {
	return r.db.WithContext(ctx).Create(doc).Error
}

func (r *kbRepository) UpdateDocument(ctx context.Context, doc *models.KBDocument) error {
	return r.db.WithContext(ctx).Save(doc).Error
}

func (r *kbRepository) GetDocumentByID(ctx context.Context, id string) (*models.KBDocument, error) {
	var doc models.KBDocument
	err := r.db.WithContext(ctx).Where("id = ?", id).First(&doc).Error
	if err != nil {
		return nil, err
	}
	return &doc, nil
}

func (r *kbRepository) ListDocuments(ctx context.Context, companyID string, limit, offset int) ([]models.KBDocument, int64, error) {
	var docs []models.KBDocument
	var total int64

	query := r.db.WithContext(ctx).Model(&models.KBDocument{}).Where("company_id = ?", companyID)
	query.Count(&total)

	if limit <= 0 {
		limit = 50
	}
	err := query.Order("created_at DESC").Limit(limit).Offset(offset).Find(&docs).Error
	return docs, total, err
}

func (r *kbRepository) DeleteDocument(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.KBDocument{}).Error
}

// --- Chunk methods ---

func (r *kbRepository) CreateChunks(ctx context.Context, chunks []models.KBChunk) error {
	if len(chunks) == 0 {
		return nil
	}
	return r.db.WithContext(ctx).CreateInBatches(chunks, 100).Error
}

func (r *kbRepository) DeleteChunksByDocumentID(ctx context.Context, documentID string) error {
	return r.db.WithContext(ctx).Where("document_id = ?", documentID).Delete(&models.KBChunk{}).Error
}

func (r *kbRepository) ListChunksByDocumentID(ctx context.Context, documentID string, limit, offset int) ([]models.KBChunk, int64, error) {
	var chunks []models.KBChunk
	var total int64

	query := r.db.WithContext(ctx).Model(&models.KBChunk{}).Where("document_id = ?", documentID)
	query.Count(&total)

	if limit <= 0 {
		limit = 50
	}
	err := query.Order("chunk_index ASC").Limit(limit).Offset(offset).Find(&chunks).Error
	return chunks, total, err
}

// --- Similarity search ---

func (r *kbRepository) SearchSimilar(ctx context.Context, companyID string, embedding []float32, limit int) ([]models.KBChunk, error) {
	if limit <= 0 {
		limit = 5
	}

	vec := pgvector.NewVector(embedding)
	var chunks []models.KBChunk
	err := r.db.WithContext(ctx).
		Raw(`SELECT id, document_id, company_id, chunk_index, content, token_count, created_at
			 FROM kb_chunks
			 WHERE company_id = ?
			 ORDER BY embedding <=> ?
			 LIMIT ?`,
			companyID, vec, limit).
		Scan(&chunks).Error

	return chunks, err
}

// pgvectorString converts a float32 slice to pgvector's string format [0.1,0.2,...].
func pgvectorString(v []float32) string {
	strs := make([]string, len(v))
	for i, f := range v {
		strs[i] = fmt.Sprintf("%g", f)
	}
	return "[" + strings.Join(strs, ",") + "]"
}
