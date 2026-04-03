package agentruntime

// AgentRegistry holds all agent specifications
type AgentRegistry struct {
	specs map[string]AgentSpec
}

// NewAgentRegistry creates a new agent registry with all specialist agents
func NewAgentRegistry() *AgentRegistry {
	registry := &AgentRegistry{
		specs: make(map[string]AgentSpec),
	}

	// Register all specialist agents
	registry.registerCFO()
	registry.registerCompliance()
	registry.registerLegal()
	registry.registerPayroll()
	registry.registerFormation()
	registry.registerIntelligence()
	registry.registerInternalCFO()

	return registry
}

// Get retrieves an agent spec by ID.
// The shared PlatformPreamble is automatically prepended to the system prompt
// so every specialist agent knows it's part of the Pagga system and maintains
// conversation continuity with the other agents.
func (r *AgentRegistry) Get(agentID string) (AgentSpec, bool) {
	spec, exists := r.specs[agentID]
	if exists {
		// Return a copy with the platform preamble prepended.
		// Because AgentSpec is a value type, the original in the map is unchanged.
		spec.SystemPrompt = PlatformPreamble + "\n\n" + spec.SystemPrompt
	}
	return spec, exists
}

// ListAgentIDs returns the IDs of all registered agents.
func (r *AgentRegistry) ListAgentIDs() []string {
	ids := make([]string, 0, len(r.specs))
	for id := range r.specs {
		ids = append(ids, id)
	}
	return ids
}

// ListAgentInfos returns public-facing metadata for all agents.
func (r *AgentRegistry) ListAgentInfos() []AgentInfo {
	infos := make([]AgentInfo, 0, len(r.specs))
	for _, spec := range r.specs {
		var caps []string
		for _, tool := range spec.Tools {
			caps = append(caps, tool.Name)
		}
		infos = append(infos, AgentInfo{
			ID:           spec.ID,
			Name:         spec.Name,
			Model:        spec.Model,
			Capabilities: caps,
			ToolCount:    len(spec.Tools),
			MaxTokens:    spec.MaxTokens,
		})
	}
	return infos
}

// agentCapabilityDescriptions maps agent IDs to human-readable descriptions
// used in the hub agent's delegate tools and inter-agent call_agent tool.
var agentCapabilityDescriptions = map[string]string{
	"cfo":          "Full-stack CFO & Head of Treasury: cash management, financial modeling (DCF, LBO, scenario analysis), runway/burn analysis, payments (USDC/SOL on Solana), invoicing, on-chain wallet analysis, financial reporting (P&L, balance sheet, board deck, KPI dashboard, etc.), growth advisory, M&A valuation, PE advisory, unit economics (LTV/CAC, NDR, Rule of 40), accounting (revenue recognition, chart of accounts), and tax awareness (R&D credits, QSBS, 83(b)). Does NOT handle anomaly detection or trend analysis (use Intelligence).",
	"compliance":   "Chief Compliance Officer: KYC/AML screening, OFAC/SDN sanctions checking, PEP screening, UBO identification, counterparty risk scoring, FinCEN BOI reporting, BSA compliance, FATF Travel Rule awareness, corporate compliance calendar (franchise tax, annual reports, filing deadlines), and regulatory guidance. Does NOT handle company incorporation, entity creation, or formation documents (use Formation).",
	"legal":        "Corporate counsel & M&A advisor: contract drafting (NDAs, SAFEs, contractor agreements, IP assignments), cap table management, corporate governance (board resolutions, bylaws, officer duties), M&A deal documentation (LOIs, purchase agreements, due diligence checklists), venture capital terms (priced rounds, preferred stock, anti-dilution), securities law (Reg D, Form D), document signing (Ed25519), and on-chain signature anchoring. Does NOT handle company formation or incorporation (use Formation).",
	"payroll":      "Payroll & contractor operations: contractor onboarding (W-9/W-8BEN), USDC payroll processing via Grid, batch payments, 1099 reporting, contractor vs employee classification compliance, tax withholding, rate benchmarking, and expense management.",
	"formation":    "Incorporation agent: company formation (Delaware C-Corp, Wyoming LLC), name availability checks, entity creation, formation document generation (articles, bylaws, operating agreements), EIN applications, and registered agent services. Does NOT handle compliance screening, sanctions checking, regulatory filings, or KYC/AML (use Compliance).",
	"intelligence": "Business intelligence analyst: financial analysis (trend, cohort, variance), anomaly detection, KPI dashboards, investor update drafting, on-chain blockchain analytics, competitive benchmarking, operational health monitoring, and forecasting. Does NOT handle payments, invoicing, or treasury management (use CFO).",
	"internal_cfo": "Internal Pagga platform cost analysis: wholesale costs, AI API costs, infrastructure costs, and profitability reporting. NOT for customer-facing queries.",
}

