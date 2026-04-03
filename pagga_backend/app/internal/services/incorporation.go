package services

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"
)

// IncorporationService handles incorporation document generation and management
type IncorporationService interface {
	CreateIncorporation(ctx context.Context, partnerID string, data *IncorporationData) (*models.Incorporation, error)
	UpdateIncorporation(ctx context.Context, id string, data *UpdateIncorporationData) error
	GetIncorporation(ctx context.Context, id string) (*models.Incorporation, error)
	GetIncorporationByPartner(ctx context.Context, partnerID string) (*models.Incorporation, error)
	SignAndGenerateDocuments(ctx context.Context, id string, signature *SignatureData, ipAddress, userAgent string) (*GeneratedDocumentsResult, error)
	GetDocuments(ctx context.Context, incorporationID string) ([]models.IncorporationDocument, error)
	GetDocument(ctx context.Context, docID string) (*models.IncorporationDocument, error)
	GenerateDocumentPreview(ctx context.Context, incorporationID string, docType string) (string, error)
}

type incorporationService struct {
	storage     *storage.Storage
	log         *logging.Logger
	templateDir string
	storageDir  string
}

// NewIncorporationService creates a new incorporation service
func NewIncorporationService(storage *storage.Storage, log *logging.Logger, templateDir, storageDir string) IncorporationService {
	return &incorporationService{
		storage:     storage,
		log:         log,
		templateDir: templateDir,
		storageDir:  storageDir,
	}
}

// IncorporationData contains all data needed for incorporation
type IncorporationData struct {
	EntityType       string `json:"entityType"`
	StateOfFormation string `json:"stateOfFormation"`
	CompanyName      string `json:"companyName"`
	FiscalYearEnd    string `json:"fiscalYearEnd"`
	AuthorizedShares string `json:"authorizedShares"`
	ParValue         string `json:"parValue"`
	ManagementType   string `json:"managementType"` // LLC only
}

// Director represents a company director (reused from models)
type Director = models.Director

// UpdateIncorporationData contains fields that can be updated
type UpdateIncorporationData struct {
	CurrentStep int `json:"currentStep"`

	// Step 1 fields
	CompanyName      *string `json:"companyName,omitempty"`
	FiscalYearEnd    *string `json:"fiscalYearEnd,omitempty"`
	AuthorizedShares *string `json:"authorizedShares,omitempty"`
	ParValue         *string `json:"parValue,omitempty"`
	ManagementType   *string `json:"managementType,omitempty"`

	// Step 2 fields
	IncorporatorName    *string           `json:"incorporatorName,omitempty"`
	IncorporatorEmail   *string           `json:"incorporatorEmail,omitempty"`
	IncorporatorAddress *string           `json:"incorporatorAddress,omitempty"`
	Directors           *[]models.Director `json:"directors,omitempty"`
	CEOName             *string           `json:"ceoName,omitempty"`
	SecretaryName       *string           `json:"secretaryName,omitempty"`
	TreasurerName       *string           `json:"treasurerName,omitempty"`
}

// SignatureData contains signature information
type SignatureData struct {
	SignatureName  string `json:"signatureName"`
	SignatureImage string `json:"signatureImage"` // base64 encoded image (optional)
	AgreedToTerms  bool   `json:"agreedToTerms"`
}

// GeneratedDocumentsResult contains the result of document generation
type GeneratedDocumentsResult struct {
	IncorporationID string                          `json:"incorporationId"`
	Documents       []models.IncorporationDocument  `json:"documents"`
	Status          string                          `json:"status"`
	Message         string                          `json:"message"`
}

func (s *incorporationService) CreateIncorporation(ctx context.Context, partnerID string, data *IncorporationData) (*models.Incorporation, error) {
	incorporation := &models.Incorporation{
		PartnerID:        partnerID,
		Status:           models.IncorporationStatusDraft,
		CurrentStep:      1,
		EntityType:       models.EntityType(data.EntityType),
		StateOfFormation: models.StateOfFormation(data.StateOfFormation),
		CompanyName:      data.CompanyName,
		FiscalYearEnd:    data.FiscalYearEnd,
		AuthorizedShares: data.AuthorizedShares,
		ParValue:         data.ParValue,
		ManagementType:   data.ManagementType,
		Directors:        []byte("[]"), // Initialize as empty JSON array
	}

	if err := s.storage.Incorporation.Create(ctx, incorporation); err != nil {
		return nil, fmt.Errorf("failed to create incorporation: %w", err)
	}

	// Log action
	s.logAction(ctx, incorporation.ID, "created", map[string]interface{}{
		"entity_type":        data.EntityType,
		"state_of_formation": data.StateOfFormation,
	}, "", "")

	return incorporation, nil
}

