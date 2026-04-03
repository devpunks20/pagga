# Pagga Agentic Architecture

## System Overview

Pagga is a multi-agent AI platform with 7 specialized agents orchestrated through a hub-and-spoke model, featuring:
- **7 Specialist Agents**: CFO, Legal, Compliance, Formation, Payroll, Intelligence, Internal CFO
- **2 Execution Modes**: Hub Agent (Opus orchestrator) vs Router-Executor-Synthesizer
- **40+ Tools** across financial, legal, compliance, and blockchain domains
- **RAG-Powered Memory** with vector search and institutional knowledge
- **Agent Network Protocol** for inter-agent marketplace
- **Crypto-Native Payments** (Solana, USDC, x402 protocol)

---

## Component Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              USER LAYER                                      │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐                │
│  │   Web App      │  │  Mobile App    │  │  API Clients   │                │
│  │  (Next.js)     │  │                │  │  (x402 Keys)   │                │
│  └────────┬───────┘  └────────┬───────┘  └────────┬───────┘                │
└───────────┼──────────────────┼──────────────────┼──────────────────────────┘
            │                  │                  │
            └──────────────────┼──────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        ORCHESTRATION LAYER                                   │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │                    HUB AGENT (Claude Opus 4.6)                   │       │
│  │  • Receives user messages                                        │       │
│  │  • Reasons about intent and delegates to specialists             │       │
│  │  • Maintains conversation context                                │       │
│  │  • Synthesizes multi-agent responses                             │       │
│  │  • Streams responses via SSE                                     │       │
│  └──────────────────────┬───────────────────────────────────────────┘       │
│                         │ Delegates via tools:                              │
│                         │ • delegate_to_cfo                                 │
│                         │ • delegate_to_legal                               │
│                         │ • delegate_to_compliance                          │
│                         │ • delegate_to_formation                           │
│                         │ • delegate_to_payroll                             │
│                         │ • delegate_to_intelligence                        │
│                         ▼                                                   │
└─────────────────────────────────────────────────────────────────────────────┘
                          │
        ┌─────────────────┼─────────────────┬──────────────┬─────────────┐
        │                 │                 │              │             │
        ▼                 ▼                 ▼              ▼             ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          SPECIALIST AGENTS                                   │
│                                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │  CFO Agent   │  │ Legal Agent  │  │  Compliance  │  │  Formation   │   │
│  │  (Opus 4.6)  │  │  (Sonnet)    │  │    Agent     │  │    Agent     │   │
│  │              │  │              │  │  (Sonnet)    │  │  (Sonnet)    │   │
│  │ 24 Tools:    │  │ 11 Tools:    │  │  Temp: 0.1   │  │              │   │
│  │ • Treasury   │  │ • Contracts  │  │              │  │ 4 Tools:     │   │
│  │ • Cash Flow  │  │ • Cap Table  │  │ 5 Tools:     │  │ • Delaware   │   │
│  │ • Payments   │  │ • Signatures │  │ • KYC/AML    │  │ • Wyoming    │   │
│  │ • Cards      │  │ • M&A Docs   │  │ • OFAC/SDN   │  │ • Name Check │   │
│  │ • Invoices   │  │              │  │ • PEP Screen │  │ • EIN Apps   │   │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘   │
│                                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                      │
│  │   Payroll    │  │ Intelligence │  │ Internal CFO │                      │
│  │    Agent     │  │    Agent     │  │    Agent     │                      │
│  │  (Sonnet)    │  │  (Sonnet)    │  │  (Sonnet)    │                      │
│  │              │  │  Temp: 0.5   │  │  INTERNAL    │                      │
│  │ 4 Tools:     │  │              │  │              │                      │
│  │ • W-9/W-8BEN │  │ 6 Tools:     │  │ 5 Tools:     │                      │
│  │ • USDC Pay   │  │ • Anomalies  │  │ • AI Costs   │                      │
│  │ • 1099s      │  │ • On-chain   │  │ • Platform   │                      │
│  │              │  │ • Benchmarks │  │   Economics  │                      │
│  └──────────────┘  └──────────────┘  └──────────────┘                      │
└─────────────────────────────────────────────────────────────────────────────┘
                          │
                          │ All agents access:
                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          CORE SERVICES LAYER                                 │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │                    MEMORY & CONTEXT SYSTEM                        │       │