// BuildSubagentTools generates delegate_to_{agent} tool definitions
// for use by the Hub Agent. Each tool delegates a task to a specialist agent.
func (r *AgentRegistry) BuildSubagentTools() []ToolDefinition {
	var tools []ToolDefinition
	for id, spec := range r.specs {
		// Skip internal_cfo from hub delegation — it's admin-only
		if id == "internal_cfo" {
			continue
		}

		desc := agentCapabilityDescriptions[id]
		if desc == "" {
			desc = spec.Name + " specialist agent."
		}

		tools = append(tools, ToolDefinition{
			Name:        "delegate_to_" + id,
			Description: "Delegate a task to the " + spec.Name + ". Use this when the user's request involves: " + desc,
			InputSchema: map[string]interface{}{
				"type": "object",
				"properties": map[string]interface{}{
					"task": map[string]interface{}{
						"type":        "string",
						"description": "Clear, specific task description for the specialist agent. Include all relevant details the agent needs.",
					},
					"context": map[string]interface{}{
						"type":        "string",
						"description": "Additional context from prior delegations or conversation (optional).",
					},
				},
				"required": []string{"task"},
			},
		})
	}
	return tools
}

// registerCFO registers the CFO agent
func (r *AgentRegistry) registerCFO() {
	r.specs["cfo"] = AgentSpec{
		ID:           "cfo",
		Name:         "CFO Agent",
		Model:        "claude-opus-4-6",
		SystemPrompt: buildPromptWithSkill(CFOAgentPrompt, cfoAgentSkill),
		Tools: []ToolDefinition{
			{
				Name:        "get_treasury_overview",
				Description: "Get complete treasury overview: wallets, balances, and recent transactions",
				InputSchema: map[string]interface{}{
					"type":       "object",
					"properties": map[string]interface{}{},
					"required":   []string{},
				},
			},
			{
				Name:        "record_transaction",
				Description: "Record a financial transaction (inflow or outflow) and update treasury balances. This updates the COO dashboard automatically.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"type": map[string]interface{}{
							"type":        "string",
							"description": "Transaction type: inflow or outflow",
							"enum":        []string{"inflow", "outflow"},
						},
						"amount": map[string]interface{}{
							"type":        "number",
							"description": "Amount",
						},
						"token_symbol": map[string]interface{}{
							"type":        "string",
							"description": "Token symbol: USDC, USD, ETH",
						},
						"category": map[string]interface{}{
							"type":        "string",
							"description": "Category: invoice_payment, payroll, filing_fee, api_service, subscription, other",
						},
						"counterparty_name": map[string]interface{}{
							"type":        "string",
							"description": "Counterparty name (optional)",
						},
						"description": map[string]interface{}{
							"type":        "string",
							"description": "Transaction description",
						},
					},
					"required": []string{"type", "amount", "token_symbol", "category", "description"},
				},
			},
			{
				Name:        "get_wallet_info",
				Description: "Get wallet address, network, and supported token details for the company",
				InputSchema: map[string]interface{}{
					"type":       "object",
					"properties": map[string]interface{}{},
					"required":   []string{},
				},
			},
			{
				Name:        "create_invoice",
				Description: "Create an invoice with optional x402 payment endpoint for USDC payments",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"counterparty_name": map[string]interface{}{
							"type":        "string",
							"description": "Who to invoice",
						},
						"amount": map[string]interface{}{
							"type":        "number",
							"description": "Amount",
						},
						"currency": map[string]interface{}{
							"type":        "string",
							"description": "Currency: USD or USDC",
						},
						"description": map[string]interface{}{
							"type":        "string",
							"description": "What the invoice is for",
						},
						"due_days": map[string]interface{}{
							"type":        "number",
							"description": "Days until due (default 30)",
						},
					},
					"required": []string{"counterparty_name", "amount", "currency"},
				},
			},
			{
				Name:        "calculate_runway",
				Description: "Calculate remaining financial runway based on treasury balances and burn rate",
				InputSchema: map[string]interface{}{
					"type":       "object",
					"properties": map[string]interface{}{},
					"required":   []string{},
				},
			},
			{
				Name:        "analyze_cash_flow",
				Description: "Analyze cash inflows and outflows for a given period",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"period": map[string]interface{}{
							"type":        "string",
							"description": "Period: month, quarter, year (default month)",
							"enum":        []string{"month", "quarter", "year"},
						},
					},
					"required": []string{},
				},
			},
			{
				Name:        "send_payment",
				Description: "Send a cryptocurrency payment (USDC or SOL) from the company treasury to a named recipient or wallet address via x402 on Solana Devnet",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"recipient": map[string]interface{}{
							"type":        "string",
							"description": "Recipient name (partner company name) or Solana wallet address",
						},
						"amount": map[string]interface{}{
							"type":        "number",
							"description": "Amount to send",
						},
						"currency": map[string]interface{}{
							"type":        "string",
							"description": "Token to send: USDC or SOL (default: USDC)",
							"enum":        []string{"USDC", "SOL"},
						},
						"description": map[string]interface{}{
							"type":        "string",
							"description": "Payment reason or memo",
						},
					},
					"required": []string{"recipient", "amount"},
				},
			},
			{
				Name:        "fetch_onchain_transactions",
				Description: "Fetch parsed transaction history for any Solana wallet address from the blockchain. Returns human-readable transaction data including transfers, swaps, NFT activity with amounts, counterparties, and timestamps. Use this when the user asks about on-chain activity, transaction analysis, or wallet history.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"address": map[string]interface{}{
							"type":        "string",
							"description": "Solana wallet address (base58)",
						},
						"limit": map[string]interface{}{
							"type":        "number",
							"description": "Number of transactions to fetch (1-100, default 20)",
						},
						"type": map[string]interface{}{
							"type":        "string",
							"description": "Filter by transaction type: TRANSFER, SWAP, NFT_SALE, NFT_MINT, etc. (optional)",
						},
					},
					"required": []string{"address"},
				},
			},
			{
				Name:        "fetch_onchain_balances",
				Description: "Fetch real-time on-chain SOL and token balances (USDC, USDT) for any Solana wallet address directly from the blockchain. Use this when the user asks about actual on-chain balances or wants to verify wallet holdings.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"address": map[string]interface{}{
							"type":        "string",
							"description": "Solana wallet address (base58)",
						},
					},
					"required": []string{"address"},
				},
			},
			// x402 Settlement tool (trust-gated agent payments)
			{
				Name:        "settle_network_payment",
				Description: "Settle a payment from an agent network negotiation. Automatically checks trust level: high-trust companies auto-settle immediately, low-trust companies require manual owner approval. The amount is held in escrow until settled.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"session_id": map[string]interface{}{
							"type":        "string",
							"description": "Agent network session ID where the deal was negotiated",
						},
						"amount": map[string]interface{}{
							"type":        "number",
							"description": "Settlement amount in USDC",
						},
						"from_node_id": map[string]interface{}{
							"type":        "string",
							"description": "Network node ID of the paying party",
						},
						"to_node_id": map[string]interface{}{
							"type":        "string",
							"description": "Network node ID of the receiving party",
						},
					},
					"required": []string{"session_id", "amount", "from_node_id", "to_node_id"},
				},
			},
			// Provisioning tools
			{
				Name:        "provision_bank_account",
				Description: "Provision a business bank account for the company via Wirex. Creates USD/EUR accounts with IBAN and routing numbers.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"currencies": map[string]interface{}{
							"type":        "array",
							"items":       map[string]interface{}{"type": "string"},
							"description": "Currencies to enable: USD, EUR, GBP",
						},
					},
				},
			},
			{
				Name:        "provision_virtual_card",
				Description: "Provision a virtual corporate card for the company via Wirex. Cards have configurable spending limits.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"label": map[string]interface{}{
							"type":        "string",
							"description": "Card label (e.g. 'Operating', 'Marketing')",
						},
						"spending_limit": map[string]interface{}{
							"type":        "number",
							"description": "Monthly spending limit in USD",
						},
					},
				},
			},
		},
		MemoryScopes: []MemoryScope{
			{
				Table:    "company_wallet",
				Limit:    1,
				TokenCap: 500,
			},
			{
				Table:    "treasury_transactions",
				OrderBy:  "created_at DESC",
				Limit:    20,
				TokenCap: 1000,
			},
			{
				Table:    "chat_messages",
				OrderBy:  "created_at DESC",
				Limit:    10,
				TokenCap: 1500,
			},
			{
				Table:    "company_memory",
				Filters:  []string{"cfo"},
				Limit:    10,
				TokenCap: 800,
			},
			{
				Table:    "knowledge_base",
				Limit:    5,
				TokenCap: 1500,
			},
		},
		MaxTokens:   8192,
		Temperature: 0.3,
	}
}