func (s *incorporationService) UpdateIncorporation(ctx context.Context, id string, data *UpdateIncorporationData) error {
	incorporation, err := s.storage.Incorporation.GetByID(ctx, id)
	if err != nil {
		return fmt.Errorf("incorporation not found: %w", err)
	}

	// Update current step
	if data.CurrentStep > 0 {
		incorporation.CurrentStep = data.CurrentStep
	}

	// Update Step 1 fields
	if data.CompanyName != nil {
		incorporation.CompanyName = *data.CompanyName
	}
	if data.FiscalYearEnd != nil {
		incorporation.FiscalYearEnd = *data.FiscalYearEnd
	}
	if data.AuthorizedShares != nil {
		incorporation.AuthorizedShares = *data.AuthorizedShares
	}
	if data.ParValue != nil {
		incorporation.ParValue = *data.ParValue
	}
	if data.ManagementType != nil {
		incorporation.ManagementType = *data.ManagementType
	}

	// Update Step 2 fields
	if data.IncorporatorName != nil {
		incorporation.IncorporatorName = *data.IncorporatorName
	}
	if data.IncorporatorEmail != nil {
		incorporation.IncorporatorEmail = *data.IncorporatorEmail
	}
	if data.IncorporatorAddress != nil {
		incorporation.IncorporatorAddress = *data.IncorporatorAddress
	}
	if data.Directors != nil {
		directorsJSON, err := json.Marshal(*data.Directors)
		if err != nil {
			return fmt.Errorf("failed to marshal directors: %w", err)
		}
		incorporation.Directors = directorsJSON
	}
	if data.CEOName != nil {
		incorporation.CEOName = *data.CEOName
	}
	if data.SecretaryName != nil {
		incorporation.SecretaryName = *data.SecretaryName
	}
	if data.TreasurerName != nil {
		incorporation.TreasurerName = *data.TreasurerName
	}

	if err := s.storage.Incorporation.Update(ctx, incorporation); err != nil {
		return fmt.Errorf("failed to update incorporation: %w", err)
	}

	s.logAction(ctx, incorporation.ID, "updated", map[string]interface{}{
		"step": data.CurrentStep,
	}, "", "")

	return nil
}

func (s *incorporationService) GetIncorporation(ctx context.Context, id string) (*models.Incorporation, error) {
	return s.storage.Incorporation.GetByID(ctx, id)
}

func (s *incorporationService) GetIncorporationByPartner(ctx context.Context, partnerID string) (*models.Incorporation, error) {
	return s.storage.Incorporation.GetByPartnerID(ctx, partnerID)
}

func (s *incorporationService) SignAndGenerateDocuments(ctx context.Context, id string, signature *SignatureData, ipAddress, userAgent string) (*GeneratedDocumentsResult, error) {
	incorporation, err := s.storage.Incorporation.GetByID(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("incorporation not found: %w", err)
	}

	if !signature.AgreedToTerms {
		return nil, fmt.Errorf("must agree to terms")
	}

	// Update incorporation with signature
	now := time.Now()
	incorporation.SignatureName = signature.SignatureName
	incorporation.SignedAt = &now
	incorporation.SignerIP = ipAddress
	incorporation.Status = models.IncorporationStatusSigned

	// Save signature image if provided
	if signature.SignatureImage != "" {
		// TODO: Save signature image to storage and set SignatureImageURL
		// For now, just note it was provided
		s.log.Infof("Signature image provided for incorporation %s", id)
	}

	if err := s.storage.Incorporation.Update(ctx, incorporation); err != nil {
		return nil, fmt.Errorf("failed to update incorporation: %w", err)
	}

	// Generate documents
	documents, err := s.generateDocuments(ctx, incorporation)
	if err != nil {
		return nil, fmt.Errorf("failed to generate documents: %w", err)
	}

	// Log signature action
	s.logAction(ctx, incorporation.ID, "signed", map[string]interface{}{
		"signer_name": signature.SignatureName,
		"documents_generated": len(documents),
	}, ipAddress, userAgent)

	return &GeneratedDocumentsResult{
		IncorporationID: incorporation.ID,
		Documents:       documents,
		Status:          string(incorporation.Status),
		Message:         "Documents generated successfully",
	}, nil
}