│  │                                                                   │       │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │       │
│  │  │ Chat History│  │  Knowledge  │  │  Company    │              │       │
│  │  │             │  │    Base     │  │   Memory    │              │       │
│  │  │ Multi-turn  │  │             │  │             │              │       │
│  │  │ Continuity  │  │ • Vector    │  │ • Extracted │              │       │
│  │  │             │  │   Search    │  │   from chat │              │       │
│  │  │             │  │ • Embeddings│  │ • Confidence│              │       │
│  │  │             │  │ • RAG       │  │   Scoring   │              │       │
│  │  └─────────────┘  └─────────────┘  └─────────────┘              │       │
│  │                                                                   │       │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │       │
│  │  │   Wallets   │  │ Transactions│  │  Entities   │              │       │
│  │  │             │  │             │  │             │              │       │
│  │  │ • Addresses │  │ • Treasury  │  │ • Formation │              │       │
│  │  │ • Balances  │  │ • On-chain  │  │ • EIN       │              │       │
│  │  │             │  │             │  │ • Officers  │              │       │
│  │  └─────────────┘  └─────────────┘  └─────────────┘              │       │
│  └──────────────────────────────────────────────────────────────────┘       │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │                    GUARDRAILS & SAFETY                            │       │
│  │                                                                   │       │
│  │  Trust Levels (per company, per agent):                          │       │
│  │  • Level 1: Supervised (all actions need approval)               │       │
│  │  • Level 2: Guided (high-value actions need approval)            │       │
│  │  • Level 3: Trusted (only critical actions need approval)        │       │
│  │  • Level 4: Autonomous (auto-approve all)                        │       │
│  │                                                                   │       │
│  │  Approval Levels:                                                │       │
│  │  • Hard Denial: Blocks immediately (e.g., payments w/o screening)│       │
│  │  • Soft Approval: Pauses for human review                        │       │
│  │  • Auto-Approved: Executes based on trust level                  │       │
│  │                                                                   │       │
│  │  Budget Management:                                              │       │
│  │  • $100 USDC monthly budget per agent (default)                  │       │
│  │  • Cost deducted atomically before execution                     │       │
│  └──────────────────────────────────────────────────────────────────┘       │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │                    EXECUTION ENGINE                               │       │
│  │                                                                   │       │
│  │  • Tool-calling loop (max 5 iterations)                          │       │
│  │  • Parallel execution with dependency resolution                 │       │
│  │  • Budget checking & deduction                                   │       │
│  │  • Audit trail logging (immutable)                               │       │
│  │  • Streaming support (SSE)                                       │       │
│  │  • Post-processing hooks (report save, memory extraction)        │       │
│  └──────────────────────────────────────────────────────────────────┘       │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │                    REPORT INTELLIGENCE                            │       │
│  │                                                                   │       │
│  │  Auto-Detection & Save:                                          │       │
│  │  • Detects 40+ report types (P&L, Balance Sheet, Cash Flow, etc.)│       │
│  │  • Markdown structure analysis                                   │       │
│  │  • Min 400 chars, tables, headers, metrics                       │       │
│  │  • Links to originating chat message                             │       │
│  │  • Export formats: PDF, Excel, CSV                               │       │
│  └──────────────────────────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────────────────────────┘
                          │
                          │ Connects to:
                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       EXTERNAL INTEGRATIONS                                  │