// registerCompliance registers the Compliance agent
func (r *AgentRegistry) registerCompliance() {
	r.specs["compliance"] = AgentSpec{
		ID:           "compliance",
		Name:         "Compliance Agent",
		SystemPrompt: ComplianceAgentPrompt,
		Tools: []ToolDefinition{
			{
				Name:        "screen_counterparty",
				Description: "Screen an individual or business entity for KYC/AML compliance",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
						"name":       map[string]interface{}{"type": "string"},
						"type":       map[string]interface{}{"type": "string", "enum": []string{"individual", "business"}},
						"country":    map[string]interface{}{"type": "string"},
					},
					"required": []string{"company_id", "name"},
				},
			},
			{
				Name:        "batch_screen_payees",
				Description: "Screen multiple payees at once",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
						"payees":     map[string]interface{}{"type": "array"},
					},
					"required": []string{"company_id", "payees"},
				},
			},
			{
				Name:        "init_compliance_deadlines",
				Description: "Initialize compliance monitoring deadlines for a newly formed entity. Creates annual report, franchise tax, and BOI report deadlines based on jurisdiction.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"entity_id": map[string]interface{}{
							"type":        "string",
							"description": "Entity ID to create compliance deadlines for",
						},
					},
					"required": []string{"entity_id"},
				},
			},
		},
		MemoryScopes: []MemoryScope{
			{
				Table:    "counterparties",
				Limit:    50,
				TokenCap: 800,
			},
			{
				Table:    "company_memory",
				Filters:  []string{"compliance"},
				Limit:    10,
				TokenCap: 800,
			},
			{
				Table:    "knowledge_base",
				Limit:    5,
				TokenCap: 1500,
			},
		},
		MaxTokens:   2048,
		Temperature: 0.1, // Low temperature for compliance
	}
}

