package agentruntime

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"
)

// Guardrails checks if agent actions require approval
type Guardrails struct {
	db *gorm.DB
}

// NewGuardrails creates a new guardrails instance
func NewGuardrails(db *gorm.DB) *Guardrails {
	return &Guardrails{db: db}
}

// Check evaluates if a tool call should be approved, denied, or needs human approval
func (g *Guardrails) Check(
	ctx context.Context,
	companyID string,
	agentID string,
	toolName string,
	parameters map[string]interface{},
) GuardrailDecision {

	// Hard guardrails - never override
	if decision := g.checkHardGuardrails(toolName, parameters); decision.Level == "hard" {
		return decision
	}

	// Soft guardrails - trust-level dependent
	trustState, err := g.getTrustState(ctx, companyID, agentID)
	if err != nil {
		// Default to supervised if we can't get trust state
		trustState = &TrustState{
			AgentID:         agentID,
			Level:           1, // Supervised
			ThresholdAmount: 1000.00,
		}
	}

	return g.checkSoftGuardrails(toolName, parameters, trustState)
}

// checkHardGuardrails applies rules that never change regardless of trust
func (g *Guardrails) checkHardGuardrails(toolName string, parameters map[string]interface{}) GuardrailDecision {

	// Cap table changes always need approval
	capTableTools := []string{
		"update_cap_table",
		"generate_safe",
		"initialize_cap_table",
		"anchor_signature_onchain", // On-chain anchoring has cost + permanence
	}
	for _, tool := range capTableTools {
		if toolName == tool {
			return GuardrailDecision{
				Approved: false,
				Reason:   "Cap table changes require founder approval",
				Level:    "hard",
			}
		}
	}

	// Large transactions always need approval
	if amount, ok := parameters["amount"].(float64); ok {
		if amount > 50000 {
			return GuardrailDecision{
				Approved: false,
				Reason:   fmt.Sprintf("Transaction amount $%.2f exceeds hard limit ($50,000)", amount),
				Level:    "hard",
			}
		}
	}

	// Compliance screening is always allowed (we WANT this to run)
	complianceTools := []string{
		"screen_counterparty",
		"batch_screen_payees",
		"run_quarterly_audit",
		"check_sanctions_status",
	}
	for _, tool := range complianceTools {
		if toolName == tool {
			return GuardrailDecision{
				Approved: true,
				Reason:   "Compliance screening always approved",
				Level:    "none",
			}
		}
	}

	// Read-only operations are always allowed
	readOnlyTools := []string{
		"calculate_runway",
		"get_treasury_balance",
		"check_filing_deadlines",
		"detect_anomalies",
		"generate_compliance_report",
		"generate_monthly_summary",
		// Internal CFO tools (platform cost analysis)
		"get_platform_cost_summary",
		"get_order_economics",
		"get_ai_cost_breakdown",
		"get_infrastructure_costs",
		"get_profitability_report",
		// Off-chain signing is read-equivalent (no on-chain cost, reversible)
		"sign_document",
	}
	for _, tool := range readOnlyTools {
		if toolName == tool {
			return GuardrailDecision{
				Approved: true,
				Reason:   "Read-only operation",
				Level:    "none",
			}
		}
	}

	// Not a hard guardrail
	return GuardrailDecision{Level: "none"}
}

