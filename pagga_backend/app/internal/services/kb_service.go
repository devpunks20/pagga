package services

import (
	"context"
	"fmt"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"github.com/google/uuid"
	"github.com/ledongthuc/pdf"
	pgvector "github.com/pgvector/pgvector-go"
	"gorm.io/gorm"
)

// KnowledgeBaseFileConfig for knowledge base document uploads.
var KnowledgeBaseFileConfig = FileUploadConfig{
	MaxSize:      25 * 1024 * 1024, // 25MB
	AllowedTypes: []string{".pdf", ".txt", ".md", "application/pdf", "text/plain", "text/markdown"},
}

const (
	defaultChunkSize    = 2000 // ~500 tokens
	defaultChunkOverlap = 200
)

// KBService manages document upload, chunking, embedding, and search.
type KBService struct {
	db        *gorm.DB
	repo      storage.KBRepository
	embedding *EmbeddingService
	log       *logging.Logger
	basePath  string
}

// NewKBService creates a new knowledge base service.
func NewKBService(
	db *gorm.DB,
	repo storage.KBRepository,
	embedding *EmbeddingService,
	log *logging.Logger,
) *KBService {
	basePath := "/app/uploads"
	if envPath := os.Getenv("UPLOADS_PATH"); envPath != "" {
		basePath = envPath
	}
	os.MkdirAll(filepath.Join(basePath, "knowledge-base"), 0755)

	return &KBService{
		db:        db,
		repo:      repo,
		embedding: embedding,
		log:       log,
		basePath:  basePath,
	}
}

// UploadDocument saves a file, creates a DB record, and spawns async indexing.
func (s *KBService) UploadDocument(
	ctx context.Context,
	companyID, userID, title string,
	file multipart.File,
	header *multipart.FileHeader,
) (*models.KBDocument, error) {

	// Validate file size
	if header.Size > KnowledgeBaseFileConfig.MaxSize {
		return nil, ErrFileTooLarge
	}

	// Validate file type
	ext := strings.ToLower(filepath.Ext(header.Filename))
	contentType := strings.ToLower(header.Header.Get("Content-Type"))
	allowed := false
	for _, a := range KnowledgeBaseFileConfig.AllowedTypes {
		a = strings.ToLower(a)
		if (strings.HasPrefix(a, ".") && ext == a) || (!strings.HasPrefix(a, ".") && contentType == a) {
			allowed = true
			break
		}
	}
	if !allowed {
		return nil, ErrInvalidFileType
	}

	// Save file to disk
	fileKey, err := s.saveFile(file, header)
	if err != nil {
		return nil, fmt.Errorf("failed to save file: %w", err)
	}

	if title == "" {
		title = header.Filename
	}

	doc := &models.KBDocument{
		ID:         uuid.New().String(),
		CompanyID:  companyID,
		Title:      title,
		FileName:   header.Filename,
		FileSize:   header.Size,
		MimeType:   contentType,
		FileKey:    fileKey,
		Status:     "processing",
		UploadedBy: userID,
	}

	if err := s.repo.CreateDocument(ctx, doc); err != nil {
		return nil, fmt.Errorf("failed to create document record: %w", err)
	}

	// Async indexing
	go s.indexDocument(context.Background(), doc.ID)

	s.log.Infof("KB document uploaded: id=%s company=%s file=%s", doc.ID, companyID, header.Filename)
	return doc, nil
}

// saveFile writes the uploaded file to disk.
func (s *KBService) saveFile(file multipart.File, header *multipart.FileHeader) (string, error) {
	ext := filepath.Ext(header.Filename)
	yearMonth := time.Now().Format("2006/01")
	dirPath := filepath.Join(s.basePath, "knowledge-base", yearMonth)
	if err := os.MkdirAll(dirPath, 0755); err != nil {
		return "", err
	}

	filename := fmt.Sprintf("%s_%s%s",
		time.Now().Format("20060102_150405"),
		generateRandomString(8),
		ext)

	filePath := filepath.Join(dirPath, filename)
	dst, err := os.Create(filePath)
	if err != nil {
		return "", err
	}
	defer dst.Close()

	if _, err := file.Seek(0, 0); err != nil {
		return "", err
	}
	if _, err := dst.ReadFrom(file); err != nil {
		os.Remove(filePath)
		return "", err
	}

	return filepath.Join("knowledge-base", yearMonth, filename), nil
}

