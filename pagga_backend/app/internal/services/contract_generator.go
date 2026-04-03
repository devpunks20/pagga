package services

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"
)

// ContractGeneratorService generates contract content from templates using Claude AI
type ContractGeneratorService struct {
	cfg    *config.Config
	log    *logging.Logger
	client *http.Client
}

// NewContractGeneratorService creates a new contract generator
func NewContractGeneratorService(cfg *config.Config, log *logging.Logger) *ContractGeneratorService {
	return &ContractGeneratorService{
		cfg: cfg,
		log: log,
		client: &http.Client{
			Timeout: 90 * time.Second, // Longer timeout for contract generation
		},
	}
}

// ContractGenerationResult represents the result of async contract generation
type ContractGenerationResult struct {
	Content       map[string]interface{}
	Warnings      []string
	TokensUsed    int
	GeneratedAt   time.Time
	ReviewRequired bool
}

// GenerateContract creates contract content from template and parameters using Claude AI
func (s *ContractGeneratorService) GenerateContract(
	template *models.Template,
	parameters map[string]interface{},
	parties []*models.ContractParty,
) (map[string]interface{}, error) {
	ctx := context.Background()

	// Check if Claude API is configured
	if s.cfg.AppConfig.Claude.APIKey == "" {
		s.log.Warnf("Claude API key not configured, falling back to template generation")
		return s.generateWithTemplates(template, parameters, parties)
	}

	// Try Claude generation with retry logic
	maxRetries := 2
	var lastErr error

	for attempt := 0; attempt <= maxRetries; attempt++ {
		if attempt > 0 {
			s.log.Infof("Retry attempt %d/%d for contract generation", attempt, maxRetries)
			time.Sleep(time.Duration(attempt) * 2 * time.Second) // Exponential backoff
		}

		content, err := s.generateWithClaude(ctx, template, parameters, parties)
		if err == nil {
			return content, nil
		}
		lastErr = err
		s.log.Warnf("Claude generation attempt %d failed: %v", attempt+1, err)
	}

	// Fallback to template-based generation if Claude fails
	s.log.Errorf("All Claude generation attempts failed, falling back to templates: %v", lastErr)
	return s.generateWithTemplates(template, parameters, parties)
}

// generateWithClaude uses Claude API to generate contract
func (s *ContractGeneratorService) generateWithClaude(
	ctx context.Context,
	template *models.Template,
	parameters map[string]interface{},
	parties []*models.ContractParty,
) (map[string]interface{}, error) {

	// Build the prompt
	userPrompt := s.buildContractPrompt(template, parameters, parties)
	systemPrompt := s.buildSystemPrompt(template)

	// Call Claude API with structured output
	claudeReq := map[string]interface{}{
		"model":      s.cfg.AppConfig.Claude.Model,
		"max_tokens": 8000,
		"temperature": 0.3, // Low temperature for consistency
		"messages": []map[string]interface{}{
			{
				"role":    "user",
				"content": userPrompt,
			},
		},
		"system": systemPrompt,
	}

	jsonData, err := json.Marshal(claudeReq)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal Claude request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, "POST", "https://api.anthropic.com/v1/messages", bytes.NewBuffer(jsonData))
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", s.cfg.AppConfig.Claude.APIKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	resp, err := s.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("failed to call Claude API: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read response body: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		s.log.Errorf("Claude API error: %s", string(body))
		return nil, fmt.Errorf("Claude API returned status %d: %s", resp.StatusCode, string(body))
	}

	// Parse Claude response
	var claudeResp struct {
		Content []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		} `json:"content"`
		StopReason string `json:"stop_reason"`
		Usage      struct {
			InputTokens  int `json:"input_tokens"`
			OutputTokens int `json:"output_tokens"`
		} `json:"usage"`
	}

	if err := json.Unmarshal(body, &claudeResp); err != nil {
		return nil, fmt.Errorf("failed to unmarshal Claude response: %w", err)
	}

	if len(claudeResp.Content) == 0 {
		return nil, fmt.Errorf("empty response from Claude")
	}

	// Extract and parse contract JSON from response
	contractText := claudeResp.Content[0].Text
	s.log.Infof("Claude generation used %d input tokens, %d output tokens",
		claudeResp.Usage.InputTokens, claudeResp.Usage.OutputTokens)

	// Try to extract JSON from markdown code blocks if present
	contractJSON := s.extractJSONFromResponse(contractText)

	// Parse the contract content
	var contractContent map[string]interface{}
	if err := json.Unmarshal([]byte(contractJSON), &contractContent); err != nil {
		s.log.Errorf("Failed to parse contract JSON: %v\nResponse: %s", err, contractJSON)
		return nil, fmt.Errorf("invalid JSON in Claude response: %w", err)
	}

	// Validate the contract structure
	if err := s.validateContractContent(contractContent); err != nil {
		return nil, fmt.Errorf("validation failed: %w", err)
	}

	// Add metadata
	contractContent["generated_at"] = time.Now().Format(time.RFC3339)
	contractContent["generated_by"] = "claude-ai"
	contractContent["model"] = s.cfg.AppConfig.Claude.Model
	contractContent["tokens_used"] = claudeResp.Usage.OutputTokens
	contractContent["ai_generated"] = true
	contractContent["review_required"] = true // Always require review for AI-generated contracts

	// Add disclaimer
	contractContent["disclaimer"] = "This contract was generated by AI and should be reviewed by a qualified legal professional before use."

	return contractContent, nil
}

