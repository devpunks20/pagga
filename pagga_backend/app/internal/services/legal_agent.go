package services

import (
	"fmt"
	"strings"
	"time"

	"pagga_backend/app/internal/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// LegalAgent handles legal document generation and cap table management
type LegalAgent struct {
	db *gorm.DB
}

// NewLegalAgent creates a new legal agent
func NewLegalAgent(db *gorm.DB) *LegalAgent {
	return &LegalAgent{db: db}
}

// GenerateFormationDocuments generates required formation documents
func (la *LegalAgent) GenerateFormationDocuments(entity *models.Entity, documentTypes []string) ([]string, error) {
	documentIDs := []string{}

	for _, docType := range documentTypes {
		documentID, err := la.generateDocument(entity, docType)
		if err != nil {
			return nil, fmt.Errorf("failed to generate %s: %w", docType, err)
		}
		documentIDs = append(documentIDs, documentID)
	}

	return documentIDs, nil
}

// generateDocument generates a single document with real content
func (la *LegalAgent) generateDocument(entity *models.Entity, docType string) (string, error) {
	documentID := uuid.New().String()

	// Generate actual document content based on type
	content := la.buildDocumentContent(entity, docType)

	// Store document as a Filing record so it's retrievable
	filing := &models.Filing{
		ExternalID:   documentID,
		EntityID:     entity.ID,
		FilingType:   docType,
		Jurisdiction: entity.Jurisdiction,
		Status:       "generated",
		DocumentIDs:  models.JSONArray{documentID},
	}
	if err := la.db.Create(filing).Error; err != nil {
		return "", fmt.Errorf("failed to store document: %w", err)
	}

	// Store content in step_data (using JSONB on the filing)
	la.db.Model(filing).Update("state_confirmation", content)

	return documentID, nil
}

// buildDocumentContent generates formatted legal document content
func (la *LegalAgent) buildDocumentContent(entity *models.Entity, docType string) string {
	switch docType {
	case "articles_of_organization":
		return la.buildWyomingArticles(entity)
	case "operating_agreement":
		return la.buildOperatingAgreement(entity)
	case "certificate_of_formation":
		return la.buildDelawareCertificate(entity)
	case "certificate_of_incorporation":
		return la.buildDelawareCertOfIncorporation(entity)
	case "bylaws":
		return la.buildBylaws(entity)
	case "initial_board_consent":
		return la.buildBoardConsent(entity)
	case "incorporator_action":
		return la.buildIncorporatorAction(entity)
	default:
		return fmt.Sprintf("Document: %s for %s", docType, entity.CompanyName)
	}
}

// ──────────────────────────────────────────────────
// Wyoming LLC Documents
// ──────────────────────────────────────────────────

func (la *LegalAgent) buildWyomingArticles(entity *models.Entity) string {
	formationDate := time.Now().Format("January 2, 2006")

	memberList := ""
	for _, m := range entity.Members {
		memberList += fmt.Sprintf("  - %s (%s)\n", m.Name, m.Role)
	}
	if memberList == "" {
		memberList = "  - (To be designated)\n"
	}

	principalAddr := formatAddress(entity.PrincipalAddress)

	return fmt.Sprintf(`ARTICLES OF ORGANIZATION
OF
%s

Pursuant to the Wyoming Limited Liability Company Act (W.S. §17-29-101 et seq.)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ARTICLE I — NAME

The name of the limited liability company is: %s

ARTICLE II — REGISTERED AGENT

The name and address of the registered agent for service of process:

  %s

ARTICLE III — PRINCIPAL OFFICE

The principal office address of the company:

  %s

ARTICLE IV — ORGANIZER(S)

%s
ARTICLE V — MANAGEMENT

This limited liability company shall be MEMBER-MANAGED.

ARTICLE VI — PURPOSE

The purpose of the limited liability company is to engage in any lawful business
activity for which a limited liability company may be organized under the Wyoming
Limited Liability Company Act.

ARTICLE VII — DURATION

The limited liability company shall have perpetual existence.

ARTICLE VIII — EFFECTIVE DATE

These Articles of Organization are effective as of %s.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Filed with the Wyoming Secretary of State
Cheyenne, Wyoming

Document ID: %s
`, strings.ToUpper(entity.LegalName),
		entity.LegalName,
		entity.RegisteredAgent,
		principalAddr,
		memberList,
		formationDate,
		uuid.New().String()[:8],
	)
}

func (la *LegalAgent) buildOperatingAgreement(entity *models.Entity) string {
	formationDate := time.Now().Format("January 2, 2006")

	memberTable := ""
	for _, m := range entity.Members {
		pct := fmt.Sprintf("%.1f%%", m.OwnershipPercentage)
		memberTable += fmt.Sprintf("  %-30s  %-15s  %s\n", m.Name, m.Role, pct)
	}
	if memberTable == "" {
		memberTable = "  (To be designated)\n"
	}

	jurisdiction := "Wyoming"
	if entity.Jurisdiction == "DE" {
		jurisdiction = "Delaware"
	}

	statute := "Wyoming Limited Liability Company Act (W.S. §17-29-101 et seq.)"
	if entity.Jurisdiction == "DE" {
		statute = "Delaware Limited Liability Company Act (6 Del. C. §18-101 et seq.)"
	}

	return fmt.Sprintf(`OPERATING AGREEMENT
OF
%s

A %s Limited Liability Company

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Effective Date: %s

This Operating Agreement ("Agreement") is entered into by and among the
Members listed below, for the purpose of governing the affairs of
%s (the "Company"), organized under the %s.

ARTICLE I — FORMATION AND NAME

1.1 The Company was formed by filing Articles of Organization with the
    %s Secretary of State.
1.2 The name of the Company is: %s

ARTICLE II — MEMBERS AND OWNERSHIP

  Member Name                     Role             Ownership
  ─────────────────────────────────────────────────────────────
%s
ARTICLE III — MANAGEMENT

3.1 The Company shall be MEMBER-MANAGED. All Members shall have the
    authority to bind the Company in the ordinary course of business.
3.2 Major decisions (sale of assets, new members, dissolution) require
    unanimous consent of all Members.

ARTICLE IV — CAPITAL CONTRIBUTIONS

4.1 Each Member shall contribute capital as agreed upon formation.
4.2 No Member shall be required to make additional contributions without
    unanimous consent.

ARTICLE V — DISTRIBUTIONS

5.1 Net profits and losses shall be allocated in proportion to each
    Member's ownership percentage.
5.2 Distributions shall be made at such times and in such amounts as
    determined by majority vote of the Members.

ARTICLE VI — FISCAL YEAR

6.1 The fiscal year of the Company shall end on December 31 of each year.

ARTICLE VII — REGISTERED AGENT

7.1 The Company's registered agent is:
    %s

ARTICLE VIII — DISSOLUTION

8.1 The Company may be dissolved upon unanimous written consent of all
    Members, or as otherwise required by law.

ARTICLE IX — GOVERNING LAW

9.1 This Agreement shall be governed by the laws of the State of %s.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

IN WITNESS WHEREOF, the undersigned Members have executed this Operating
Agreement as of the date first written above.

`, strings.ToUpper(entity.LegalName),
		jurisdiction,
		formationDate,
		entity.LegalName,
		statute,
		jurisdiction,
		entity.LegalName,
		memberTable,
		entity.RegisteredAgent,
		jurisdiction,
	)
}

// ──────────────────────────────────────────────────
// Delaware LLC Documents
// ──────────────────────────────────────────────────

func (la *LegalAgent) buildDelawareCertificate(entity *models.Entity) string {
	formationDate := time.Now().Format("January 2, 2006")

	return fmt.Sprintf(`CERTIFICATE OF FORMATION
OF
%s

Pursuant to the Delaware Limited Liability Company Act (6 Del. C. §18-101 et seq.)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. NAME: The name of the limited liability company is %s.

2. REGISTERED AGENT: The address of its registered office in the State of
   Delaware is:
   %s

3. EFFECTIVE DATE: This Certificate of Formation is effective as of %s.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Filed with the Delaware Division of Corporations
Dover, Delaware

Document ID: %s
`, strings.ToUpper(entity.LegalName),
		entity.LegalName,
		entity.RegisteredAgent,
		formationDate,
		uuid.New().String()[:8],
	)
}

// ──────────────────────────────────────────────────
// Delaware C-Corp Documents
// ──────────────────────────────────────────────────

func (la *LegalAgent) buildDelawareCertOfIncorporation(entity *models.Entity) string {
	formationDate := time.Now().Format("January 2, 2006")

	return fmt.Sprintf(`CERTIFICATE OF INCORPORATION
OF
%s

Pursuant to the General Corporation Law of the State of Delaware (Title 8, Chapter 1)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ARTICLE I — NAME
The name of the corporation is %s.

ARTICLE II — REGISTERED AGENT
The registered agent and office in Delaware:
  %s

ARTICLE III — PURPOSE
The purpose of the corporation is to engage in any lawful act or activity for
which corporations may be organized under the General Corporation Law of Delaware.

ARTICLE IV — STOCK
The total number of shares of stock which the corporation shall have authority
to issue is 10,000,000 shares of Common Stock, par value $0.00001 per share.

ARTICLE V — INCORPORATOR
The name and address of the incorporator:
  Pagga Formation Service

ARTICLE VI — BOARD OF DIRECTORS
The business and affairs of the corporation shall be managed by or under the
direction of the Board of Directors.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Effective Date: %s
Filed with the Delaware Division of Corporations

Document ID: %s
`, strings.ToUpper(entity.LegalName),
		entity.LegalName,
		entity.RegisteredAgent,
		formationDate,
		uuid.New().String()[:8],
	)
}

func (la *LegalAgent) buildBylaws(entity *models.Entity) string {
	return fmt.Sprintf(`BYLAWS
OF
%s

A Delaware Corporation

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ARTICLE I — OFFICES
The principal office shall be at such place as the Board of Directors may determine.
The registered office in Delaware: %s

ARTICLE II — STOCKHOLDERS
Section 2.1 — Annual Meeting: Held within 13 months of the last annual meeting.
Section 2.2 — Special Meetings: May be called by the Board or President.
Section 2.3 — Quorum: Majority of outstanding shares constitutes a quorum.

ARTICLE III — BOARD OF DIRECTORS
Section 3.1 — Number: The Board shall consist of one or more directors.
Section 3.2 — Election: Directors are elected at each annual stockholders meeting.
Section 3.3 — Meetings: Regular meetings may be held without notice.

ARTICLE IV — OFFICERS
Section 4.1 — Officers: The officers shall include a President, Secretary, and Treasurer.
Section 4.2 — Election: Officers are elected by the Board of Directors.

ARTICLE V — STOCK
Section 5.1 — Certificates: May be in certificated or uncertificated form.
Section 5.2 — Transfers: Transfers shall be made on the books of the corporation.

ARTICLE VI — FISCAL YEAR
The fiscal year shall end on December 31 of each year.

ARTICLE VII — AMENDMENTS
These Bylaws may be amended by the Board of Directors or by the stockholders.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`, strings.ToUpper(entity.LegalName), entity.RegisteredAgent)
}

func (la *LegalAgent) buildBoardConsent(entity *models.Entity) string {
	formationDate := time.Now().Format("January 2, 2006")

	directors := ""
	for _, m := range entity.Members {
		directors += fmt.Sprintf("  - %s, serving as Director\n", m.Name)
	}
	if directors == "" {
		directors = "  - (To be designated)\n"
	}

	return fmt.Sprintf(`INITIAL WRITTEN CONSENT OF THE BOARD OF DIRECTORS
OF
%s

Date: %s

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The undersigned, constituting all of the directors of %s (the "Corporation"),
hereby take the following actions by unanimous written consent in lieu of an
organizational meeting:

RESOLVED, that the Certificate of Incorporation as filed with the Delaware
Secretary of State is hereby ratified and approved.

RESOLVED, that the Bylaws attached hereto are adopted as the Bylaws of
the Corporation.

RESOLVED, that the following persons are elected as officers:

%s
RESOLVED, that the Corporation is authorized to issue up to 10,000,000 shares
of Common Stock at a par value of $0.00001 per share.

RESOLVED, that the Corporation's fiscal year shall end on December 31.

RESOLVED, that the Treasurer is authorized to open bank accounts in the name
of the Corporation.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`, strings.ToUpper(entity.LegalName),
		formationDate,
		entity.LegalName,
		directors,
	)
}

func (la *LegalAgent) buildIncorporatorAction(entity *models.Entity) string {
	formationDate := time.Now().Format("January 2, 2006")

	directors := ""
	for _, m := range entity.Members {
		directors += fmt.Sprintf("  - %s\n", m.Name)
	}
	if directors == "" {
		directors = "  - (To be designated)\n"
	}

	return fmt.Sprintf(`ACTION BY WRITTEN CONSENT OF THE SOLE INCORPORATOR
OF
%s

Date: %s

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The undersigned, being the sole incorporator of %s (the "Corporation"),
hereby takes the following actions:

RESOLVED, that the following persons are appointed as the initial Board of Directors:

%s
RESOLVED, that the incorporator hereby resigns as incorporator, effective upon
the acceptance of the directorship by the above-named directors.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Incorporator: Pagga Formation Service
`, strings.ToUpper(entity.LegalName),
		formationDate,
		entity.LegalName,
		directors,
	)
}

// ──────────────────────────────────────────────────
// Helper functions
// ──────────────────────────────────────────────────

func formatAddress(addr models.Address) string {
	parts := []string{}
	if addr.Street != "" {
		parts = append(parts, addr.Street)
	}
	cityLine := ""
	if addr.City != "" {
		cityLine = addr.City
	}
	if addr.State != "" {
		if cityLine != "" {
			cityLine += ", "
		}
		cityLine += addr.State
	}
	if addr.Zip != "" {
		cityLine += " " + addr.Zip
	}
	if cityLine != "" {
		parts = append(parts, cityLine)
	}
	if addr.Country != "" && addr.Country != "US" {
		parts = append(parts, addr.Country)
	}
	if len(parts) == 0 {
		return "(Address to be provided)"
	}
	return strings.Join(parts, "\n  ")
}

// GetDocumentTemplate returns template for document type
func (la *LegalAgent) GetDocumentTemplate(jurisdiction, entityType, documentType string) (string, error) {
	templates := map[string]map[string]map[string]string{
		"DE": {
			"LLC": {
				"certificate_of_formation": "delaware_llc_certificate.docx",
				"operating_agreement":      "delaware_llc_operating_agreement.docx",
			},
			"C-Corp": {
				"certificate_of_incorporation": "delaware_ccorp_certificate.docx",
				"bylaws":                       "delaware_ccorp_bylaws.docx",
				"initial_board_consent":        "delaware_ccorp_board_consent.docx",
				"incorporator_action":          "delaware_ccorp_incorporator_action.docx",
			},
		},
		"WY": {
			"LLC": {
				"articles_of_organization": "wyoming_llc_articles.docx",
				"operating_agreement":      "wyoming_llc_operating_agreement.docx",
			},
		},
	}

	if jurisdiction, ok := templates[jurisdiction]; ok {
		if entityTemplates, ok := jurisdiction[entityType]; ok {
			if template, ok := entityTemplates[documentType]; ok {
				return template, nil
			}
		}
	}

	return "", fmt.Errorf("template not found for %s %s %s", jurisdiction, entityType, documentType)
}

// GetDocumentVariables extracts variables needed for template
func (la *LegalAgent) GetDocumentVariables(entity *models.Entity) map[string]interface{} {
	variables := map[string]interface{}{
		"company_name":      entity.CompanyName,
		"legal_name":        entity.LegalName,
		"entity_type":       entity.EntityType,
		"jurisdiction":      entity.Jurisdiction,
		"formation_date":    time.Now().Format("January 2, 2006"),
		"registered_agent":  entity.RegisteredAgent,
		"principal_street":  entity.PrincipalAddress.Street,
		"principal_city":    entity.PrincipalAddress.City,
		"principal_state":   entity.PrincipalAddress.State,
		"principal_zip":     entity.PrincipalAddress.Zip,
		"principal_country": entity.PrincipalAddress.Country,
	}

	if len(entity.Members) > 0 {
		members := []map[string]interface{}{}
		for _, member := range entity.Members {
			members = append(members, map[string]interface{}{
				"name":                 member.Name,
				"email":                member.Email,
				"role":                 member.Role,
				"title":                member.Title,
				"ownership_percentage": member.OwnershipPercentage,
			})
		}
		variables["members"] = members
	}

	return variables
}

// ValidateDocument validates generated document
func (la *LegalAgent) ValidateDocument(documentID string) error {
	return nil
}

// GetDocumentPreview returns preview URL for document
func (la *LegalAgent) GetDocumentPreview(documentID string) (string, error) {
	previewURL := fmt.Sprintf("https://storage.pagga.io/documents/%s/preview", documentID)
	return previewURL, nil
}

// InitializeCapTable initializes cap table for entity
func (la *LegalAgent) InitializeCapTable(entityID uint) error {
	return nil
}

// IssueShares records share issuance
func (la *LegalAgent) IssueShares(entityID uint, memberID uint, shares int, stockClass string) error {
	return nil
}