// indexDocument is the async worker that extracts text, chunks it, embeds it, and stores the chunks.
func (s *KBService) indexDocument(ctx context.Context, docID string) {
	doc, err := s.repo.GetDocumentByID(ctx, docID)
	if err != nil {
		s.log.Errorf("KB index: failed to get document %s: %v", docID, err)
		return
	}

	// 1. Extract text
	text, pageCount, err := s.extractText(doc.FileKey)
	if err != nil {
		s.markError(ctx, doc, fmt.Sprintf("text extraction failed: %v", err))
		return
	}

	if strings.TrimSpace(text) == "" {
		s.markError(ctx, doc, "no text content extracted from document")
		return
	}

	// 2. Chunk the text
	chunks := chunkText(text, defaultChunkSize, defaultChunkOverlap)
	if len(chunks) == 0 {
		s.markError(ctx, doc, "no chunks generated")
		return
	}

	// 3. Check if embedding service is configured
	if !s.embedding.Configured() {
		s.markError(ctx, doc, "embedding service not configured (VOYAGE_API_KEY missing)")
		return
	}

	// 4. Embed all chunks in batches
	var chunkRecords []models.KBChunk
	for batchStart := 0; batchStart < len(chunks); batchStart += VoyageBatchMax {
		batchEnd := batchStart + VoyageBatchMax
		if batchEnd > len(chunks) {
			batchEnd = len(chunks)
		}
		batchTexts := chunks[batchStart:batchEnd]

		embeddings, err := s.embedding.EmbedBatch(ctx, batchTexts)
		if err != nil {
			s.markError(ctx, doc, fmt.Sprintf("embedding failed at batch %d: %v", batchStart/VoyageBatchMax, err))
			return
		}

		for i, text := range batchTexts {
			tokenCount := len(text) / 4 // rough estimate
			chunkRecords = append(chunkRecords, models.KBChunk{
				ID:         uuid.New().String(),
				DocumentID: doc.ID,
				CompanyID:  doc.CompanyID,
				ChunkIndex: batchStart + i,
				Content:    text,
				TokenCount: tokenCount,
				Embedding:  pgvector.NewVector(embeddings[i]),
			})
		}
	}

	// 5. Bulk insert chunks
	if err := s.repo.CreateChunks(ctx, chunkRecords); err != nil {
		s.markError(ctx, doc, fmt.Sprintf("failed to store chunks: %v", err))
		return
	}

	// 6. Update document status
	doc.Status = "indexed"
	doc.PageCount = pageCount
	doc.ChunkCount = len(chunkRecords)
	doc.ErrorMsg = ""
	if err := s.repo.UpdateDocument(ctx, doc); err != nil {
		s.log.Errorf("KB index: failed to update document status: %v", err)
	}

	s.log.Infof("KB document indexed: id=%s chunks=%d pages=%d", doc.ID, len(chunkRecords), pageCount)
}

// markError sets the document status to error with a message.
func (s *KBService) markError(ctx context.Context, doc *models.KBDocument, msg string) {
	s.log.Errorf("KB index error for %s: %s", doc.ID, msg)
	doc.Status = "error"
	doc.ErrorMsg = msg
	s.repo.UpdateDocument(ctx, doc)
}

