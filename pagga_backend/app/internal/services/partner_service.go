package services

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"strings"
	"time"

	"pagga_backend/app/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// PartnerService handles partner operations
type PartnerService struct {
	db *gorm.DB
}

// NewPartnerService creates a new partner service
func NewPartnerService(db *gorm.DB) *PartnerService {
	return &PartnerService{db: db}
}

// CreatePartnerRequest represents partner creation data
type CreatePartnerRequest struct {
	LegalName               string   `json:"legalName"`
	DBA                     string   `json:"dba,omitempty"`
	Industry                string   `json:"industry,omitempty"`
	BusinessType            string   `json:"businessType,omitempty"`
	Website                 string   `json:"website,omitempty"`
	Country                 string   `json:"country,omitempty"`
	State                   string   `json:"state,omitempty"`
	City                    string   `json:"city,omitempty"`
	Address                 string   `json:"address,omitempty"`
	Timezone                string   `json:"timezone,omitempty"`
	FoundedYear             int      `json:"foundedYear,omitempty"`
	CompanySize             string   `json:"companySize,omitempty"`
	RevenueRange            string   `json:"revenueRange,omitempty"`
	FundingStage            string   `json:"fundingStage,omitempty"`
	IsWeb3Native            bool     `json:"isWeb3Native"`
	Blockchains             []string `json:"blockchains,omitempty"`
	PrimaryWallet           string   `json:"primaryWallet,omitempty"`
	AcceptsCrypto           bool     `json:"acceptsCrypto"`
	EmployeeCount           int      `json:"employeeCount,omitempty"`
	Departments             []string `json:"departments,omitempty"`
	PrimaryLanguage         string   `json:"primaryLanguage,omitempty"`
	OperatingHours          string   `json:"operatingHours,omitempty"`
	PrimaryGoal             string   `json:"primaryGoal,omitempty"`
	Challenges              []string `json:"challenges,omitempty"`
	DesiredAgents           []string `json:"desiredAgents,omitempty"`
	BudgetRange             string   `json:"budgetRange,omitempty"`
	PrimaryContactName      string   `json:"primaryContactName,omitempty"`
	PrimaryContactEmail     string   `json:"primaryContactEmail,omitempty"`
	PrimaryContactRole      string   `json:"primaryContactRole,omitempty"`
	SecondaryContact        map[string]interface{} `json:"secondaryContact,omitempty"`
	TaxID                   string   `json:"taxId,omitempty"`
	RegistrationNumber      string   `json:"registrationNumber,omitempty"`
	Licenses                []string `json:"licenses,omitempty"`
	Certifications          []string `json:"certifications,omitempty"`
	ProfileCompletionMethod string   `json:"profileCompletionMethod,omitempty"`
	ProfileData             map[string]interface{} `json:"profileData,omitempty"`
}

// CreatePartner creates a new partner from questionnaire data
func (ps *PartnerService) CreatePartner(userID string, req CreatePartnerRequest) (*models.Partner, error) {
	now := time.Now()

	// Convert []string to JSON for array fields
	blockchainsJSON, _ := json.Marshal(req.Blockchains)
	departmentsJSON, _ := json.Marshal(req.Departments)
	challengesJSON, _ := json.Marshal(req.Challenges)
	desiredAgentsJSON, _ := json.Marshal(req.DesiredAgents)
	licensesJSON, _ := json.Marshal(req.Licenses)
	certificationsJSON, _ := json.Marshal(req.Certifications)

	// Convert int to string for EmployeeCount
	employeeCountStr := ""
	if req.EmployeeCount > 0 {
		employeeCountStr = fmt.Sprintf("%d", req.EmployeeCount)
	}

	partner := &models.Partner{
		ExternalID:              uuid.New().String(),
		UserID:                  userID,
		LegalName:               req.LegalName,
		DBA:                     req.DBA,
		Industry:                req.Industry,
		BusinessType:            req.BusinessType,
		Website:                 req.Website,
		Country:                 req.Country,
		State:                   req.State,
		City:                    req.City,
		Address:                 req.Address,
		Timezone:                req.Timezone,
		FoundedYear:             req.FoundedYear,
		CompanySize:             req.CompanySize,
		RevenueRange:            req.RevenueRange,
		FundingStage:            req.FundingStage,
		IsWeb3Native:            req.IsWeb3Native,
		Blockchains:             blockchainsJSON,
		PrimaryWallet:           req.PrimaryWallet,
		AcceptsCrypto:           req.AcceptsCrypto,
		EmployeeCount:           employeeCountStr,
		Departments:             departmentsJSON,
		PrimaryLanguage:         req.PrimaryLanguage,
		OperatingHours:          req.OperatingHours,
		PrimaryGoal:             req.PrimaryGoal,
		Challenges:              challengesJSON,
		DesiredAgents:           desiredAgentsJSON,
		BudgetRange:             req.BudgetRange,
		PrimaryContactName:      req.PrimaryContactName,
		PrimaryContactEmail:     req.PrimaryContactEmail,
		PrimaryContactRole:      req.PrimaryContactRole,
		SecondaryContact:        req.SecondaryContact,
		TaxID:                   req.TaxID,
		RegistrationNumber:      req.RegistrationNumber,
		Licenses:                licensesJSON,
		Certifications:          certificationsJSON,
		ProfileCompletedAt:      &now,
		ProfileCompletionMethod: req.ProfileCompletionMethod,
		ProfileData:             req.ProfileData,
		Status:                  "active",
		IsVerified:              false,
	}

	if err := ps.db.Create(partner).Error; err != nil {
		return nil, fmt.Errorf("failed to create partner: %w", err)
	}

	return partner, nil
}

