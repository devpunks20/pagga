package services

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/pkg/logging"
)

var (
	ErrInvalidFileType = errors.New("invalid file type")
	ErrFileTooLarge    = errors.New("file too large")
	ErrUploadFailed    = errors.New("upload failed")
)

// FileStorageService handles file uploads and storage.
type FileStorageService interface {
	UploadContractFile(file multipart.File, header *multipart.FileHeader, contractID string, userID string) (string, error)
	UploadReceiptFile(file multipart.File, header *multipart.FileHeader, reimbursementID string, userID string) (string, error)
	DeleteFile(fileKey string) error
	GetFileURL(fileKey string) string
}

type fileStorageService struct {
	cfg       *config.Config
	log       *logging.Logger
	basePath  string
	baseURL   string
	storageType string // "local", "s3", "gcs"
}

// FileUploadConfig holds configuration for file uploads.
type FileUploadConfig struct {
	MaxSize      int64    // in bytes
	AllowedTypes []string // MIME types or extensions
}

var (
	// ContractFileConfig for contract documents
	ContractFileConfig = FileUploadConfig{
		MaxSize:      50 * 1024 * 1024, // 50MB
		AllowedTypes: []string{".pdf", ".doc", ".docx", ".txt", "application/pdf", "application/msword", "text/plain"},
	}

	// ReceiptFileConfig for receipt uploads
	ReceiptFileConfig = FileUploadConfig{
		MaxSize:      10 * 1024 * 1024, // 10MB
		AllowedTypes: []string{".pdf", ".jpg", ".jpeg", ".png", ".heic", "application/pdf", "image/jpeg", "image/png", "image/heic"},
	}
)

// NewFileStorageService creates a new file storage service.
func NewFileStorageService(cfg *config.Config, log *logging.Logger) FileStorageService {
	// Default to local storage
	basePath := "/app/uploads"
	if envPath := os.Getenv("UPLOADS_PATH"); envPath != "" {
		basePath = envPath
	}

	// Create base directory if it doesn't exist
	os.MkdirAll(basePath, 0755)
	os.MkdirAll(filepath.Join(basePath, "contracts"), 0755)
	os.MkdirAll(filepath.Join(basePath, "receipts"), 0755)

	baseURL := cfg.AppConfig.Api.BaseURL
	if baseURL == "" {
		baseURL = "http://localhost:8006"
	}

	return &fileStorageService{
		cfg:         cfg,
		log:         log,
		basePath:    basePath,
		baseURL:     baseURL,
		storageType: "local", // Can be extended to support S3, GCS
	}
}

// UploadContractFile uploads a contract file.
func (s *fileStorageService) UploadContractFile(file multipart.File, header *multipart.FileHeader, contractID string, userID string) (string, error) {
	return s.uploadFile(file, header, "contracts", contractID, userID, ContractFileConfig)
}

// UploadReceiptFile uploads a receipt file for reimbursements.
func (s *fileStorageService) UploadReceiptFile(file multipart.File, header *multipart.FileHeader, reimbursementID string, userID string) (string, error) {
	return s.uploadFile(file, header, "receipts", reimbursementID, userID, ReceiptFileConfig)
}

// uploadFile is the generic file upload handler.
func (s *fileStorageService) uploadFile(file multipart.File, header *multipart.FileHeader, category string, resourceID string, userID string, config FileUploadConfig) (string, error) {
	// Validate file size
	if header.Size > config.MaxSize {
		return "", ErrFileTooLarge
	}

	// Validate file type
	if !isAllowedFileType(header.Filename, header.Header.Get("Content-Type"), config.AllowedTypes) {
		s.log.Warnf("Invalid file type: filename=%s, content-type=%s", header.Filename, header.Header.Get("Content-Type"))
		return "", ErrInvalidFileType
	}

	// Generate secure filename
	ext := filepath.Ext(header.Filename)
	filename := fmt.Sprintf("%s_%s_%s%s",
		resourceID,
		time.Now().Format("20060102_150405"),
		generateRandomString(8),
		ext)

	// Create directory structure: category/YYYY/MM/
	yearMonth := time.Now().Format("2006/01")
	dirPath := filepath.Join(s.basePath, category, yearMonth)
	if err := os.MkdirAll(dirPath, 0755); err != nil {
		s.log.Errorf("Failed to create directory: %v", err)
		return "", ErrUploadFailed
	}

	// Full file path
	filePath := filepath.Join(dirPath, filename)
	fileKey := filepath.Join(category, yearMonth, filename)

	// Create the file
	dst, err := os.Create(filePath)
	if err != nil {
		s.log.Errorf("Failed to create file: %v", err)
		return "", ErrUploadFailed
	}
	defer dst.Close()

	// Copy the uploaded file to the destination
	if _, err := io.Copy(dst, file); err != nil {
		s.log.Errorf("Failed to copy file: %v", err)
		os.Remove(filePath) // Clean up on error
		return "", ErrUploadFailed
	}

	s.log.Infof("File uploaded successfully: %s (size: %d bytes)", fileKey, header.Size)

	return fileKey, nil
}

// DeleteFile deletes a file from storage.
func (s *fileStorageService) DeleteFile(fileKey string) error {
	filePath := filepath.Join(s.basePath, fileKey)

	// Check if file exists
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		return nil // File doesn't exist, consider it deleted
	}

	if err := os.Remove(filePath); err != nil {
		s.log.Errorf("Failed to delete file %s: %v", fileKey, err)
		return err
	}

	s.log.Infof("File deleted: %s", fileKey)
	return nil
}

// GetFileURL returns the public URL for a file.
func (s *fileStorageService) GetFileURL(fileKey string) string {
	// For local storage, return API endpoint URL
	// For S3/GCS, this would return the signed URL
	return fmt.Sprintf("%s/api/v1/files/%s", s.baseURL, fileKey)
}

// Helper functions

// isAllowedFileType checks if a file type is allowed.
func isAllowedFileType(filename string, contentType string, allowedTypes []string) bool {
	ext := strings.ToLower(filepath.Ext(filename))
	contentType = strings.ToLower(contentType)

	for _, allowed := range allowedTypes {
		allowed = strings.ToLower(allowed)
		// Check by extension
		if strings.HasPrefix(allowed, ".") && ext == allowed {
			return true
		}
		// Check by MIME type
		if !strings.HasPrefix(allowed, ".") && contentType == allowed {
			return true
		}
	}

	return false
}

// generateRandomString generates a cryptographically secure random string.
func generateRandomString(length int) string {
	bytes := make([]byte, length)
	if _, err := rand.Read(bytes); err != nil {
		// Fallback to timestamp if crypto rand fails
		return fmt.Sprintf("%d", time.Now().UnixNano())
	}
	return hex.EncodeToString(bytes)[:length]
}