// registerLegal registers the Legal agent
func (r *AgentRegistry) registerLegal() {
	r.specs["legal"] = AgentSpec{
		ID:           "legal",
		Name:         "Legal Agent",
		SystemPrompt: buildPromptWithSkill(LegalAgentPrompt, legalAgentSkill),
		Tools: []ToolDefinition{
			{
				Name:        "generate_safe",
				Description: "Generate a SAFE (Simple Agreement for Future Equity) for fundraising",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id":    map[string]interface{}{"type": "string"},
						"investor":      map[string]interface{}{"type": "string", "description": "Investor name"},
						"amount":        map[string]interface{}{"type": "number", "description": "Investment amount"},
						"valuation_cap": map[string]interface{}{"type": "number", "description": "Valuation cap"},
						"discount":      map[string]interface{}{"type": "number", "description": "Discount percentage"},
					},
					"required": []string{"company_id", "investor"},
				},
			},
			{
				Name:        "generate_contractor_agreement",
				Description: "Generate a contractor/consulting agreement",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id":   map[string]interface{}{"type": "string"},
						"counterparty": map[string]interface{}{"type": "string"},
						"jurisdiction": map[string]interface{}{"type": "string"},
						"compensation": map[string]interface{}{"type": "number"},
						"currency":     map[string]interface{}{"type": "string"},
					},
					"required": []string{"company_id", "counterparty"},
				},
			},
			{
				Name:        "generate_nda",
				Description: "Generate a non-disclosure agreement",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id":   map[string]interface{}{"type": "string"},
						"counterparty": map[string]interface{}{"type": "string"},
					},
					"required": []string{"company_id", "counterparty"},
				},
			},
			{
				Name:        "generate_ip_assignment",
				Description: "Generate an IP assignment agreement for founders or employees",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
						"assignor":   map[string]interface{}{"type": "string", "description": "Person assigning IP"},
						"title":      map[string]interface{}{"type": "string", "description": "Assignor's role/title"},
					},
					"required": []string{"company_id", "assignor"},
				},
			},
			{
				Name:        "update_cap_table",
				Description: "Update cap table with new equity event",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
						"event_type": map[string]interface{}{"type": "string"},
						"shares":     map[string]interface{}{"type": "number"},
					},
					"required": []string{"company_id", "event_type"},
				},
			},
			{
				Name:        "initialize_cap_table",
				Description: "Initialize cap table with authorized shares for a company",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id":        map[string]interface{}{"type": "string"},
						"authorized_shares": map[string]interface{}{"type": "number", "description": "Number of authorized shares (default: 10,000,000)"},
					},
					"required": []string{"company_id"},
				},
			},
			{
				Name:        "lookup_partner",
				Description: "Check if a company or person exists in the partners list by email or name",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
						"email":      map[string]interface{}{"type": "string", "description": "Partner email to search"},
						"name":       map[string]interface{}{"type": "string", "description": "Partner name to search"},
					},
					"required": []string{"company_id"},
				},
			},
			{
				Name:        "send_partner_invitation",
				Description: "Send an invitation to a company or person to become a partner",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
						"legal_name": map[string]interface{}{"type": "string", "description": "Partner company/person name"},
						"email":      map[string]interface{}{"type": "string", "description": "Partner email address"},
					},
					"required": []string{"company_id", "legal_name", "email"},
				},
			},
			// On-chain signature tools
			{
				Name:        "sign_document",
				Description: "Sign a document or contract hash with the company's Ed25519 keypair (off-chain, fast and free). Returns a cryptographic signature verifiable against the company's public key.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"document_hash": map[string]interface{}{
							"type":        "string",
							"description": "SHA-256 hash of the document to sign",
						},
						"contract_id": map[string]interface{}{
							"type":        "string",
							"description": "Contract ID if signing an existing contract",
						},
						"signer_name": map[string]interface{}{
							"type":        "string",
							"description": "Name of the authorized signer",
						},
					},
					"required": []string{"document_hash"},
				},
			},
			{
				Name:        "anchor_signature_onchain",
				Description: "Anchor a document signature on Solana blockchain as an immutable proof. Posts a memo transaction with: document hash, signature, signer public key, and timestamp. Use for high-value documents (incorporation docs, SAFEs, equity agreements). Costs SOL for transaction fee.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"document_hash": map[string]interface{}{
							"type":        "string",
							"description": "SHA-256 hash of the document",
						},
						"signature": map[string]interface{}{
							"type":        "string",
							"description": "Ed25519 signature from sign_document",
						},
						"contract_id": map[string]interface{}{
							"type":        "string",
							"description": "Contract ID for reference",
						},
					},
					"required": []string{"document_hash", "signature"},
				},
			},
			{
				Name:        "setup_onchain_signature",
				Description: "Set up on-chain signature capability for the company entity. Derives an Ed25519 signing keypair and stores the public key. Must be done before sign_document or anchor_signature_onchain can be used.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"entity_id": map[string]interface{}{
							"type":        "string",
							"description": "Entity ID to set up signing for",
						},
					},
					"required": []string{"entity_id"},
				},
			},
		},
		MemoryScopes: []MemoryScope{
			{
				Table:    "chat_messages",
				OrderBy:  "created_at DESC",
				Limit:    10,
				TokenCap: 1500,
			},
			{
				Table:    "company_memory",
				Filters:  []string{"legal"},
				Limit:    10,
				TokenCap: 800,
			},
			{
				Table:    "knowledge_base",
				Limit:    5,
				TokenCap: 1500,
			},
		},
		MaxTokens:   2048,
		Temperature: 0.3,
	}
}