// ImportPartnerFromFile creates a partner from uploaded file
func (ps *PartnerService) ImportPartnerFromFile(userID string, file *multipart.FileHeader) (*models.Partner, []string, error) {
	// Open file
	src, err := file.Open()
	if err != nil {
		return nil, nil, fmt.Errorf("failed to open file: %w", err)
	}
	defer src.Close()

	// Read file content
	content, err := io.ReadAll(src)
	if err != nil {
		return nil, nil, fmt.Errorf("failed to read file: %w", err)
	}

	var partnerData map[string]interface{}
	var warnings []string

	// Parse based on file type
	if strings.HasSuffix(file.Filename, ".json") {
		if err := json.Unmarshal(content, &partnerData); err != nil {
			return nil, nil, fmt.Errorf("invalid JSON format: %w", err)
		}
	} else if strings.HasSuffix(file.Filename, ".csv") {
		partnerData, err = ps.parseCSV(content)
		if err != nil {
			return nil, nil, fmt.Errorf("invalid CSV format: %w", err)
		}
	} else {
		return nil, nil, fmt.Errorf("unsupported file format. Use JSON or CSV")
	}

	// Map data to partner model
	// Convert array fields to JSON
	blockchainsArr := ps.getStringArray(partnerData, "blockchains", "chains")
	blockchainsJSON, _ := json.Marshal(blockchainsArr)

	departmentsArr := ps.getStringArray(partnerData, "departments", "depts")
	departmentsJSON, _ := json.Marshal(departmentsArr)

	challengesArr := ps.getStringArray(partnerData, "challenges", "pain_points")
	challengesJSON, _ := json.Marshal(challengesArr)

	desiredAgentsArr := ps.getStringArray(partnerData, "desiredAgents", "agents", "desired_agents")
	desiredAgentsJSON, _ := json.Marshal(desiredAgentsArr)

	licensesArr := ps.getStringArray(partnerData, "licenses")
	licensesJSON, _ := json.Marshal(licensesArr)

	certificationsArr := ps.getStringArray(partnerData, "certifications", "certs")
	certificationsJSON, _ := json.Marshal(certificationsArr)

	// Convert employee count to string
	employeeCountInt := ps.getInt(partnerData, "employeeCount", "employees", "headcount")
	employeeCountStr := ""
	if employeeCountInt > 0 {
		employeeCountStr = fmt.Sprintf("%d", employeeCountInt)
	}

	partner := &models.Partner{
		ExternalID:              uuid.New().String(),
		UserID:                  userID,
		LegalName:               ps.getString(partnerData, "legalName", "companyName", "name", "legal_name"),
		DBA:                     ps.getString(partnerData, "dba", "tradingAs", "doing_business_as"),
		Industry:                ps.getString(partnerData, "industry", "sector"),
		BusinessType:            ps.getString(partnerData, "businessType", "entityType", "business_type", "type"),
		Website:                 ps.getString(partnerData, "website", "url", "web"),
		Country:                 ps.getString(partnerData, "country", "location"),
		State:                   ps.getString(partnerData, "state", "province"),
		City:                    ps.getString(partnerData, "city"),
		Address:                 ps.getString(partnerData, "address", "street"),
		Timezone:                ps.getString(partnerData, "timezone", "tz"),
		FoundedYear:             ps.getInt(partnerData, "foundedYear", "founded", "year_founded"),
		CompanySize:             ps.getString(partnerData, "companySize", "size", "employees"),
		RevenueRange:            ps.getString(partnerData, "revenueRange", "revenue"),
		FundingStage:            ps.getString(partnerData, "fundingStage", "funding"),
		IsWeb3Native:            ps.getBool(partnerData, "isWeb3Native", "web3", "is_web3"),
		Blockchains:             blockchainsJSON,
		PrimaryWallet:           ps.getString(partnerData, "primaryWallet", "wallet"),
		AcceptsCrypto:           ps.getBool(partnerData, "acceptsCrypto", "crypto"),
		EmployeeCount:           employeeCountStr,
		Departments:             departmentsJSON,
		PrimaryLanguage:         ps.getString(partnerData, "primaryLanguage", "language", "lang"),
		OperatingHours:          ps.getString(partnerData, "operatingHours", "hours"),
		PrimaryGoal:             ps.getString(partnerData, "primaryGoal", "goal"),
		Challenges:              challengesJSON,
		DesiredAgents:           desiredAgentsJSON,
		BudgetRange:             ps.getString(partnerData, "budgetRange", "budget"),
		PrimaryContactName:      ps.getString(partnerData, "primaryContactName", "contactName", "contact"),
		PrimaryContactEmail:     ps.getString(partnerData, "primaryContactEmail", "contactEmail", "email"),
		PrimaryContactRole:      ps.getString(partnerData, "primaryContactRole", "contactRole", "role"),
		TaxID:                   ps.getString(partnerData, "taxId", "ein", "tax_id"),
		RegistrationNumber:      ps.getString(partnerData, "registrationNumber", "registration"),
		Licenses:                licensesJSON,
		Certifications:          certificationsJSON,
		ProfileCompletionMethod: "upload",
		ProfileData:             partnerData,
		Status:                  "active",
		IsVerified:              false,
	}

	now := time.Now()
	partner.ProfileCompletedAt = &now

	// Generate warnings for missing critical fields
	if partner.Industry == "" {
		warnings = append(warnings, "Missing field: industry - please update manually")
	}
	if partner.PrimaryContactRole == "" {
		warnings = append(warnings, "Missing field: primaryContactRole - defaulted to 'Other'")
		partner.PrimaryContactRole = "Other"
	}
	if partner.PrimaryLanguage == "" {
		partner.PrimaryLanguage = "en"
	}

	// Create partner
	if err := ps.db.Create(partner).Error; err != nil {
		return nil, nil, fmt.Errorf("failed to create partner: %w", err)
	}

	return partner, warnings, nil
}