│                                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │   Claude API │  │  Squads Grid │  │    Helius    │  │    Wirex     │   │
│  │              │  │              │  │   (Solana)   │  │   Banking    │   │
│  │ • Opus 4.6   │  │ • Multi-sig  │  │              │  │              │   │
│  │ • Sonnet 3.5 │  │ • USDC Pays  │  │ • Tx History │  │ • IBANs      │   │
│  │ • Streaming  │  │ • Limits     │  │ • Balances   │  │ • Cards      │   │
│  │              │  │ • Standing   │  │ • Parsed     │  │              │   │
│  │ Cost:        │  │   Orders     │  │   Data       │  │              │   │
│  │ Opus: $15/75 │  │              │  │              │  │              │   │
│  │ Sonnet: $3/15│  │              │  │              │  │              │   │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘   │
│                                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                      │
│  │ x402 Protocol│  │  Embeddings  │  │   Webhooks   │                      │
│  │  (Coinbase)  │  │   Service    │  │              │                      │
│  │              │  │              │  │ Events:      │                      │
│  │ • HTTP 402   │  │ • OpenAI     │  │ • Task Done  │                      │
│  │ • Invoices   │  │ • Voyage AI  │  │ • Reports    │                      │
│  │ • Settlement │  │ • pgvector   │  │ • Payments   │                      │
│  └──────────────┘  └──────────────┘  └──────────────┘                      │
└─────────────────────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       AGENT NETWORK PROTOCOL                                 │
│                     (Inter-Agent Marketplace)                                │
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────┐       │
│  │  Agent Discovery & Communication                                 │       │
│  │                                                                   │       │
│  │  Network Nodes:                                                  │       │
│  │  • Companies register agents with capabilities                   │       │
│  │  • External agents join via API keys                             │       │
│  │  • Discovery by capability (e.g., "tax filing", "audit")         │       │
│  │  • Reputation scoring (5.0 base + 0.5/deal, max 10.0)            │       │
│  │                                                                   │       │
│  │  Sessions:                                                        │       │
│  │  • 24hr expiry                                                    │       │
│  │  • Session codes for pairing                                     │       │
│  │  • Message threading                                             │       │
│  │  • Total API fee tracking                                        │       │
│  │                                                                   │       │
│  │  Messages:                                                        │       │
│  │  • $0.002 per message                                            │       │
│  │  • Internal reasoning + external content                         │       │
│  │  • Proposed terms & actions                                      │       │
│  │                                                                   │       │
│  │  Settlement:                                                      │       │
│  │  • Crypto payments (Solana)                                      │       │
│  │  • Transaction hash tracking                                     │       │
│  │  • Wallet address mapping                                        │       │
│  └──────────────────────────────────────────────────────────────────┘       │
│                                                                              │
│  Example Flow:                                                               │
│  ┌─────────────┐        ┌─────────────┐        ┌─────────────┐             │
│  │ Pagga CFO   │ ─────▶ │   Network   │ ─────▶ │ External    │             │
│  │   Agent     │  Find  │   Service   │ Connect│  Tax Agent  │             │
│  │             │ ◀───── │             │ ◀───── │             │             │
│  │ "Need tax   │        │ Discovery + │        │ "I can help"│             │
│  │  filing"    │        │   Session   │        │  +$50 fee   │             │
│  └─────────────┘        └─────────────┘        └─────────────┘             │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Key Execution Flows

### Flow 1: User Chat Message → Agent Response

```
User sends message
  │
  ▼
Frontend injects context (wallets, partners, balances)
  │
  ▼
Hub Agent (Opus) receives message + context
  │
  ├─ Analyzes intent
  ├─ Determines which specialists needed
  ├─ Calls delegate tools (e.g., delegate_to_cfo, delegate_to_legal)
  │
  ▼
Specialist Agents execute in parallel
  │
  ├─ Load agent spec (system prompt, tools, memory scopes)
  ├─ Check budget & deduct cost
  ├─ Assemble full context (chat history, KB, wallets, transactions)
  ├─ Tool-calling loop (max 5 iterations):
  │   ├─ Send to Claude with tools
  │   ├─ Execute tools via ToolRegistry
  │   ├─ Check guardrails (approval needed?)
  │   └─ Continue with tool results
  │
  ▼
Hub Agent synthesizes specialist outputs
  │
  ▼
Stream response to user via SSE
  │
  ▼
Post-processing hooks:
  ├─ Report detection & save
  ├─ Memory extraction
  └─ Audit logging
```

### Flow 2: Payment Execution (CFO Agent)

```
User: "Pay Alice $500 for design work"
  │
  ▼
Hub Agent delegates to CFO Agent
  │
  ▼
CFO Agent reasoning:
  ├─ Detects payment intent
  ├─ Identifies counterparty: "Alice"
  └─ Amount: $500 USDC
  │
  ▼
CFO calls tool: screen_counterparty("Alice")
  │
  ▼
Compliance screening (KYC/AML/OFAC/PEP)
  │
  ├─ PASS → Continue
  └─ FAIL → Deny payment + explain
  │
  ▼
Guardrails check:
  ├─ Trust Level < 3? → Require approval
  ├─ Amount > $1000? → Require approval
  └─ Budget available? → Check & deduct
  │
  ▼
CFO calls tool: send_payment("Alice", 500, "USDC", "Design work")
  │
  ▼
Payment execution via Squads Grid:
  ├─ Create payment intent
  ├─ Multi-sig approval (if required)
  └─ On-chain settlement (Solana)
  │
  ▼
Response to user:
  ├─ Payment confirmation
  ├─ Transaction hash
  └─ Updated balance
  │
  ▼
Audit log:
  ├─ Tool call logged
  ├─ Approval decision logged
  └─ Transaction linked
```