// registerPayroll registers the Payroll agent
func (r *AgentRegistry) registerPayroll() {
	r.specs["payroll"] = AgentSpec{
		ID:           "payroll",
		Name:         "Payroll Agent",
		SystemPrompt: PayrollAgentPrompt,
		Tools: []ToolDefinition{
			{
				Name:        "setup_contractor",
				Description: "Onboard a new contractor for payments",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
						"name":       map[string]interface{}{"type": "string"},
						"country":    map[string]interface{}{"type": "string"},
						"amount":     map[string]interface{}{"type": "number"},
						"currency":   map[string]interface{}{"type": "string"},
					},
					"required": []string{"company_id", "name", "amount"},
				},
			},
			{
				Name:        "process_single_payment",
				Description: "Process a one-time payment",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id":  map[string]interface{}{"type": "string"},
						"recipient":   map[string]interface{}{"type": "string"},
						"amount":      map[string]interface{}{"type": "number"},
						"description": map[string]interface{}{"type": "string"},
					},
					"required": []string{"company_id", "recipient", "amount"},
				},
			},
		},
		MemoryScopes: []MemoryScope{
			{
				Table:    "chat_messages",
				OrderBy:  "created_at DESC",
				Limit:    10,
				TokenCap: 1500,
			},
			{
				Table:    "company_memory",
				Filters:  []string{"payroll"},
				Limit:    10,
				TokenCap: 800,
			},
			{
				Table:    "knowledge_base",
				Limit:    5,
				TokenCap: 1500,
			},
		},
		MaxTokens:   2048,
		Temperature: 0.3,
	}
}