func (s *incorporationService) generateDocuments(ctx context.Context, incorporation *models.Incorporation) ([]models.IncorporationDocument, error) {
	// Build variable map
	vars := s.buildVariableMap(incorporation)

	// Define templates based on entity type and state
	templates := s.getTemplateList(incorporation.StateOfFormation, incorporation.EntityType)

	var generatedDocs []models.IncorporationDocument

	for _, tmpl := range templates {
		templatePath := filepath.Join(s.templateDir, string(incorporation.StateOfFormation), tmpl.Filename)

		// Check if template exists
		if _, err := os.Stat(templatePath); os.IsNotExist(err) {
			s.log.Warnf("Template not found: %s, skipping", templatePath)
			continue
		}

		output, err := s.processTemplate(templatePath, vars)
		if err != nil {
			s.log.Errorf("Failed to process template %s: %v", tmpl.Name, err)
			continue
		}

		// Save to partner's storage directory
		storageDir := filepath.Join(s.storageDir, incorporation.PartnerID, "incorporations", incorporation.ID)
		if err := os.MkdirAll(storageDir, 0755); err != nil {
			return nil, fmt.Errorf("failed to create storage directory: %w", err)
		}

		outputPath := filepath.Join(storageDir, tmpl.Filename)
		if err := os.WriteFile(outputPath, output, 0644); err != nil {
			return nil, fmt.Errorf("failed to write document: %w", err)
		}

		// Create document record
		doc := models.IncorporationDocument{
			IncorporationID: incorporation.ID,
			Name:            tmpl.Name,
			Filename:        tmpl.Filename,
			StoragePath:     outputPath,
			FileSize:        len(output),
			PageCount:       tmpl.Pages,
			Signed:          true,
			SignedAt:        incorporation.SignedAt,
		}

		if err := s.storage.Incorporation.CreateDocument(ctx, &doc); err != nil {
			return nil, fmt.Errorf("failed to create document record: %w", err)
		}

		generatedDocs = append(generatedDocs, doc)
	}

	return generatedDocs, nil
}

type templateInfo struct {
	Name     string
	Filename string
	Pages    int
}

func (s *incorporationService) getTemplateList(state models.StateOfFormation, entityType models.EntityType) []templateInfo {
	if state == models.StateDelaware && (entityType == models.EntityTypeCCorp || entityType == models.EntityTypeSCorp) {
		return []templateInfo{
			{Name: "Certificate of Incorporation", Filename: "01_certificate_of_incorporation.docx", Pages: 3},
			{Name: "Bylaws", Filename: "02_bylaws_v2.docx", Pages: 8},
			{Name: "Incorporator Consent", Filename: "03_incorporator_consent.docx", Pages: 4},
			{Name: "SS-4 EIN Application Guide", Filename: "04_ss4_ein_form.docx", Pages: 4},
		}
	}

	// Default/fallback (could add Wyoming LLC templates later)
	return []templateInfo{
		{Name: "Formation Documents", Filename: "formation_package.docx", Pages: 10},
	}
}

func (s *incorporationService) processTemplate(templatePath string, vars map[string]string) ([]byte, error) {
	templateData, err := os.ReadFile(templatePath)
	if err != nil {
		return nil, fmt.Errorf("read template: %w", err)
	}

	reader, err := zip.NewReader(bytes.NewReader(templateData), int64(len(templateData)))
	if err != nil {
		return nil, fmt.Errorf("open zip: %w", err)
	}

	var buf bytes.Buffer
	writer := zip.NewWriter(&buf)

	for _, file := range reader.File {
		rc, err := file.Open()
		if err != nil {
			return nil, err
		}

		content, err := io.ReadAll(rc)
		rc.Close()
		if err != nil {
			return nil, err
		}

		// Replace variables in XML files
		if strings.HasSuffix(file.Name, ".xml") || strings.HasSuffix(file.Name, ".xml.rels") {
			contentStr := string(content)
			for key, value := range vars {
				contentStr = strings.ReplaceAll(contentStr, key, escapeXML(value))
			}
			content = []byte(contentStr)
		}

		w, err := writer.CreateHeader(&file.FileHeader)
		if err != nil {
			return nil, err
		}

		if _, err := w.Write(content); err != nil {
			return nil, err
		}
	}

	if err := writer.Close(); err != nil {
		return nil, err
	}

	return buf.Bytes(), nil
}