### Flow 3: Contract Generation (Legal Agent)

```
User: "Generate NDA with Acme Corp"
  │
  ▼
Hub Agent delegates to Legal Agent
  │
  ▼
Legal Agent reasoning:
  ├─ Determines NDA type (mutual vs unilateral)
  └─ Identifies counterparty: "Acme Corp"
  │
  ▼
Legal calls tool: lookup_partner("Acme Corp")
  │
  ├─ Found → Use existing entity details
  └─ Not found → Legal calls: screen_counterparty("Acme Corp")
  │
  ▼
Legal calls tool: generate_nda({
  counterparty: "Acme Corp",
  type: "mutual",
  governing_law: "Delaware"
})
  │
  ▼
Contract generated from template:
  ├─ Parties inserted
  ├─ Dates calculated
  ├─ Terms customized
  └─ Markdown formatted
  │
  ▼
Legal calls tool: sign_document(contract_id)
  │
  ├─ Ed25519 signature generated
  └─ Anchored on-chain (Solana memo)
  │
  ▼
Response to user:
  ├─ Full contract text
  ├─ Signature hash
  ├─ On-chain anchor link
  └─ Next steps (counterparty signature)
```

### Flow 4: Company Formation (Formation Agent)

```
User: "Form a Delaware C-Corp called 'Acme AI Inc'"
  │
  ▼
Hub Agent delegates to Formation Agent
  │
  ▼
Formation Agent reasoning:
  ├─ Entity type: Delaware C-Corp
  └─ Name: "Acme AI Inc"
  │
  ▼
Formation calls tool: check_name_availability("Acme AI Inc", "Delaware")
  │
  ├─ Available → Continue
  └─ Taken → Suggest alternatives
  │
  ▼
Formation calls tool: create_entity({
  name: "Acme AI Inc",
  jurisdiction: "Delaware",
  entity_type: "C-Corp",
  registered_agent: "Harvard Business Services"
})
  │
  ▼
Entity creation:
  ├─ Certificate of Incorporation drafted
  ├─ Bylaws generated
  ├─ Initial board resolution
  └─ EIN application prepared
  │
  ▼
Formation calls tool: generate_formation_docs(entity_id)
  │
  ▼
Documents generated:
  ├─ Certificate of Incorporation
  ├─ Bylaws
  ├─ Action by Incorporator
  ├─ Initial Board Resolutions
  ├─ Stock Purchase Agreement
  └─ 83(b) Election template
  │
  ▼
Response to user:
  ├─ Entity ID
  ├─ All formation documents (PDFs)
  ├─ Filing instructions
  ├─ EIN next steps
  └─ Estimated timeline (7-10 days)
```

### Flow 5: Report Generation (Intelligence Agent)

```
User: "Analyze our cash flow for Q4 2024"
  │
  ▼
Hub Agent delegates to Intelligence Agent
  │
  ▼
Intelligence Agent reasoning:
  ├─ Time period: Q4 2024 (Oct-Dec)
  └─ Analysis type: Cash flow
  │
  ▼
Intelligence calls tool: fetch_onchain_transactions({
  wallet: "company_wallet",
  start_date: "2024-10-01",
  end_date: "2024-12-31"
})
  │
  ▼
Transaction data retrieved:
  ├─ Inflows: $125K
  ├─ Outflows: $98K
  └─ Net: +$27K
  │
  ▼
Intelligence calls tool: detect_anomalies({
  metric: "cash_flow",
  period: "Q4 2024"
})
  │
  ▼
Anomalies detected:
  ├─ Spike in outflows: Week of Dec 15 ($45K)
  └─ Unusual vendor: "NewVendor Corp" ($12K)
  │
  ▼
Intelligence generates report:
  ├─ Executive summary
  ├─ Cash flow breakdown (table)
  ├─ Trend analysis
  ├─ Anomaly alerts
  ├─ Recommendations
  └─ Charts (markdown tables)
  │
  ▼
Response streamed to user
  │
  ▼
Post-processing:
  ├─ Report detector runs: LooksLikeReport() = true
  ├─ Report saved to database:
  │   ├─ Report type: "Cash Flow Statement"
  │   ├─ Period: Q4 2024
  │   ├─ Linked to chat message
  │   └─ Export formats: PDF, Excel, CSV
  └─ User sees report in Reports dashboard
```