// registerFormation registers the Formation agent
func (r *AgentRegistry) registerFormation() {
	r.specs["formation"] = AgentSpec{
		ID:           "formation",
		Name:         "Formation Agent",
		SystemPrompt: buildPromptWithSkill(FormationAgentPrompt, formationAgentSkill),
		Tools: []ToolDefinition{
			{
				Name:        "check_name_availability",
				Description: "Check if a company name is available for registration in a given state",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"state": map[string]interface{}{
							"type":        "string",
							"description": "State code: delaware or wyoming",
						},
						"company_name": map[string]interface{}{
							"type":        "string",
							"description": "Proposed company name",
						},
						"entity_type": map[string]interface{}{
							"type":        "string",
							"description": "Entity type: c_corp, llc, or s_corp",
						},
					},
					"required": []string{"state", "company_name", "entity_type"},
				},
			},
			{
				Name:        "create_entity",
				Description: "Create a new company entity record in the database for incorporation",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{
							"type":        "string",
							"description": "Company ID",
						},
						"state": map[string]interface{}{
							"type":        "string",
							"description": "State code: delaware or wyoming",
						},
						"entity_type": map[string]interface{}{
							"type":        "string",
							"description": "Entity type: c_corp, llc, or s_corp",
						},
						"company_name": map[string]interface{}{
							"type":        "string",
							"description": "Company name",
						},
						"principal_address": map[string]interface{}{
							"type":        "object",
							"description": "Principal business address",
							"properties": map[string]interface{}{
								"street": map[string]interface{}{"type": "string"},
								"city":   map[string]interface{}{"type": "string"},
								"state":  map[string]interface{}{"type": "string"},
								"zip":    map[string]interface{}{"type": "string"},
							},
						},
						"officers": map[string]interface{}{
							"type":        "array",
							"description": "Array of officers",
							"items": map[string]interface{}{
								"type": "object",
								"properties": map[string]interface{}{
									"name":  map[string]interface{}{"type": "string"},
									"title": map[string]interface{}{"type": "string"},
									"email": map[string]interface{}{"type": "string"},
								},
							},
						},
					},
					"required": []string{"company_id", "state", "entity_type", "company_name", "principal_address", "officers"},
				},
			},
			{
				Name:        "generate_formation_docs",
				Description: "Generate formation documents for a company entity",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"entity_id": map[string]interface{}{
							"type":        "string",
							"description": "UUID of the entity",
						},
						"doc_type": map[string]interface{}{
							"type":        "string",
							"description": "Document type: articles_of_incorporation, bylaws, or operating_agreement",
						},
					},
					"required": []string{"entity_id"},
				},
			},
			{
				Name:        "get_entity_status",
				Description: "Get the current status and details of a company formation",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{
							"type":        "string",
							"description": "Company ID",
						},
						"entity_id": map[string]interface{}{
							"type":        "string",
							"description": "Entity ID (optional, will use most recent for company_id)",
						},
					},
				},
			},
			{
				Name:        "create_formation_plan",
				Description: "Create a real provisioning plan with tracked actions after entity creation. This creates DB-backed tasks for all post-formation steps (document generation, filing, EIN, compliance calendar, cap table). Auto-executable tasks start immediately; tasks needing human approval appear in the Activity Dashboard. MUST be called after create_entity succeeds.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"entity_id": map[string]interface{}{
							"type":        "string",
							"description": "Entity ID returned by create_entity",
						},
					},
					"required": []string{"entity_id"},
				},
			},
			callAgentToolDef(),
		},
		MemoryScopes: []MemoryScope{
			{
				Table:    "entities",
				Limit:    5,
				TokenCap: 500,
			},
			{
				Table:    "chat_messages",
				OrderBy:  "created_at DESC",
				Limit:    10,
				TokenCap: 1500,
			},
			{
				Table:    "company_memory",
				Filters:  []string{"formation"},
				Limit:    10,
				TokenCap: 800,
			},
			{
				Table:    "knowledge_base",
				Limit:    5,
				TokenCap: 1500,
			},
		},
		MaxTokens:     2048,
		Temperature:   0.3,
		MaxIterations: 10, // Formation creates plan + executes post-formation tasks
	}
}