func (s *incorporationService) buildVariableMap(inc *models.Incorporation) map[string]string {
	// Parse directors from JSON for building director list
	var directors []models.Director
	if err := json.Unmarshal(inc.Directors, &directors); err != nil {
		directors = []models.Director{}
	}

	// Build director names list for consent document
	directorNames := ""
	for i, d := range directors {
		if i > 0 {
			directorNames += "\n"
		}
		directorNames += d.Name
	}

	// Signature date (use signed_at if available, otherwise current date)
	signatureDate := time.Now().Format("January 2, 2006")
	if inc.SignedAt != nil {
		signatureDate = inc.SignedAt.Format("January 2, 2006")
	}

	vars := map[string]string{
		"{{COMPANY_NAME}}":             inc.CompanyName,
		"{{FILING_DATE}}":              time.Now().Format("January 2, 2006"),
		"{{AUTHORIZED_SHARES}}":        inc.AuthorizedShares,
		"{{PAR_VALUE}}":                inc.ParValue,
		"{{FISCAL_YEAR_END}}":          inc.FiscalYearEnd,
		"{{INCORPORATOR_NAME}}":        inc.IncorporatorName,
		"{{INCORPORATOR_EMAIL}}":       inc.IncorporatorEmail,
		"{{INCORPORATOR_ADDRESS}}":     inc.IncorporatorAddress,
		"{{CEO_NAME}}":                 inc.CEOName,
		"{{SECRETARY_NAME}}":           inc.SecretaryName,
		"{{TREASURER_NAME}}":           inc.TreasurerName,
		"{{REGISTERED_AGENT_NAME}}":    "Pagga Registered Agent LLC",
		"{{REGISTERED_AGENT_ADDRESS}}": "1209 Orange Street, Wilmington, DE 19801",
		"{{BUSINESS_ADDRESS}}":         inc.IncorporatorAddress, // Use incorporator address as default business address
		"{{DIRECTOR_NAMES}}":           directorNames,
		"{{SIGNATURE_NAME}}":           inc.SignatureName,
		"{{SIGNATURE_DATE}}":           signatureDate,
		"{{RESPONSIBLE_PARTY_NAME}}":   inc.CEOName,
		"{{RESPONSIBLE_PARTY_TITLE}}":  "CEO",
		"{{SSN_OR_ITIN}}":              "To be provided at filing",
	}

	// Add individual director variables for numbered placeholders
	for i, d := range directors {
		idx := i + 1
		vars[fmt.Sprintf("{{DIRECTOR_%d_NAME}}", idx)] = d.Name
		vars[fmt.Sprintf("{{DIRECTOR_%d_ADDRESS}}", idx)] = d.Address
	}

	// Clear unmapped director slots
	for i := len(directors) + 1; i <= 5; i++ {
		vars[fmt.Sprintf("{{DIRECTOR_%d_NAME}}", i)] = ""
		vars[fmt.Sprintf("{{DIRECTOR_%d_ADDRESS}}", i)] = ""
	}

	return vars
}

func escapeXML(s string) string {
	s = strings.ReplaceAll(s, "&", "&amp;")
	s = strings.ReplaceAll(s, "<", "&lt;")
	s = strings.ReplaceAll(s, ">", "&gt;")
	s = strings.ReplaceAll(s, "\"", "&quot;")
	s = strings.ReplaceAll(s, "'", "&apos;")
	return s
}

func (s *incorporationService) GetDocuments(ctx context.Context, incorporationID string) ([]models.IncorporationDocument, error) {
	return s.storage.Incorporation.GetDocuments(ctx, incorporationID)
}

func (s *incorporationService) GetDocument(ctx context.Context, docID string) (*models.IncorporationDocument, error) {
	return s.storage.Incorporation.GetDocument(ctx, docID)
}

func (s *incorporationService) GenerateDocumentPreview(ctx context.Context, incorporationID string, docType string) (string, error) {
	incorporation, err := s.storage.Incorporation.GetByID(ctx, incorporationID)
	if err != nil {
		return "", fmt.Errorf("incorporation not found: %w", err)
	}

	// Build variable map
	vars := s.buildVariableMap(incorporation)

	// Generate HTML preview based on document type
	// For MVP, we'll return a simple HTML representation
	html := s.generateHTMLPreview(docType, vars)

	return html, nil
}