// buildContractPrompt creates the user prompt for Claude
func (s *ContractGeneratorService) buildContractPrompt(
	template *models.Template,
	parameters map[string]interface{},
	parties []*models.ContractParty,
) string {
	title, _ := parameters["title"].(string)
	if title == "" {
		title = template.Name
	}

	jurisdiction, _ := parameters["jurisdiction"].(string)
	if jurisdiction == "" {
		jurisdiction = "Delaware"
	}

	prompt := fmt.Sprintf("Generate a complete %s with the following specifications:\n\n", template.Name)

	prompt += "=== PARTIES ===\n"
	for i, party := range parties {
		var partyParams map[string]interface{}
		if party.Parameters != nil {
			partyParams = party.Parameters
		}

		name, _ := partyParams["name"].(string)
		email, _ := partyParams["email"].(string)
		entityName, _ := partyParams["entity_name"].(string)

		prompt += fmt.Sprintf("\nParty %d:\n", i+1)
		prompt += fmt.Sprintf("  Role: %s\n", party.RoleName)
		prompt += fmt.Sprintf("  Name: %s\n", name)
		if email != "" {
			prompt += fmt.Sprintf("  Email: %s\n", email)
		}
		if entityName != "" {
			prompt += fmt.Sprintf("  Entity: %s\n", entityName)
		}
	}

	prompt += "\n=== KEY TERMS ===\n"
	prompt += fmt.Sprintf("Title: %s\n", title)
	prompt += fmt.Sprintf("Jurisdiction: %s\n", jurisdiction)

	for key, value := range parameters {
		if key != "title" && key != "jurisdiction" {
			prompt += fmt.Sprintf("%s: %v\n", key, value)
		}
	}

	prompt += "\n=== OUTPUT REQUIREMENTS ===\n"
	prompt += "Generate the contract as valid JSON with this structure:\n"
	prompt += `{
  "title": "Full Contract Title",
  "sections": [
    {"heading": "Recitals", "content": "WHEREAS clauses..."},
    {"heading": "1. Definitions", "content": "Legal definitions..."},
    {"heading": "2. Obligations", "content": "Party obligations..."},
    ...
  ],
  "jurisdiction": "Governing jurisdiction",
  "effective_date": "Contract effective date",
  "parameters": {...}
}

IMPORTANT:
- Include ALL standard sections for this contract type
- Use proper legal language and formatting
- NO placeholders like [INSERT] or [PLACEHOLDER]
- Each section must have complete, specific content
- Cross-reference sections appropriately
- Include boilerplate provisions (governing law, severability, etc.)
- Output ONLY the JSON, no markdown formatting`

	return prompt
}