// callAgentToolDef returns the tool definition for inter-agent communication.
func callAgentToolDef() ToolDefinition {
	return ToolDefinition{
		Name:        "call_agent",
		Description: "Call another Pagga agent to perform a task. Use this for inter-agent collaboration — e.g., after forming a company, call Legal to initialize the cap table and Compliance to set up deadlines.",
		InputSchema: map[string]interface{}{
			"type": "object",
			"properties": map[string]interface{}{
				"agent_id": map[string]interface{}{
					"type":        "string",
					"description": "Target agent: cfo, legal, compliance, payroll, formation, or intelligence",
					"enum":        []string{"cfo", "legal", "compliance", "payroll", "formation", "intelligence"},
				},
				"task": map[string]interface{}{
					"type":        "string",
					"description": "Clear, specific task description for the target agent. Include all relevant context (entity names, IDs, parameters).",
				},
			},
			"required": []string{"agent_id", "task"},
		},
	}
}

// registerIntelligence registers the Intelligence agent
func (r *AgentRegistry) registerIntelligence() {
	r.specs["intelligence"] = AgentSpec{
		ID:           "intelligence",
		Name:         "Intelligence Agent",
		SystemPrompt: IntelligenceAgentPrompt,
		Tools: []ToolDefinition{
			{
				Name:        "log_team_change",
				Description: "Log a team change event (hiring, departure, role change)",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
						"event":      map[string]interface{}{"type": "string"},
						"name":       map[string]interface{}{"type": "string"},
					},
					"required": []string{"company_id", "event"},
				},
			},
			{
				Name:        "detect_anomalies",
				Description: "Detect unusual spending or activity patterns",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"company_id": map[string]interface{}{"type": "string"},
					},
					"required": []string{"company_id"},
				},
			},
			{
				Name:        "fetch_onchain_transactions",
				Description: "Fetch parsed transaction history for any Solana wallet address from the blockchain. Returns human-readable data including transfers, swaps, counterparties, and timestamps for analysis.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"address": map[string]interface{}{
							"type":        "string",
							"description": "Solana wallet address (base58)",
						},
						"limit": map[string]interface{}{
							"type":        "number",
							"description": "Number of transactions to fetch (1-100, default 20)",
						},
						"type": map[string]interface{}{
							"type":        "string",
							"description": "Filter by transaction type: TRANSFER, SWAP, NFT_SALE, etc. (optional)",
						},
					},
					"required": []string{"address"},
				},
			},
			{
				Name:        "fetch_onchain_balances",
				Description: "Fetch real-time on-chain SOL and token balances (USDC, USDT) for any Solana wallet address directly from the blockchain.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"address": map[string]interface{}{
							"type":        "string",
							"description": "Solana wallet address (base58)",
						},
					},
					"required": []string{"address"},
				},
			},
		},
		MemoryScopes: []MemoryScope{
			{
				Table:    "transactions",
				OrderBy:  "created_at DESC",
				Limit:    30,
				TokenCap: 1000,
			},
			{
				Table:    "chat_messages",
				OrderBy:  "created_at DESC",
				Limit:    10,
				TokenCap: 1500,
			},
			{
				Table:    "company_memory",
				Filters:  []string{"intelligence"},
				Limit:    10,
				TokenCap: 800,
			},
			{
				Table:    "knowledge_base",
				Limit:    5,
				TokenCap: 1500,
			},
		},
		MaxTokens:   2048,
		Temperature: 0.5,
	}
}