// GetPartner retrieves a partner by ID
func (ps *PartnerService) GetPartner(partnerID uint, userID string) (*models.Partner, error) {
	var partner models.Partner

	if err := ps.db.
		Where("id = ? AND user_id = ?", partnerID, userID).
		First(&partner).Error; err != nil {
		return nil, err
	}

	return &partner, nil
}

// GetPartnerPublicByExternalID retrieves a partner by external ID without requiring a userID (used for public invite pages)
func (ps *PartnerService) GetPartnerPublicByExternalID(externalID string) (*models.Partner, error) {
	var partner models.Partner
	if err := ps.db.Where("external_id = ?", externalID).First(&partner).Error; err != nil {
		return nil, err
	}
	return &partner, nil
}

// GetPartnerByExternalID retrieves a partner by external ID
func (ps *PartnerService) GetPartnerByExternalID(externalID string, userID string) (*models.Partner, error) {
	var partner models.Partner

	if err := ps.db.
		Where("external_id = ? AND user_id = ?", externalID, userID).
		First(&partner).Error; err != nil {
		return nil, err
	}

	return &partner, nil
}

// ListPartners returns partners with filters
func (ps *PartnerService) ListPartners(userID string, filters map[string]interface{}, limit, offset int) ([]models.Partner, int64, error) {
	var partners []models.Partner
	var total int64

	baseQuery := ps.db.Model(&models.Partner{}).Where("user_id = ?", userID)

	// Apply filters
	if industry, ok := filters["industry"].(string); ok && industry != "" {
		baseQuery = baseQuery.Where("industry = ?", industry)
	}
	if businessType, ok := filters["businessType"].(string); ok && businessType != "" {
		baseQuery = baseQuery.Where("business_type = ?", businessType)
	}
	if isWeb3Native, ok := filters["isWeb3Native"].(bool); ok {
		baseQuery = baseQuery.Where("is_web3_native = ?", isWeb3Native)
	}
	if status, ok := filters["status"].(string); ok && status != "" {
		baseQuery = baseQuery.Where("status = ?", status)
	}

	// Count total (use a fresh session to avoid statement reuse issues)
	if err := baseQuery.Session(&gorm.Session{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	// Fetch with pagination (fresh session)
	if err := baseQuery.Session(&gorm.Session{}).Limit(limit).Offset(offset).
		Find(&partners).Error; err != nil {
		return nil, 0, err
	}

	return partners, total, nil
}

// UpdatePartner updates partner information
func (ps *PartnerService) UpdatePartner(partnerID uint, userID string, updates map[string]interface{}) (*models.Partner, error) {
	var partner models.Partner

	// Find partner
	if err := ps.db.Where("id = ? AND user_id = ?", partnerID, userID).First(&partner).Error; err != nil {
		return nil, err
	}

	// Update fields
	if err := ps.db.Model(&partner).Updates(updates).Error; err != nil {
		return nil, fmt.Errorf("failed to update partner: %w", err)
	}

	return &partner, nil
}

// DeletePartner soft deletes a partner by numeric ID (kept for compatibility)
func (ps *PartnerService) DeletePartner(partnerID uint, userID string) error {
	result := ps.db.Where("id = ? AND user_id = ?", partnerID, userID).Delete(&models.Partner{})
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("partner not found")
	}
	return nil
}

// UpdatePartnerByExternalID updates partner fields by external_id
func (ps *PartnerService) UpdatePartnerByExternalID(externalID string, userID string, updates map[string]interface{}) (*models.Partner, error) {
	var partner models.Partner
	if err := ps.db.Where("external_id = ? AND user_id = ?", externalID, userID).First(&partner).Error; err != nil {
		return nil, fmt.Errorf("partner not found")
	}
	if err := ps.db.Model(&partner).Updates(updates).Error; err != nil {
		return nil, fmt.Errorf("failed to update partner: %w", err)
	}
	return &partner, nil
}

// UpdatePartnerStatus updates only the status field of a partner by external_id
func (ps *PartnerService) UpdatePartnerStatus(externalID string, status models.PartnerStatus) error {
	result := ps.db.Model(&models.Partner{}).
		Where("external_id = ?", externalID).
		Update("status", status)
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("partner not found")
	}
	return nil
}