// buildSystemPrompt creates the system prompt for legal contract generation
func (s *ContractGeneratorService) buildSystemPrompt(template *models.Template) string {
	prompt := `You are the Legal Agent's contract generator for Pagga — an autonomous operating system for companies that manages legal, finance, compliance, payroll, and treasury through AI agents with crypto-native payment rails (x402, USDC on Solana).

You specialize in generating %s documents.

Your role is to generate complete, professionally structured legal documents that:
1. Use appropriate legal language for the specified jurisdiction
2. Include all standard sections and provisions
3. Properly format clauses with numbered/lettered subsections
4. Cross-reference related sections
5. Include necessary boilerplate (governing law, amendment procedures, etc.)
6. Ensure internal consistency throughout the document

Contract Type: %s

Requirements:
- Generate ONLY valid JSON matching the requested structure
- Use formal legal language (e.g., "WHEREAS", "NOW THEREFORE")
- Include "Recitals" section explaining the context
- Provide comprehensive "Definitions" section
- Detail specific obligations, rights, and remedies
- Include standard provisions (notices, assignment, severability, entire agreement)
- Add signature blocks at the end
- For crypto-related agreements, include provisions for digital asset payments (USDC on Solana) where applicable

Quality Standards:
- Legally sound and enforceable language
- Clear, unambiguous terms
- Professional formatting
- Complete sections (no partial content)
- Appropriate for the stated jurisdiction

Do NOT include:
- Placeholder text
- Comments or explanations outside the JSON
- Markdown formatting (no code blocks)
- Incomplete sections`

	return fmt.Sprintf(prompt, template.Name, template.Name)
}

// extractJSONFromResponse extracts JSON from potential markdown code blocks
func (s *ContractGeneratorService) extractJSONFromResponse(response string) string {
	// Try to find JSON in markdown code blocks
	if bytes.Contains([]byte(response), []byte("```json")) {
		start := bytes.Index([]byte(response), []byte("```json"))
		if start != -1 {
			start += 7 // len("```json")
			end := bytes.Index([]byte(response[start:]), []byte("```"))
			if end != -1 {
				return string(bytes.TrimSpace([]byte(response[start : start+end])))
			}
		}
	}

	// Try plain ``` blocks
	if bytes.Contains([]byte(response), []byte("```")) {
		start := bytes.Index([]byte(response), []byte("```"))
		if start != -1 {
			start += 3
			end := bytes.Index([]byte(response[start:]), []byte("```"))
			if end != -1 {
				content := string(bytes.TrimSpace([]byte(response[start : start+end])))
				// Remove language identifier if present (e.g., "json\n")
				if bytes.HasPrefix([]byte(content), []byte("json")) {
					content = string(bytes.TrimSpace([]byte(content[4:])))
				}
				return content
			}
		}
	}

	// No code blocks, return as-is
	return response
}

// validateContractContent validates the structure of generated contract
func (s *ContractGeneratorService) validateContractContent(content map[string]interface{}) error {
	// Check required fields
	if _, ok := content["title"]; !ok {
		return fmt.Errorf("missing required field: title")
	}

	sections, ok := content["sections"]
	if !ok {
		return fmt.Errorf("missing required field: sections")
	}

	// Validate sections is an array
	sectionsArray, ok := sections.([]interface{})
	if !ok {
		return fmt.Errorf("sections must be an array")
	}

	if len(sectionsArray) == 0 {
		return fmt.Errorf("sections array cannot be empty")
	}

	// Validate each section has heading and content
	for i, section := range sectionsArray {
		sectionMap, ok := section.(map[string]interface{})
		if !ok {
			return fmt.Errorf("section %d is not a valid object", i)
		}

		if _, ok := sectionMap["heading"]; !ok {
			return fmt.Errorf("section %d missing 'heading' field", i)
		}

		content, ok := sectionMap["content"]
		if !ok {
			return fmt.Errorf("section %d missing 'content' field", i)
		}

		// Ensure content is not empty
		contentStr, ok := content.(string)
		if !ok || len(contentStr) < 10 {
			return fmt.Errorf("section %d has invalid or too short content", i)
		}
	}

	return nil
}