// checkSoftGuardrails applies trust-level-based rules
func (g *Guardrails) checkSoftGuardrails(
	toolName string,
	parameters map[string]interface{},
	trustState *TrustState,
) GuardrailDecision {

	// Level 1 (Supervised): All actions except read-only need approval
	if trustState.Level == 1 {
		return GuardrailDecision{
			Approved: false,
			Reason:   fmt.Sprintf("Agent at trust level 1 (Supervised) - action requires approval"),
			Level:    "soft",
		}
	}

	// Level 2 (Guided): Approve under threshold
	if trustState.Level == 2 {
		if amount, ok := parameters["amount"].(float64); ok {
			if amount > trustState.ThresholdAmount {
				return GuardrailDecision{
					Approved: false,
					Reason: fmt.Sprintf(
						"Amount $%.2f exceeds trust level 2 threshold ($%.2f)",
						amount,
						trustState.ThresholdAmount,
					),
					Level: "soft",
				}
			}
		}
		// Under threshold, approve
		return GuardrailDecision{
			Approved: true,
			Reason:   "Within trust level 2 threshold",
			Level:    "soft",
		}
	}

	// Level 3 (Trusted): Auto-approve under $10K
	if trustState.Level == 3 {
		if amount, ok := parameters["amount"].(float64); ok {
			if amount > 10000 {
				return GuardrailDecision{
					Approved: false,
					Reason:   fmt.Sprintf("Amount $%.2f exceeds trust level 3 limit ($10,000)", amount),
					Level:    "soft",
				}
			}
		}
		return GuardrailDecision{
			Approved: true,
			Reason:   "Within trust level 3 limit",
			Level:    "soft",
		}
	}

	// Level 4 (Autonomous): Auto-approve under $50K (hard limit)
	if trustState.Level == 4 {
		// Hard limit of $50K is already checked above
		return GuardrailDecision{
			Approved: true,
			Reason:   "Trust level 4 (Autonomous) - approved",
			Level:    "soft",
		}
	}

	// Default: deny if we don't recognize the trust level
	return GuardrailDecision{
		Approved: false,
		Reason:   fmt.Sprintf("Unknown trust level: %d", trustState.Level),
		Level:    "soft",
	}
}

// getTrustState retrieves trust state for agent + company
func (g *Guardrails) getTrustState(ctx context.Context, companyID, agentID string) (*TrustState, error) {
	var dbTrust struct {
		AgentID         string  `gorm:"column:agent_id"`
		Level           int     `gorm:"column:level"`
		SuccessCount    int     `gorm:"column:success_count"`
		CorrectionCount int     `gorm:"column:correction_count"`
		CorrectionRate  float64 `gorm:"column:correction_rate"`
		ThresholdAmount float64 `gorm:"column:threshold_amount"`
	}

	err := g.db.WithContext(ctx).
		Table("trust_states").
		Select("agent_id, level, success_count, correction_count, correction_rate, threshold_amount").
		Where("company_id = ? AND agent_id = ?", companyID, agentID).
		First(&dbTrust).Error

	if err == gorm.ErrRecordNotFound {
		// No trust state exists, return default (supervised)
		return &TrustState{
			AgentID:         agentID,
			Level:           1,
			SuccessCount:    0,
			CorrectionCount: 0,
			CorrectionRate:  0.0,
			ThresholdAmount: 1000.00,
		}, nil
	}

	if err != nil {
		return nil, fmt.Errorf("failed to fetch trust state: %w", err)
	}

	return &TrustState{
		AgentID:         dbTrust.AgentID,
		Level:           dbTrust.Level,
		SuccessCount:    dbTrust.SuccessCount,
		CorrectionCount: dbTrust.CorrectionCount,
		CorrectionRate:  dbTrust.CorrectionRate,
		ThresholdAmount: dbTrust.ThresholdAmount,
	}, nil
}

// RecordSuccess records a successful agent action (for trust promotion)
func (g *Guardrails) RecordSuccess(ctx context.Context, companyID, agentID string) error {
	return g.db.WithContext(ctx).Exec(`
		INSERT INTO trust_states (id, company_id, agent_id, level, success_count, correction_count, threshold_amount, updated_at)
		VALUES (gen_random_uuid(), ?, ?, 1, 1, 0, 1000.00, NOW())
		ON CONFLICT (company_id, agent_id)
		DO UPDATE SET
			success_count = trust_states.success_count + 1,
			correction_rate = CAST(trust_states.correction_count AS FLOAT) / GREATEST(trust_states.success_count + 1, 1),
			updated_at = NOW()
	`, companyID, agentID).Error
}