// registerInternalCFO registers the Internal CFO agent for platform cost analysis
func (r *AgentRegistry) registerInternalCFO() {
	r.specs["internal_cfo"] = AgentSpec{
		ID:           "internal_cfo",
		Name:         "Internal CFO Agent",
		SystemPrompt: InternalCFOAgentPrompt,
		Tools: []ToolDefinition{
			{
				Name:        "get_platform_cost_summary",
				Description: "Get complete summary of all Pagga platform operational costs: wholesale service costs (from real order data), AI API costs (from agent execution logs), and estimated infrastructure costs. Returns totals by category.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"period": map[string]interface{}{
							"type":        "string",
							"description": "Time period: month, quarter, year, or all_time (default: month)",
							"enum":        []string{"month", "quarter", "year", "all_time"},
						},
					},
					"required": []string{},
				},
			},
			{
				Name:        "get_order_economics",
				Description: "Get detailed wholesale order economics: counts and costs by order type (formation, registered agent, EIN, etc.), broken down by jurisdiction. Shows per-unit costs from real order data.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"period": map[string]interface{}{
							"type":        "string",
							"description": "Time period: month, quarter, year, or all_time (default: all_time)",
							"enum":        []string{"month", "quarter", "year", "all_time"},
						},
						"order_type": map[string]interface{}{
							"type":        "string",
							"description": "Filter by order type (optional): formation, formation_bundle, registered_agent, ein, annual_report, amendment, good_standing, mail_forwarding",
						},
					},
					"required": []string{},
				},
			},
			{
				Name:        "get_ai_cost_breakdown",
				Description: "Get detailed AI API cost breakdown by agent. Shows token usage and estimated costs per agent (CFO uses Opus at $15/$75 per 1M tokens, all others use Sonnet at $3/$15 per 1M tokens). Includes router and synthesis overhead.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"period": map[string]interface{}{
							"type":        "string",
							"description": "Time period: month, quarter, year, or all_time (default: month)",
							"enum":        []string{"month", "quarter", "year", "all_time"},
						},
					},
					"required": []string{},
				},
			},
			{
				Name:        "get_infrastructure_costs",
				Description: "Get estimated monthly infrastructure costs for the Pagga platform: PostgreSQL, Go backend hosting, Next.js frontend (Vercel), Helius API (Solana RPC), Privy (Web3 auth), SMTP, and domain. Returns per-service estimates.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"active_users": map[string]interface{}{
							"type":        "number",
							"description": "Number of monthly active users (affects Privy costs). Default: auto-detected from DB.",
						},
					},
					"required": []string{},
				},
			},
			{
				Name:        "get_profitability_report",
				Description: "Calculate per-service profitability: compares Pagga's retail prices to total costs (wholesale + AI agent overhead + prorated infrastructure). Shows gross margin per service and overall platform profitability.",
				InputSchema: map[string]interface{}{
					"type": "object",
					"properties": map[string]interface{}{
						"period": map[string]interface{}{
							"type":        "string",
							"description": "Time period: month, quarter, year, or all_time (default: all_time)",
							"enum":        []string{"month", "quarter", "year", "all_time"},
						},
						"retail_prices": map[string]interface{}{
							"type":        "object",
							"description": "Optional: override retail prices per service in USD. Keys: formation_bundle, registered_agent, ein, annual_report, amendment, good_standing, mail_forwarding, formation",
						},
					},
					"required": []string{},
				},
			},
		},
		MemoryScopes: []MemoryScope{
			{
				Table:    "chat_messages",
				OrderBy:  "created_at DESC",
				Limit:    10,
				TokenCap: 1500,
			},
			{
				Table:    "company_memory",
				Filters:  []string{"internal_cfo"},
				Limit:    10,
				TokenCap: 800,
			},
			{
				Table:    "knowledge_base",
				Limit:    5,
				TokenCap: 1500,
			},
		},
		MaxTokens:   4096,
		Temperature: 0.2,
	}
}