// extractText extracts plain text from a file based on its extension.
func (s *KBService) extractText(fileKey string) (string, int, error) {
	filePath := filepath.Join(s.basePath, fileKey)

	switch {
	case strings.HasSuffix(fileKey, ".txt"), strings.HasSuffix(fileKey, ".md"):
		data, err := os.ReadFile(filePath)
		if err != nil {
			return "", 0, err
		}
		return string(data), 1, nil

	case strings.HasSuffix(fileKey, ".pdf"):
		return s.extractPDFText(filePath)

	default:
		return "", 0, fmt.Errorf("unsupported file type: %s", filepath.Ext(fileKey))
	}
}

// extractPDFText uses ledongthuc/pdf for text extraction.
func (s *KBService) extractPDFText(filePath string) (string, int, error) {
	f, reader, err := pdf.Open(filePath)
	if err != nil {
		return "", 0, fmt.Errorf("failed to open PDF: %w", err)
	}
	defer f.Close()

	pageCount := reader.NumPage()
	var sb strings.Builder

	for i := 1; i <= pageCount; i++ {
		page := reader.Page(i)
		if page.V.IsNull() {
			continue
		}
		text, err := page.GetPlainText(nil)
		if err != nil {
			s.log.Warnf("KB: failed to extract text from page %d: %v", i, err)
			continue
		}
		sb.WriteString(text)
		sb.WriteString("\n\n")
	}

	return sb.String(), pageCount, nil
}

// chunkText splits text into overlapping chunks with sentence-boundary-aware splitting.
func chunkText(text string, chunkSize, overlap int) []string {
	text = strings.TrimSpace(text)
	if len(text) == 0 {
		return nil
	}
	if len(text) <= chunkSize {
		return []string{text}
	}

	var chunks []string
	for start := 0; start < len(text); {
		end := start + chunkSize
		if end > len(text) {
			end = len(text)
		}

		chunk := text[start:end]

		// Try to break at a sentence boundary if we're not at the end
		if end < len(text) {
			if idx := strings.LastIndexAny(chunk, ".!?\n"); idx > chunkSize/2 {
				chunk = chunk[:idx+1]
				end = start + idx + 1
			}
		}

		trimmed := strings.TrimSpace(chunk)
		if trimmed != "" {
			chunks = append(chunks, trimmed)
		}

		// Advance with overlap
		next := end - overlap
		if next <= start {
			next = end
		}
		start = next
	}

	return chunks
}

// --- CRUD methods ---

// ListDocuments returns a paginated list of documents for a company.
func (s *KBService) ListDocuments(ctx context.Context, companyID string, limit, offset int) ([]models.KBDocument, int64, error) {
	return s.repo.ListDocuments(ctx, companyID, limit, offset)
}

// GetDocument returns a single document by ID.
func (s *KBService) GetDocument(ctx context.Context, id string) (*models.KBDocument, error) {
	return s.repo.GetDocumentByID(ctx, id)
}

// DeleteDocument removes a document and all its chunks.
func (s *KBService) DeleteDocument(ctx context.Context, id string) error {
	// Delete chunks first
	if err := s.repo.DeleteChunksByDocumentID(ctx, id); err != nil {
		return fmt.Errorf("failed to delete chunks: %w", err)
	}

	// Delete the document record
	if err := s.repo.DeleteDocument(ctx, id); err != nil {
		return fmt.Errorf("failed to delete document: %w", err)
	}

	s.log.Infof("KB document deleted: id=%s", id)
	return nil
}

// ListChunks returns chunks for a document.
func (s *KBService) ListChunks(ctx context.Context, documentID string, limit, offset int) ([]models.KBChunk, int64, error) {
	return s.repo.ListChunksByDocumentID(ctx, documentID, limit, offset)
}

// SearchRelevant embeds a query and returns the most similar chunks for a company.
func (s *KBService) SearchRelevant(ctx context.Context, companyID, query string, limit int) ([]models.KBChunk, error) {
	if !s.embedding.Configured() {
		return nil, nil
	}

	queryEmbedding, err := s.embedding.EmbedText(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("failed to embed query: %w", err)
	}

	return s.repo.SearchSimilar(ctx, companyID, queryEmbedding, limit)
}
