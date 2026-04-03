package services

// AgentType represents different specialist agents in the system
type AgentType string

const (
	FormationAgentType AgentType = "formation_agent"
	LegalAgentType     AgentType = "legal_agent"
	ComplianceAgentType AgentType = "compliance_agent"
	CFOAgentType       AgentType = "cfo_agent"
	PayrollAgentType   AgentType = "payroll_agent"
	InvoiceAgentType   AgentType = "invoice_agent"
	IntelligenceAgentType AgentType = "intelligence_agent"
	RouterAgentType    AgentType = "router_agent"
)

// AgentCapability defines what an agent can do
type AgentCapability struct {
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Keywords    []string `json:"keywords"`
}

// AgentRequest represents a request to an agent
type AgentRequest struct {
	RequestID   string                 `json:"request_id"`
	FromAgent   AgentType              `json:"from_agent,omitempty"`
	ToAgent     AgentType              `json:"to_agent"`
	Action      string                 `json:"action"`
	Parameters  map[string]interface{} `json:"parameters"`
	Context     map[string]interface{} `json:"context,omitempty"`
	Priority    string                 `json:"priority"` // low, normal, high, urgent
	RequiresApproval bool              `json:"requires_approval"`
}

// AgentResponse represents an agent's response
type AgentResponse struct {
	RequestID    string                 `json:"request_id"`
	Agent        AgentType              `json:"agent"`
	Status       string                 `json:"status"` // success, error, pending, requires_handoff
	Data         map[string]interface{} `json:"data,omitempty"`
	Error        string                 `json:"error,omitempty"`
	Handoff      *AgentHandoff          `json:"handoff,omitempty"`
	NextActions  []string               `json:"next_actions,omitempty"`
}

// AgentHandoff represents a handoff between agents
type AgentHandoff struct {
	FromAgent AgentType              `json:"from"`
	ToAgent   AgentType              `json:"to"`
	Trigger   string                 `json:"trigger"`
	Context   map[string]interface{} `json:"context"`
	Data      map[string]interface{} `json:"data"`
}

// GetAgentCapabilities returns capabilities for each agent type
func GetAgentCapabilities(agentType AgentType) []AgentCapability {
	capabilities := map[AgentType][]AgentCapability{
		FormationAgentType: {
			{
				Name:        "Company Incorporation",
				Description: "Register new companies in Delaware and Wyoming",
				Keywords:    []string{"incorporate", "formation", "register", "LLC", "C-Corp", "Delaware", "Wyoming"},
			},
			{
				Name:        "Entity Compliance",
				Description: "Handle annual reports, franchise tax, BOI reports",
				Keywords:    []string{"annual report", "franchise tax", "compliance", "deadline", "BOI"},
			},
			{
				Name:        "EIN Application",
				Description: "Apply for Federal Employer Identification Number",
				Keywords:    []string{"EIN", "tax ID", "IRS"},
			},
		},
		LegalAgentType: {
			{
				Name:        "Document Generation",
				Description: "Generate legal documents from templates",
				Keywords:    []string{"agreement", "contract", "document", "template", "generate"},
			},
			{
				Name:        "Cap Table Management",
				Description: "Manage equity ownership and stock issuance",
				Keywords:    []string{"cap table", "equity", "shares", "stock", "ownership"},
			},
		},
		ComplianceAgentType: {
			{
				Name:        "KYC/AML Screening",
				Description: "Screen individuals and entities for compliance",
				Keywords:    []string{"KYC", "AML", "screening", "verification", "sanctions"},
			},
			{
				Name:        "Beneficial Ownership Reporting",
				Description: "Prepare and file BOI reports with FinCEN",
				Keywords:    []string{"BOI", "beneficial owner", "FinCEN"},
			},
		},
		CFOAgentType: {
			{
				Name:        "Financial Operations",
				Description: "Manage company finances and accounting",
				Keywords:    []string{"accounting", "finance", "bookkeeping", "expenses", "revenue"},
			},
			{
				Name:        "Chart of Accounts",
				Description: "Set up and manage chart of accounts",
				Keywords:    []string{"COA", "accounts", "ledger"},
			},
		},
		PayrollAgentType: {
			{
				Name:        "Payroll Processing",
				Description: "Process employee and contractor payments",
				Keywords:    []string{"payroll", "payment", "salary", "contractor", "employee"},
			},
		},
		InvoiceAgentType: {
			{
				Name:        "Crypto Invoice Generation",
				Description: "Generate invoices with blockchain payment support via x402 on Solana",
				Keywords:    []string{"invoice", "bill", "payment request", "crypto", "blockchain", "USDC", "Solana"},
			},
			{
				Name:        "Payment Verification",
				Description: "Verify on-chain payments for invoices",
				Keywords:    []string{"verify payment", "payment status", "blockchain verification"},
			},
		},
		IntelligenceAgentType: {
			{
				Name:        "Reporting & Analytics",
				Description: "Generate reports and business intelligence",
				Keywords:    []string{"report", "analytics", "dashboard", "insights", "metrics"},
			},
		},
	}

	return capabilities[agentType]
}

// GetAgentDescription returns human-readable description of agent
func GetAgentDescription(agentType AgentType) string {
	descriptions := map[AgentType]string{
		FormationAgentType:    "Incorporates companies (Delaware/Wyoming C-Corp, LLC), files EINs, handles annual reports and entity compliance",
		LegalAgentType:        "Drafts legal documents (NDAs, SAFEs, contractor agreements, IP assignments), manages cap tables and equity events",
		ComplianceAgentType:   "Screens counterparties for KYC/AML, checks sanctions lists, files BOI reports with FinCEN",
		CFOAgentType:          "Manages treasury via Grid smart accounts (USDC on Solana), sends payments via Grid payment intents + x402, sets spending limits and standing orders, analyzes cash flow, calculates runway, creates invoices",
		PayrollAgentType:      "Processes contractor payments via Grid (USDC on Solana), sets up recurring pay as standing orders, handles batch payroll, generates 1099 forms",
		InvoiceAgentType:      "Creates invoices with x402 payment endpoints on Solana, verifies on-chain payments via Grid, handles blockchain settlement",
		IntelligenceAgentType: "Generates financial analytics, detects anomalies, drafts investor updates, produces compliance reports",
		RouterAgentType:       "Analyzes user requests and routes them to the appropriate specialist agent within the Pagga system",
	}

	return descriptions[agentType]
}