// DeletePartnerByExternalID soft deletes a partner by its external_id (UUID string)
func (ps *PartnerService) DeletePartnerByExternalID(externalID, userID string) error {
	result := ps.db.Where("external_id = ? AND user_id = ?", externalID, userID).Delete(&models.Partner{})
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("partner not found")
	}
	return nil
}

// Helper functions for parsing uploaded data

func (ps *PartnerService) parseCSV(content []byte) (map[string]interface{}, error) {
	reader := csv.NewReader(strings.NewReader(string(content)))
	records, err := reader.ReadAll()
	if err != nil {
		return nil, err
	}

	if len(records) < 2 {
		return nil, fmt.Errorf("CSV must have header and at least one data row")
	}

	headers := records[0]
	values := records[1] // Take first data row

	result := make(map[string]interface{})
	for i, header := range headers {
		if i < len(values) {
			result[strings.TrimSpace(header)] = strings.TrimSpace(values[i])
		}
	}

	return result, nil
}

func (ps *PartnerService) getString(data map[string]interface{}, keys ...string) string {
	for _, key := range keys {
		if val, ok := data[key]; ok {
			if str, ok := val.(string); ok && str != "" {
				return str
			}
		}
	}
	return ""
}

func (ps *PartnerService) getInt(data map[string]interface{}, keys ...string) int {
	for _, key := range keys {
		if val, ok := data[key]; ok {
			switch v := val.(type) {
			case int:
				return v
			case float64:
				return int(v)
			case string:
				var num int
				fmt.Sscanf(v, "%d", &num)
				return num
			}
		}
	}
	return 0
}

func (ps *PartnerService) getBool(data map[string]interface{}, keys ...string) bool {
	for _, key := range keys {
		if val, ok := data[key]; ok {
			switch v := val.(type) {
			case bool:
				return v
			case string:
				return v == "true" || v == "1" || v == "yes"
			}
		}
	}
	return false
}

func (ps *PartnerService) getStringArray(data map[string]interface{}, keys ...string) []string {
	for _, key := range keys {
		if val, ok := data[key]; ok {
			switch v := val.(type) {
			case []interface{}:
				result := make([]string, 0, len(v))
				for _, item := range v {
					if str, ok := item.(string); ok {
						result = append(result, str)
					}
				}
				return result
			case []string:
				return v
			case string:
				// Try to parse as comma-separated
				if v != "" {
					parts := strings.Split(v, ",")
					result := make([]string, len(parts))
					for i, p := range parts {
						result[i] = strings.TrimSpace(p)
					}
					return result
				}
			}
		}
	}
	return nil
}