// generateWithTemplates is the fallback template-based generation
func (s *ContractGeneratorService) generateWithTemplates(
	template *models.Template,
	parameters map[string]interface{},
	parties []*models.ContractParty,
) (map[string]interface{}, error) {

	// Extract common parameters
	title, _ := parameters["title"].(string)
	if title == "" {
		title = template.Name
	}

	jurisdiction, _ := parameters["jurisdiction"].(string)
	if jurisdiction == "" {
		jurisdiction = "Delaware"
	}

	// Generate contract sections using old template method
	content := map[string]interface{}{
		"title": title,
		"template": template.Name,
		"generated_at": time.Now().Format(time.RFC3339),
		"generated_by": "template",
		"ai_generated": false,
		"sections": []map[string]interface{}{
			{
				"heading": "Introduction",
				"content": s.generateIntroduction(template, title, parties),
			},
			{
				"heading": "Parties",
				"content": s.generatePartiesSection(parties),
			},
			{
				"heading": "Terms and Conditions",
				"content": s.generateTerms(template, parameters, jurisdiction),
			},
			{
				"heading": "Signatures",
				"content": "This agreement shall be executed by all parties below.",
			},
		},
		"jurisdiction": jurisdiction,
		"parameters": parameters,
	}

	return content, nil
}

func (s *ContractGeneratorService) generateIntroduction(template *models.Template, title string, parties []*models.ContractParty) string {
	intro := fmt.Sprintf("This %s (\"%s\") is entered into as of %s by and between the following parties:\n\n",
		template.Name, title, time.Now().Format("January 2, 2006"))

	for i, party := range parties {
		var partyParams map[string]interface{}
		if party.Parameters != nil {
			paramsBytes, _ := json.Marshal(party.Parameters)
			json.Unmarshal(paramsBytes, &partyParams)
		}

		name, _ := partyParams["name"].(string)
		email, _ := partyParams["email"].(string)

		intro += fmt.Sprintf("%d. %s (%s) - \"%s\"\n", i+1, name, email, party.RoleName)
	}

	return intro
}

func (s *ContractGeneratorService) generatePartiesSection(parties []*models.ContractParty) string {
	section := "The parties to this agreement are:\n\n"

	for i, party := range parties {
		var partyParams map[string]interface{}
		if party.Parameters != nil {
			paramsBytes, _ := json.Marshal(party.Parameters)
			json.Unmarshal(paramsBytes, &partyParams)
		}

		name, _ := partyParams["name"].(string)
		email, _ := partyParams["email"].(string)
		entityName, _ := partyParams["entity_name"].(string)

		section += fmt.Sprintf("Party %d:\n", i+1)
		section += fmt.Sprintf("  Role: %s\n", party.RoleName)
		section += fmt.Sprintf("  Name: %s\n", name)
		section += fmt.Sprintf("  Email: %s\n", email)
		if entityName != "" {
			section += fmt.Sprintf("  Entity: %s\n", entityName)
		}
		section += "\n"
	}

	return section
}

func (s *ContractGeneratorService) generateTerms(template *models.Template, parameters map[string]interface{}, jurisdiction string) string {
	terms := fmt.Sprintf("This agreement is governed by the laws of %s.\n\n", jurisdiction)

	// Add template-specific terms
	switch template.Name {
	case "Non-Disclosure Agreement":
		terms += `1. Confidential Information: Both parties agree to keep all shared information confidential.
2. Non-Disclosure: Neither party shall disclose confidential information to third parties.
3. Term: This agreement remains in effect for 2 years from the date of signing.
4. Remedies: Breach of this agreement may result in legal action and damages.`

	case "SAFE Agreement":
		terms += `1. Investment: The investor agrees to provide funding in exchange for future equity.
2. Valuation Cap: The valuation cap for conversion is as specified in the parameters.
3. Discount Rate: Early investors receive a discount on the conversion price.
4. Conversion: Shares convert upon qualifying financing round or liquidity event.`

	case "Employment Agreement":
		terms += `1. Position: The employee shall serve in the capacity specified.
2. Compensation: Salary and benefits as outlined in the parameters.
3. Term: Employment begins on the start date and continues until terminated.
4. Termination: Either party may terminate with proper notice.`

	case "Consulting Agreement":
		terms += `1. Services: The consultant shall provide services as described.
2. Compensation: Payment terms as specified in the agreement.
3. Independent Contractor: The consultant is an independent contractor.
4. Confidentiality: All work product and information shall remain confidential.`

	default:
		terms += `1. Obligations: Each party agrees to fulfill their obligations as specified.
2. Term: This agreement is effective from the date of signing.
3. Termination: Terms for terminating this agreement as mutually agreed.
4. Governing Law: This agreement is governed by applicable law.`
	}

	return terms
}