// RecordCorrection records when a founder corrects an agent action
func (g *Guardrails) RecordCorrection(ctx context.Context, companyID, agentID string) error {
	return g.db.WithContext(ctx).Exec(`
		INSERT INTO trust_states (id, company_id, agent_id, level, success_count, correction_count, threshold_amount, updated_at)
		VALUES (gen_random_uuid(), ?, ?, 1, 0, 1, 1000.00, NOW())
		ON CONFLICT (company_id, agent_id)
		DO UPDATE SET
			correction_count = trust_states.correction_count + 1,
			correction_rate = CAST(trust_states.correction_count + 1 AS FLOAT) / GREATEST(trust_states.success_count, 1),
			updated_at = NOW()
	`, companyID, agentID).Error
}

// EvaluatePromotion checks if an agent should be auto-promoted or demoted based on feedback.
func (g *Guardrails) EvaluatePromotion(ctx context.Context, companyID, agentID string) error {
	var ts struct {
		Level           int     `gorm:"column:level"`
		SuccessCount    int     `gorm:"column:success_count"`
		CorrectionCount int     `gorm:"column:correction_count"`
		CorrectionRate  float64 `gorm:"column:correction_rate"`
		ManualOverride  bool    `gorm:"column:manual_override"`
	}

	err := g.db.WithContext(ctx).
		Table("trust_states").
		Select("level, success_count, correction_count, correction_rate, manual_override").
		Where("company_id = ? AND agent_id = ?", companyID, agentID).
		First(&ts).Error
	if err != nil {
		return nil // No trust state yet — nothing to evaluate
	}

	if ts.ManualOverride {
		return nil // User manually set level — don't auto-change
	}

	newLevel := ts.Level

	// Demotion: high correction rate
	if ts.CorrectionRate > 0.25 && ts.Level > 1 {
		newLevel = ts.Level - 1
	} else {
		// Promotion thresholds
		switch ts.Level {
		case 1:
			if ts.SuccessCount >= 10 && ts.CorrectionRate < 0.15 {
				newLevel = 2
			}
		case 2:
			if ts.SuccessCount >= 30 && ts.CorrectionRate < 0.10 {
				newLevel = 3
			}
		case 3:
			if ts.SuccessCount >= 100 && ts.CorrectionRate < 0.05 {
				newLevel = 4
			}
		}
	}

	if newLevel != ts.Level {
		return g.db.WithContext(ctx).
			Table("trust_states").
			Where("company_id = ? AND agent_id = ?", companyID, agentID).
			Updates(map[string]interface{}{
				"level":      newLevel,
				"promoted_at": time.Now(),
				"updated_at":  time.Now(),
			}).Error
	}

	return nil
}

// detectsEntity returns true if the message mentions an external entity
// nonEntityWords is a comprehensive set of capitalized words that are NOT entity names.
// This prevents false positives from action words, pronouns, domain terms, and sentence starters.
var nonEntityWords = map[string]bool{
	// Pronouns & determiners
	"The": true, "This": true, "That": true, "These": true, "Those": true,
	"I": true, "We": true, "You": true, "They": true, "He": true, "She": true, "It": true,
	"My": true, "Our": true, "Your": true, "His": true, "Her": true, "Their": true, "Its": true,
	// Question words
	"What": true, "When": true, "Where": true, "Why": true, "How": true, "Which": true, "Who": true,
	// Common action words (often start sentences)
	"Send": true, "Pay": true, "Generate": true, "Create": true, "Draft": true, "Make": true,
	"Show": true, "Get": true, "Check": true, "Help": true, "Run": true, "Set": true,
	"Update": true, "Give": true, "Tell": true, "Need": true, "Want": true, "Find": true,
	"List": true, "Add": true, "Remove": true, "Delete": true, "Start": true, "Stop": true,
	"Open": true, "Close": true, "Look": true, "See": true, "View": true, "Review": true,
	"Analyze": true, "Calculate": true, "Process": true, "Transfer": true, "Submit": true,
	// Modals & connectors
	"Can": true, "Could": true, "Would": true, "Should": true, "Please": true, "Also": true,
	"But": true, "And": true, "Or": true, "Not": true, "Just": true, "Then": true,
	"For": true, "With": true, "From": true, "About": true, "Into": true, "After": true,
	// Domain-specific terms (NOT entity names)
	"Solana": true, "USDC": true, "SOL": true, "SAFE": true, "NDA": true, "LLC": true,
	"Delaware": true, "Wyoming": true, "California": true, "Texas": true, "New": true, "York": true,
	"Treasury": true, "Invoice": true, "Payment": true, "Payroll": true, "Compliance": true,
	"Equity": true, "Dashboard": true, "Grid": true, "Corp": true, "Inc": true,
	"Financial": true, "Annual": true, "Monthly": true, "Quarterly": true, "Weekly": true,
	"Report": true, "Summary": true, "Overview": true, "Analysis": true, "Status": true,
	"Company": true, "Business": true, "Account": true, "Wallet": true, "Balance": true,
	"Contract": true, "Agreement": true, "Document": true, "Formation": true,
	// Time & misc
	"Today": true, "Tomorrow": true, "Yesterday": true, "Monday": true, "Tuesday": true,
	"Wednesday": true, "Thursday": true, "Friday": true, "Saturday": true, "Sunday": true,
	"January": true, "February": true, "March": true, "April": true, "May": true,
	"June": true, "July": true, "August": true, "September": true, "October": true,
	"November": true, "December": true,
}