func (s *incorporationService) generateHTMLPreview(docType string, vars map[string]string) string {
	// Simple HTML preview generation
	// In production, this would be more sophisticated
	switch docType {
	case "certificate":
		return s.generateCertificatePreview(vars)
	case "bylaws":
		return s.generateBylawsPreview(vars)
	case "board_consent":
		return s.generateBoardConsentPreview(vars)
	case "ss4":
		return s.generateSS4Preview(vars)
	default:
		return "<p>Preview not available</p>"
	}
}

func (s *incorporationService) generateCertificatePreview(vars map[string]string) string {
	// Simple HTML preview of Certificate of Incorporation
	return fmt.Sprintf(`
		<div class="document-preview">
			<h1>Certificate of Incorporation</h1>
			<h2>of</h2>
			<h2>%s</h2>
			<p><strong>First:</strong> The name of this Corporation is %s</p>
			<p><strong>Second:</strong> The address of the registered office of the Corporation in the State of Delaware is %s</p>
			<p><strong>Third:</strong> The nature of the business to be conducted is to engage in any lawful act or activity.</p>
			<p><strong>Fourth:</strong> The total number of shares of stock which the Corporation shall have authority to issue is %s shares of Common Stock, par value %s per share.</p>
			<p><strong>Fifth:</strong> The name and mailing address of the incorporator is:</p>
			<p>%s<br/>%s</p>
			<p>Dated: %s</p>
		</div>
	`, vars["{{COMPANY_NAME}}"], vars["{{COMPANY_NAME}}"], vars["{{REGISTERED_AGENT_ADDRESS}}"],
		vars["{{AUTHORIZED_SHARES}}"], vars["{{PAR_VALUE}}"],
		vars["{{INCORPORATOR_NAME}}"], vars["{{INCORPORATOR_ADDRESS}}"], vars["{{FILING_DATE}}"])
}

func (s *incorporationService) generateBylawsPreview(vars map[string]string) string {
	return fmt.Sprintf(`
		<div class="document-preview">
			<h1>Bylaws</h1>
			<h2>of</h2>
			<h2>%s</h2>
			<h3>Article I - Offices</h3>
			<p>The registered office shall be at %s</p>
			<h3>Article II - Stockholders</h3>
			<p>Meetings of stockholders shall be held at the principal office...</p>
			<h3>Article III - Board of Directors</h3>
			<p>The business shall be managed by the Board of Directors...</p>
		</div>
	`, vars["{{COMPANY_NAME}}"], vars["{{REGISTERED_AGENT_ADDRESS}}"])
}

func (s *incorporationService) generateBoardConsentPreview(vars map[string]string) string {
	return fmt.Sprintf(`
		<div class="document-preview">
			<h1>Unanimous Written Consent</h1>
			<h2>of the Board of Directors</h2>
			<h2>of</h2>
			<h2>%s</h2>
			<p>The undersigned, being all of the directors of the Corporation, hereby consent to the following resolutions:</p>
			<p><strong>Officers:</strong> The following persons are appointed as officers:</p>
			<ul>
				<li>Chief Executive Officer: %s</li>
				<li>Secretary: %s</li>
				<li>Treasurer: %s</li>
			</ul>
			<p>Dated: %s</p>
		</div>
	`, vars["{{COMPANY_NAME}}"], vars["{{CEO_NAME}}"], vars["{{SECRETARY_NAME}}"],
		vars["{{TREASURER_NAME}}"], vars["{{FILING_DATE}}"])
}

func (s *incorporationService) generateSS4Preview(vars map[string]string) string {
	return fmt.Sprintf(`
		<div class="document-preview">
			<h1>Form SS-4</h1>
			<h2>Application for Employer Identification Number</h2>
			<p><strong>Legal name of entity:</strong> %s</p>
			<p><strong>Responsible party:</strong> %s, %s</p>
			<p><strong>Address:</strong> %s</p>
			<p>This form should be filed with the IRS to obtain an EIN.</p>
		</div>
	`, vars["{{COMPANY_NAME}}"], vars["{{RESPONSIBLE_PARTY_NAME}}"],
		vars["{{RESPONSIBLE_PARTY_TITLE}}"], vars["{{REGISTERED_AGENT_ADDRESS}}"])
}

func (s *incorporationService) logAction(ctx context.Context, incorporationID, action string, details map[string]interface{}, ipAddress, userAgent string) {
	detailsJSON, _ := json.Marshal(details)
	log := &models.IncorporationAuditLog{
		IncorporationID: incorporationID,
		Action:          action,
		Details:         detailsJSON,
		IPAddress:       ipAddress,
		UserAgent:       userAgent,
	}
	_ = s.storage.Incorporation.LogAction(ctx, log)
}