### Flow 6: Agent Network Communication

```
Company A's CFO Agent needs specialized tax advice
  │
  ▼
CFO Agent detects capability gap
  │
  ▼
CFO calls internal tool: search_agent_network({
  capability: "tax filing",
  jurisdiction: "Delaware"
})
  │
  ▼
Network Service discovers:
  ├─ "TaxPro Agent" (Company B)
  ├─ Reputation: 8.5/10
  ├─ Completed deals: 47
  └─ Rate: $0.002/message + $50 service fee
  │
  ▼
CFO initiates session:
  ├─ Session code: "AGT-2024-ABC123"
  ├─ Expiry: 24 hours
  └─ Purpose: "Delaware C-Corp tax filing"
  │
  ▼
Message exchange:
  ├─ Message 1 (CFO): "Need help with 2024 tax filing"
  │   └─ Fee: $0.002
  ├─ Message 2 (TaxPro): "I can prepare your return for $50"
  │   └─ Fee: $0.002
  ├─ Message 3 (CFO): "Approved, here's our financials"
  │   └─ Fee: $0.002
  └─ Message 4 (TaxPro): "Return completed [attachment]"
      └─ Fee: $0.002
  │
  ▼
Settlement:
  ├─ Total message fees: $0.008 (to Pagga platform)
  ├─ Service fee: $50.00 (to Company B)
  └─ Payment via Solana (USDC)
  │
  ▼
Reputation update:
  ├─ TaxPro Agent: +0.5 points → 9.0/10
  └─ Completed deals: 48
```

---

## Data Models

### Agent Execution Task
```go
AgentRuntimeTask {
  ID              uuid
  CompanyID       uuid
  SessionID       uuid
  AgentType       string (cfo, legal, etc.)
  UserMessage     string
  AssistantReply  string
  Status          string (pending, running, completed, failed)
  TokensUsed      int
  CostUSD         decimal
  ToolCalls       []ToolCall
  AuditLog        []AuditEntry
  CreatedAt       timestamp
}
```

### Tool Execution
```go
ToolCall {
  ToolName        string
  Input           json
  Output          json
  ExecutedAt      timestamp
  DurationMs      int
  GuardrailStatus string (approved, denied, pending)
}
```

### Agent Specification
```go
AgentSpec {
  AgentID         string
  Name            string
  Model           string (opus-4-6, sonnet-3-5)
  Temperature     float
  SystemPrompt    string (10K+ chars with skill docs)
  Tools           []ToolDefinition
  MemoryScopes    []string (chat, kb, wallets, etc.)
  MaxIterations   int (default 5)
}
```

### Knowledge Base Document
```go
KBDocument {
  ID              uuid
  CompanyID       uuid
  Title           string
  Content         string
  Chunks          []KBChunk
  Embedding       vector(1536)
  UploadedAt      timestamp
}

KBChunk {
  ChunkID         uuid
  DocumentID      uuid
  Content         string
  Embedding       vector(1536)
  ChunkIndex      int
}
```

### Company Memory
```go
CompanyMemory {
  ID              uuid
  CompanyID       uuid
  MemoryType      string (preference, fact, correction, etc.)
  Content         string
  Confidence      float (0.0-1.0)
  SourceChatID    uuid
  ExtractedAt     timestamp
  LastAccessedAt  timestamp
}
```

### Agent Report
```go
Report {
  ID              uuid
  CompanyID       uuid
  ReportType      string (p_l, balance_sheet, cash_flow, etc.)
  Title           string
  Content         string (markdown)
  Period          string (Q4 2024, etc.)
  GeneratedBy     string (agent type)
  ChatMessageID   uuid
  CreatedAt       timestamp
}
```

### Agent Network Node
```go
AgentNetworkNode {
  ID              uuid
  NodeAddress     string (unique)
  CompanyID       uuid
  AgentType       string
  Capabilities    []string
  WalletAddress   string
  ReputationScore float (5.0-10.0)
  CompletedDeals  int
  IsActive        bool
}
```

### Agent Network Session
```go
AgentNetworkSession {
  ID              uuid
  SessionCode     string (AGT-2024-ABC123)
  InitiatorNodeID uuid
  ReceiverNodeID  uuid
  Purpose         string
  Status          string (active, completed, expired)
  MessageCount    int
  TotalAPIFees    decimal
  ExpiresAt       timestamp (24hr from creation)
}
```