func detectsEntity(message string) bool {
	lower := strings.ToLower(message)

	// Keywords that indicate external entities (these imply a counterparty)
	entityKeywords := []string{
		"hired",
		"client",
		"vendor",
		"customer",
		"investor",
		"send to",
		"payment to",
		"invoice to",
		"nda with",
		"contract with",
		"agreement with",
		// Catch "send 100 USDC to bob" patterns where "send to" doesn't match
		"usdc to",
		"sol to",
		"money to",
		"funds to",
		"transfer to",
		"paying ",
		"paid to",
	}

	for _, keyword := range entityKeywords {
		if strings.Contains(lower, keyword) {
			return true
		}
	}

	// Check for @mentions (strong entity signal)
	for _, word := range strings.Fields(message) {
		if strings.HasPrefix(word, "@") && len(word) > 1 {
			return true
		}
	}

	// Check for email addresses (strong entity signal)
	for _, word := range strings.Fields(message) {
		if strings.Contains(word, "@") && strings.Contains(word, ".") && len(word) > 5 {
			return true
		}
	}

	// Check for entity names after financial action + "to" patterns, even lowercase.
	// Catches "send 500 to bob" where "bob" is lowercase.
	financialActions := []string{"send", "pay", "transfer", "wire", "invoice"}
	if idx := strings.Index(lower, " to "); idx > 0 {
		before := lower[:idx]
		for _, action := range financialActions {
			if strings.Contains(before, action) {
				after := strings.TrimSpace(lower[idx+4:])
				firstWord := strings.Fields(after)
				if len(firstWord) > 0 {
					w := strings.TrimRight(firstWord[0], ".,;:!?")
					// Exclude pronouns and common non-entity words
					skip := map[string]bool{
						"the": true, "my": true, "our": true, "your": true,
						"their": true, "a": true, "an": true, "all": true,
						"each": true, "every": true, "everyone": true,
					}
					if len(w) >= 2 && !skip[w] {
						return true
					}
				}
				break
			}
		}
	}

	// Check for capitalized words that might be names (proper noun heuristic)
	words := strings.Fields(message)
	for i, word := range words {
		// Strip trailing punctuation for comparison
		clean := strings.TrimRight(word, ".,;:!?\"'")
		if len(clean) < 2 || clean[0] < 'A' || clean[0] > 'Z' {
			continue
		}
		// Skip known non-entity words
		if nonEntityWords[clean] {
			continue
		}
		// Skip ALL-CAPS words (acronyms, not names) unless 2-3 chars could be initials
		if clean == strings.ToUpper(clean) && len(clean) > 3 {
			continue
		}
		// Skip the first word of the message (often just sentence capitalization)
		if i == 0 {
			continue
		}
		return true // Likely a proper noun (name/company)
	}

	return false
}

// DetectsEntity is exported for router use
func DetectsEntity(message string) bool {
	return detectsEntity(message)
}
