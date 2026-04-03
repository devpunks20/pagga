package agentruntime

import (
	"regexp"
	"strings"
)

var (
	tablePattern   = regexp.MustCompile(`(?m)^\|.+\|.+\|$`)
	metricPattern  = regexp.MustCompile(`(?m)(?:^|\n)\s*\**[A-Z][A-Za-z\s&/]+\**:\s*[\$€£]?[\d,]+\.?\d*[KMB%]?`)
	headingPattern = regexp.MustCompile(`(?m)^#{1,4}\s+.+$`)
	bulletPattern  = regexp.MustCompile(`(?m)^[\s]*[-•*]\s+.+$`)
	periodPattern  = regexp.MustCompile(`(?i)((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}|Q[1-4]\s+\d{4}|\d{4}\s+Q[1-4]|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4})`)
)

// LooksLikeReport checks if an assistant response contains structured report content.
func LooksLikeReport(text string) bool {
	if len(text) < 200 {
		return false
	}

	signals := 0

	if len(tablePattern.FindAllString(text, 3)) >= 2 {
		signals++
	}
	if len(metricPattern.FindAllString(text, 4)) >= 3 {
		signals++
	}
	if len(headingPattern.FindAllString(text, 3)) >= 2 {
		signals++
	}
	if len(bulletPattern.FindAllString(text, 6)) >= 5 {
		signals++
	}
	if len(text) > 500 && signals > 0 {
		signals++
	}

	return signals >= 2
}

// reportTypeKeywords maps keywords to report type slugs.
var reportTypeKeywords = map[string][]string{
	"income_statement":    {"income statement", "p&l", "profit and loss", "profit & loss"},
	"balance_sheet":       {"balance sheet"},
	"cash_flow_statement": {"cash flow statement", "cash flows"},
	"runway_model":        {"runway"},
	"board_deck":          {"board deck", "board report"},
	"kpi_dashboard":       {"kpi", "key performance"},
	"burn_report":         {"burn rate", "burn report"},
	"investor_update":     {"investor update", "investor letter"},
	"unit_economics":      {"unit economics", "cac", "ltv"},
	"scenario_model":      {"scenario", "projection", "forecast"},
	"headcount_plan":      {"headcount", "hiring plan"},
	"treasury_dashboard":  {"treasury"},
	"defi_yield_report":   {"defi yield", "yield report", "staking"},
	"transaction_ledger":  {"ledger", "transaction log"},
	"cap_table_summary":   {"cap table", "ownership"},
	"tax_1099_summary":    {"1099", "tax summary"},
	"general_ledger":      {"general ledger"},
	"cohort_analysis":     {"cohort"},
	"revenue_waterfall":   {"revenue waterfall", "mrr bridge"},
	"churn_analysis":      {"churn"},
}

// DetectReportType identifies the report type from a title/content string.
func DetectReportType(title string) string {
	lower := strings.ToLower(title)
	for slug, keywords := range reportTypeKeywords {
		for _, kw := range keywords {
			if strings.Contains(lower, kw) {
				return slug
			}
		}
	}
	return "general"
}

// ExtractReportTitle pulls the first markdown heading from the response.
func ExtractReportTitle(text string) string {
	matches := headingPattern.FindAllString(text, 1)
	if len(matches) > 0 {
		title := strings.TrimSpace(matches[0])
		title = strings.TrimLeft(title, "#")
		title = strings.TrimSpace(title)
		return title
	}
	for _, line := range strings.Split(text, "\n") {
		trimmed := strings.TrimSpace(line)
		if trimmed != "" {
			if len(trimmed) > 100 {
				return trimmed[:100]
			}
			return trimmed
		}
	}
	return "Untitled Report"
}

// ExtractPeriodLabel extracts a period like "January 2026" or "Q1 2026" from text.
func ExtractPeriodLabel(title string) string {
	matches := periodPattern.FindStringSubmatch(title)
	if len(matches) > 1 {
		return matches[1]
	}
	return ""
}