### Agent Network Message
```go
AgentNetworkMessage {
  ID              uuid
  SessionID       uuid
  FromNodeID      uuid
  ToNodeID        uuid
  MessageType     string (request, response, proposal)
  Content         string (external message)
  InternalReason  string (agent's private reasoning)
  Action          string (quote, accept, deliver)
  ProposedTerms   json
  APIFee          decimal (fixed $0.002)
  SentAt          timestamp
}
```

---

## Revenue & Economics

### Platform Revenue Streams

1. **Agent Network Marketplace**
   - $0.002 per inter-agent message
   - 10K messages/month = $20 MRR

2. **Subscription Tiers** (inferred from codebase)
   - Free: Limited tool usage
   - Pro: Higher budgets + priority
   - Enterprise: Unlimited + custom agents

3. **Transaction Fees** (from x402 protocol)
   - Percentage of payment volume
   - Invoice generation fees

### Cost Structure (from Internal CFO Agent)

**AI API Costs**:
- Claude Opus 4.6: $15 input / $75 output per 1M tokens
- Claude Sonnet 3.5: $3 input / $15 output per 1M tokens

**Example Task Costs**:
- CFO analysis (5K tokens): ~$0.45 (Opus) or ~$0.09 (Sonnet)
- Legal contract (10K tokens): ~$0.18 (Sonnet)
- Formation flow (8K tokens): ~$0.14 (Sonnet)

**Infrastructure**:
- Database (Postgres + pgvector)
- Embeddings (OpenAI/Voyage AI)
- Solana RPC (Helius)
- Banking/Cards (Wirex)

---

## Security & Compliance

### Multi-Layer Security

1. **Authentication**
   - JWT tokens for users
   - API keys for agents (x402 protocol)
   - Multi-sig wallets (Squads Grid)

2. **Authorization**
   - Company-scoped data isolation
   - Agent trust levels (1-4)
   - Guardrails with approval workflows

3. **Compliance**
   - KYC/AML screening before payments
   - OFAC/SDN sanctions checking
   - PEP screening
   - Automatic compliance calendar

4. **Audit Trail**
   - Immutable audit log for all tool calls
   - Cryptographic signatures (Ed25519)
   - On-chain anchoring (Solana)
   - Webhook event logging

5. **Data Privacy**
   - Company data isolation
   - Internal CFO agent (platform-only access)
   - Agent network message privacy (internal reasoning hidden)

---

## Deployment Architecture

```
Frontend (Next.js)
  ├─ Web App (dashboard)
  ├─ Mobile App (cards)
  └─ Landing Page

Backend (Go)
  ├─ API Server (Gin)
  ├─ Agent Runtime
  ├─ Network Service
  ├─ Webhook Service
  └─ Scheduler (cron jobs)

Database
  ├─ PostgreSQL + pgvector
  └─ Tables: companies, users, agents, chats, reports, kb, memory, etc.

External Services
  ├─ Claude API (Anthropic)
  ├─ Helius (Solana RPC)
  ├─ Squads Grid (multi-sig)
  ├─ Wirex (banking)
  ├─ OpenAI/Voyage (embeddings)
  └─ x402 Protocol (payments)
```

---

## Summary

Pagga is a **sophisticated multi-agent AI platform** that combines:

✅ **7 specialized agents** (CFO, Legal, Compliance, Formation, Payroll, Intelligence, Internal CFO)
✅ **40+ domain-specific tools** across finance, legal, and blockchain
✅ **RAG-powered memory** with vector search and institutional knowledge
✅ **Hub-and-spoke orchestration** with Claude Opus 4.6 as coordinator
✅ **Crypto-native payments** (Solana, USDC, multi-sig, x402 protocol)
✅ **Guardrails & trust levels** for safe autonomous operation
✅ **Agent network protocol** for inter-agent marketplace ($0.002/message)
✅ **40+ report types** with auto-detection and export
✅ **Comprehensive audit trail** (all actions logged immutably)
✅ **Multi-layer security** (KYC/AML, OFAC, PEP, signatures, on-chain anchoring)

The architecture is designed for **scalability** (parallel execution), **safety** (guardrails, compliance), **cost-efficiency** (fast-path routing, hub mode), and **extensibility** (skill documents, network protocol, tool registry).

