# Pagga Legal Tech Backend - Architecture Documentation

> **Purpose**: This document describes the current implementation of Pagga's legal tech backend to help design an AI-powered legal agent for autonomous contract generation and management.

---

## Table of Contents
1. [System Overview](#system-overview)
2. [Core Architecture](#core-architecture)
3. [Current AI Integration (Claude)](#current-ai-integration)
4. [Contract Generation Flow](#contract-generation-flow)
5. [Data Models](#data-models)
6. [API Endpoints](#api-endpoints)
7. [Current Limitations](#current-limitations)
8. [Proposed AI Agent Enhancements](#proposed-ai-agent-enhancements)

---

## System Overview

**Tech Stack:**
- **Language**: Go (Golang)
- **Framework**: Gin (HTTP router)
- **Database**: PostgreSQL with GORM ORM
- **AI Provider**: Anthropic Claude API (Messages API)
- **Auth**: Privy (wallet + email authentication)
- **Email**: SMTP-based email service
- **Storage**: JSONB fields for flexible document storage

**Purpose**: Pagga is a legal tech platform that enables users to create, manage, sign, and share legal contracts through:
- Template-based contract generation
- AI-powered chat assistant for gathering contract details
- Multi-party digital signature workflow
- Contract sharing via secure tokens
- Email notifications for signature requests

---

## Core Architecture

### Directory Structure
```
pagga_backend/
├── app/
│   ├── cmd/main/main.go              # Entry point
│   ├── internal/
│   │   ├── controller/               # HTTP handlers
│   │   │   ├── contracts.go          # Contract CRUD + signing
│   │   │   ├── chat.go               # AI chat endpoints
│   │   │   ├── companies.go          # Company management
│   │   │   ├── invoices.go           # Invoice management
│   │   │   └── route.go              # Route registration
│   │   ├── services/                 # Business logic
│   │   │   ├── chat.go               # Claude AI integration
│   │   │   ├── contract_generator.go # Template-based generation
│   │   │   ├── email.go              # Email notifications
│   │   │   └── container.go          # DI container
│   │   ├── storage/                  # Database repositories
│   │   │   ├── contract_repository.go
│   │   │   ├── template_repository.go
│   │   │   ├── user_repository.go
│   │   │   └── ...
│   │   ├── models/                   # Data models
│   │   │   ├── contracts_core.go     # Contract, Party, Signature models
│   │   │   ├── template.go           # Template model
│   │   │   ├── user.go               # User model
│   │   │   └── ...
│   │   ├── config/                   # Configuration
│   │   └── db/                       # Database connection
│   └── pkg/
│       └── logging/                  # Logging utilities
```

### Service Layer Pattern
- **Controllers**: Handle HTTP requests/responses, validation
- **Services**: Business logic, external API calls (Claude, SMTP)
- **Storage/Repositories**: Database operations
- **Models**: Data structures with GORM tags

---

## Current AI Integration (Claude)

### Chat Service (`services/chat.go`)

**Claude API Configuration:**
```go
Model: claude-3-5-sonnet-20241022 (configurable)
Max Tokens: 1024-2048
Temperature: Not explicitly set (uses default)
```

**Two Main Functions:**

#### 1. **Interactive Chat** (`SendMessage`)
```go
// Endpoint: POST /api/v1/chat/message
// Purpose: Multi-turn conversation for gathering contract details

type SendMessageRequest struct {
    Message             string
    ConversationHistory []Message  // Previous turns
    Context             *ChatContext // Optional context
}

type ChatContext struct {
    ContractType string
    CompanyID    string
    TemplateID   string
}
```

**System Prompt** (Legal Assistant):
```
You are a helpful legal assistant specialized in contract generation
for the Pagga legal tech platform.

Your role is to:
1. Guide users through contract creation by asking relevant questions
2. Collect information about parties, terms, jurisdiction, etc.
3. Provide clear, concise responses
4. Suggest next steps in the contract creation process

When helping users create contracts:
- Ask one question at a time to avoid overwhelming the user
- Be specific about what information you need
- Provide examples when helpful
- Validate that you have all necessary information before suggesting
  contract generation

Available contract types:
- NDA (Non-Disclosure Agreement)
- Employment Agreement
- Consulting Agreement
- Service Agreement
- Advisor Agreement
- SAFE (Simple Agreement for Future Equity)

Always maintain a professional yet friendly tone.
```

#### 2. **Contract Questions Generator** (`GenerateContractQuestions`)
```go
// Endpoint: POST /api/v1/chat/questions
// Purpose: Generate initial onboarding questions for a specific contract type

type GenerateQuestionsRequest struct {
    ContractType string // e.g., "NDA", "Employment Agreement"
}
```

**Response Structure:**
```go
type ChatResponse struct {
    Content      string   // Claude's response text
    StopReason   string   // Why generation stopped
    Suggestions  []string // Optional suggestions (not populated yet)
    NextQuestion string   // Optional next question (not populated yet)
}
```

### Current AI Workflow
1. **User** selects contract type on frontend
2. **Frontend** calls `/api/v1/chat/questions` to get initial questions
3. **Claude** responds with first question (e.g., "Who are the parties?")
4. **User** responds, frontend calls `/api/v1/chat/message` with history
5. **Claude** asks follow-up questions, validates information
6. **User** manually triggers contract creation when ready
7. **Backend** calls `ContractGeneratorService` (not Claude) to generate final document

**⚠️ Key Limitation**: Claude is only used for conversational Q&A. The actual contract document generation uses hardcoded templates in `contract_generator.go`, not AI-generated content.

---

## Contract Generation Flow

### Current Flow (Template-Based)

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. USER SELECTS CONTRACT TYPE                                  │
│    Frontend: "I want to create an NDA"                         │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│ 2. CHAT SERVICE (Claude AI)                                    │
│    - Asks questions about parties, terms, jurisdiction          │
│    - Multi-turn conversation                                    │
│    - Validates information                                      │
│    Output: JSON parameters object                              │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│ 3. USER TRIGGERS CONTRACT CREATION                             │
│    POST /api/v1/contracts                                       │
│    {                                                            │
│      "templateId": "template-nda-001",                          │
│      "parameters": {                                            │
│        "title": "Mutual NDA",                                   │
│        "jurisdiction": "Delaware",                              │
│        ...                                                      │
│      },                                                         │
│      "parties": [                                               │
│        {"partyId": "alice@example.com", "role": 0, ...},      │
│        {"partyId": "bob@example.com", "role": 1, ...}         │
│      ]                                                          │
│    }                                                            │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│ 4. CONTRACT GENERATOR SERVICE (NOT AI)                         │
│    File: services/contract_generator.go                        │
│    - Hardcoded template strings                                 │
│    - Simple string interpolation                                │
│    - Switch statement for contract types                        │
│                                                                 │
│    Example output:                                              │
│    {                                                            │
│      "title": "Mutual NDA",                                     │
│      "template": "Non-Disclosure Agreement",                    │
│      "sections": [                                              │
│        {                                                        │
│          "heading": "Introduction",                             │
│          "content": "This Non-Disclosure Agreement..."          │
│        },                                                       │
│        {                                                        │
│          "heading": "Terms and Conditions",                     │
│          "content": "1. Confidential Information: ..."          │
│        }                                                        │
│      ],                                                         │
│      "jurisdiction": "Delaware",                                │
│      "parameters": {...}                                        │
│    }                                                            │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│ 5. SAVE TO DATABASE                                             │
│    - Status: DRAFT                                              │
│    - FileData: JSONB (the generated content above)             │
│    - Parties linked to contract                                │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│ 6. EMAIL NOTIFICATIONS (Async)                                 │
│    - Sends signature request emails to all parties             │
│    - Includes contract URL                                      │
│    - SMTP disabled in dev (logs only)                          │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│ 7. SIGNATURE WORKFLOW                                           │
│    - Parties receive emails with links                          │
│    - Each party signs via POST /contracts/:id/sign             │
│    - Signatures stored in JSONB with SHA-256 fileHash          │
│    - Status updates: DRAFT → PARTIALLY_SIGNED → SIGNED         │
└─────────────────────────────────────────────────────────────────┘
```

### Contract Generator Code (Current Implementation)

**File**: `services/contract_generator.go`

```go
func (s *ContractGeneratorService) GenerateContract(
    template *models.Template,
    parameters map[string]interface{},
    parties []*models.ContractParty,
) (map[string]interface{}, error) {

    title, _ := parameters["title"].(string)
    if title == "" {
        title = template.Name
    }

    jurisdiction, _ := parameters["jurisdiction"].(string)
    if jurisdiction == "" {
        jurisdiction = "Delaware"
    }

    // Hardcoded sections
    content := map[string]interface{}{
        "title": title,
        "template": template.Name,
        "generated_at": time.Now().Format(time.RFC3339),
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

func (s *ContractGeneratorService) generateTerms(
    template *models.Template,
    parameters map[string]interface{},
    jurisdiction string,
) string {
    terms := fmt.Sprintf("This agreement is governed by the laws of %s.\n\n", jurisdiction)

    // Hardcoded switch statement for different contract types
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

    // ... more hardcoded templates

    default:
        terms += `1. Obligations: Each party agrees to fulfill their obligations as specified.
2. Term: This agreement is effective from the date of signing.
3. Termination: Terms for terminating this agreement as mutually agreed.
4. Governing Law: This agreement is governed by applicable law.`
    }

    return terms
}
```

**⚠️ Problem**: This is not scalable or intelligent. It's just string templates with basic interpolation.

---

## Data Models

### Contract Model
```go
type Contract struct {
    ID             uint              // DB primary key
    ExternalID     string            // UUID for public references
    TemplateID     string            // Reference to template (e.g., "template-nda-001")
    CreatorID      string            // User ID of contract creator
    SignatoriesIDs pq.StringArray    // Array of user IDs who need to sign
    Status         ContractStatus    // DRAFT, READY_FOR_SIGN, PARTIALLY_SIGNED, SIGNED, etc.
    Parameters     JSONB             // Flexible JSON for contract-specific params
    FileData       JSONB             // The generated contract content (sections, text)
    FileHash       string            // SHA-256 hash for signature verification
    Metadata       JSONB             // Additional metadata
    ContractKey    string            // Optional business key
    Parties        []ContractParty   // Related parties (GORM association)
    CreatedAt      time.Time
    UpdatedAt      time.Time
}

type ContractStatus string
const (
    ContractStatusDraft           ContractStatus = "DRAFT"
    ContractStatusReadyForSign    ContractStatus = "READY_FOR_SIGN"
    ContractStatusPartiallySigned ContractStatus = "PARTIALLY_SIGNED"
    ContractStatusSigned          ContractStatus = "SIGNED"
    ContractStatusDeclined        ContractStatus = "DECLINED"
    ContractStatusExpired         ContractStatus = "EXPIRED"
    ContractStatusCancelled       ContractStatus = "CANCELLED"
)
```

### ContractParty Model
```go
type ContractParty struct {
    ID         uint
    PartyID    string  // Email or user ID
    Parameters JSONB   // Party-specific data (name, email, entity_name, etc.)
    Role       int     // Numeric role (0, 1, 2...)
    RoleName   string  // "Disclosing Party", "Receiving Party", etc.
    Type       string  // "individual", "company"
    LevelName  string  // Hierarchical level if needed
    ContractID uint    // Foreign key to Contract
    PhotoURL   string  // User profile photo (enriched from User model)
}
```

### Template Model
```go
type Template struct {
    ID         uint
    ExternalID string  // e.g., "template-nda-001"
    Name       string  // e.g., "Non-Disclosure Agreement"
    // ... other fields
}
```

### Signature Model
```go
type ContractSignature struct {
    ID         uint
    ContractID uint    // Foreign key to Contract
    Signatures JSONB   // Structure: { fileHash, signatures: [{userId, signatureData, signedAt}] }
}

type SignatureData struct {
    FileHash   string
    Signatures []UserSignature
}

type UserSignature struct {
    UserID        string  // Email or user ID
    SignatureData string  // Base64 signature data
    SignedAt      string  // RFC3339 timestamp
}
```

### User Model
```go
type User struct {
    ID                     uint
    Email                  string
    EmailVerified          bool
    PrivyUserID            string  // Privy auth integration
    ContractsRemaining     int     // Credit/quota system
    FirstName              string
    LastName               string
    PhotoURL               string
    // ... other auth fields
}
```

---

## API Endpoints

### Contract Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/contracts` | List all contracts for authenticated user |
| `POST` | `/api/v1/contracts` | Create new contract (triggers generation + emails) |
| `GET` | `/api/v1/contracts/:id` | Get contract details |
| `PUT` | `/api/v1/contracts/:id` | Update contract (creator only) |
| `DELETE` | `/api/v1/contracts/:id` | Delete contract (creator only) |
| `PUT` | `/api/v1/contracts/:id/status` | Update contract status |
| `POST` | `/api/v1/contracts/:id/sign` | Sign contract (adds signature) |
| `GET` | `/api/v1/contracts/:id/signatures` | Get all signatures for contract |
| `POST` | `/api/v1/contracts/:id/request-signatures` | Resend signature request emails |
| `POST` | `/api/v1/contracts/:id/share` | Share contract via email |
| `GET` | `/api/v1/contracts/by-category` | Get contracts grouped by status |
| `GET` | `/api/v1/contracts/pending` | Get unsigned contracts shared with user |
| `GET` | `/api/v1/contracts/search` | Search contracts with filters |

### Chat Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/chat/message` | Send message to Claude (with history) |
| `POST` | `/api/v1/chat/questions` | Generate initial questions for contract type |

### Template Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/templates` | List all available templates |

### Authentication
- Uses **Privy** for wallet + email auth
- JWT-based authentication via `Authorization: Bearer <token>` header
- Middleware extracts `user_id` from JWT and injects into Gin context

---

## Current Limitations

### 1. **Contract Generation is Not AI-Powered**
- Claude is only used for conversational Q&A
- Actual document generation uses hardcoded Go templates
- Limited to predefined contract types (NDA, SAFE, Employment, Consulting)
- Cannot handle custom clauses or complex negotiations

### 2. **No Document Understanding**
- Backend cannot parse or analyze existing contracts
- No extraction of terms from uploaded PDFs
- No comparison between contract versions

### 3. **No Legal Knowledge Base**
- Claude operates with generic system prompts
- No jurisdiction-specific legal guidance
- No integration with legal databases or case law

### 4. **Manual Workflow**
- User must manually trigger contract creation after chat
- No autonomous agent that can generate contracts from chat alone
- No automatic clause selection based on conversation

### 5. **Limited Template System**
- Templates are hardcoded in Go switch statements
- No dynamic template management
- No template versioning or customization

### 6. **No RAG (Retrieval-Augmented Generation)**
- No vector database for legal precedents
- No company-specific contract history analysis
- No clause library or recommendations

### 7. **Single-Turn Document Generation**
- Cannot iteratively refine contract with user feedback
- No "draft → review → revise" loop

---

## Proposed AI Agent Enhancements

### Goal: Build an Autonomous Legal Agent
The agent should be able to:
1. **Gather information** via conversational AI (already done)
2. **Generate high-quality legal documents** using Claude with extended context
3. **Recommend clauses** based on jurisdiction, industry, and risk profile
4. **Iterate on drafts** with user feedback
5. **Analyze uploaded contracts** and suggest improvements
6. **Learn from company history** using RAG

### Phase 1: Replace Hardcoded Generator with Claude

**Current**: `contract_generator.go` with switch statements
**Proposed**: Call Claude API with a specialized contract generation prompt

```go
func (s *ContractGeneratorService) GenerateContract(
    template *models.Template,
    parameters map[string]interface{},
    parties []*models.ContractParty,
) (map[string]interface{}, error) {

    // Build context from parameters
    contextPrompt := buildContractGenerationPrompt(template, parameters, parties)

    // Call Claude with extended context
    claudeReq := claudeRequest{
        Model:     "claude-3-5-sonnet-20241022",
        MaxTokens: 8000,  // Longer for full contract
        Messages: []Message{
            {
                Role:    "user",
                Content: contextPrompt,
            },
        },
        System: legalContractGenerationSystemPrompt,
    }

    response, err := s.callClaudeAPI(ctx, claudeReq)
    // Parse response into structured sections
    // Return as JSONB content
}
```

**System Prompt** (Legal Contract Generator):
```
You are an expert legal contract generator for the Pagga platform.

Given a contract type, parties, and key terms, generate a complete,
professionally structured legal document with:
- Standard legal language appropriate for the jurisdiction
- Clear section headings (Recitals, Definitions, Obligations, etc.)
- Properly formatted clauses
- Signature blocks
- Boilerplate provisions (governing law, severability, amendments)

Output as structured JSON:
{
  "title": "...",
  "sections": [
    {"heading": "Recitals", "content": "WHEREAS..."},
    {"heading": "Definitions", "content": "..."},
    ...
  ]
}

Important: Generate legally sound language. Do not include [PLACEHOLDER]
text. All terms should be specific and complete.
```

### Phase 2: Add RAG for Legal Knowledge

**Components**:
1. **Vector Database** (e.g., Pinecone, Weaviate, or pgvector)
2. **Embeddings** of:
   - Previous contracts in company history
   - Standard clause library by jurisdiction
   - Legal precedents and best practices
3. **Retrieval during generation**:
   - Find similar contracts
   - Retrieve relevant clauses
   - Inject into Claude context

```go
type RAGService interface {
    FindSimilarContracts(ctx context.Context, query string, limit int) ([]Contract, error)
    FindRelevantClauses(ctx context.Context, contractType string, jurisdiction string) ([]Clause, error)
    StoreContractEmbedding(ctx context.Context, contract *Contract) error
}
```

### Phase 3: Iterative Refinement Agent

**Flow**:
1. Agent generates initial draft
2. User provides feedback: "Add a non-compete clause" or "Increase liability cap"
3. Agent calls Claude again with:
   - Original draft
   - User feedback
   - Retrieved relevant clauses
4. Agent generates revised draft
5. Repeat until user approves

**New Endpoint**:
```go
// POST /api/v1/contracts/:id/revise
type ReviseContractRequest struct {
    ContractID string
    Feedback   string  // Natural language
}
```

### Phase 4: Document Analysis Agent

**Use Cases**:
- Upload existing contract (PDF/DOCX)
- Agent extracts key terms, parties, dates
- Agent identifies risks or unusual clauses
- Agent suggests improvements

**New Endpoints**:
```go
// POST /api/v1/contracts/analyze
type AnalyzeContractRequest struct {
    FileURL   string  // Link to uploaded file
    FileBytes []byte  // Or raw bytes
}

type AnalyzeContractResponse struct {
    ExtractedTerms map[string]interface{}
    Risks          []RiskAnalysis
    Suggestions    []Suggestion
}
```

### Phase 5: Autonomous Negotiation Agent

**Goal**: Agent can negotiate terms on behalf of user

**Flow**:
1. User A creates contract
2. User B receives contract, provides counter-proposal via chat
3. Agent parses counter-proposal, updates contract
4. Agent notifies User A of changes
5. Agent facilitates back-and-forth until agreement

**Challenges**:
- Multi-party state management
- Diff tracking for contract versions
- Approval workflows

---

## Technical Recommendations for AI Agent

### 1. Use Extended Context Models
- **Claude 3.5 Sonnet**: 200K context window
- Allows including: contract history + legal knowledge + current draft + feedback

### 2. Structured Output with Tool Use
- Use Claude's **tool calling** feature to enforce JSON structure
- Define tools like: `generate_contract_section`, `add_clause`, `revise_clause`

### 3. Prompt Engineering Best Practices
- **Role definition**: "You are a Delaware corporate lawyer specializing in..."
- **Examples**: Include 2-3 example contracts in prompt
- **Constraints**: "Never generate placeholders. Always include specific dates."
- **Output format**: Strict JSON schema

### 4. Add Async Job Processing
- Contract generation can take 10-30 seconds
- Use **background jobs** (e.g., with Go channels or Redis queue)
- Return job ID immediately, poll for completion

```go
// POST /api/v1/contracts (returns immediately)
{
  "job_id": "job-123-abc",
  "status": "processing"
}

// GET /api/v1/contracts/jobs/:job_id (poll for status)
{
  "job_id": "job-123-abc",
  "status": "completed",
  "contract_id": "contract-456-def"
}
```

### 5. Add Versioning
- Store each revision as a new `ContractVersion` record
- Link to parent contract
- Enable rollback and diff viewing

```go
type ContractVersion struct {
    ID         uint
    ContractID uint
    Version    int      // 1, 2, 3...
    FileData   JSONB    // Full content snapshot
    ChangeSummary string // AI-generated summary of changes
    CreatedAt  time.Time
}
```

### 6. Add Logging and Observability
- Log all Claude API calls (tokens, latency, errors)
- Track contract generation success rate
- Monitor token usage for cost control

---

## Example: Enhanced Contract Creation with AI Agent

### Current Flow (Manual)
```
User → Chat with Claude → Manually copy params → POST /contracts → Hardcoded template
```

### Proposed Flow (Autonomous Agent)
```
User → Chat with Claude → Agent triggers contract generation automatically
      ↓
Agent:
  1. Calls RAG service to find similar contracts
  2. Retrieves relevant clauses from vector DB
  3. Builds enriched context for Claude
  4. Calls Claude with 8K max tokens to generate full document
  5. Parses response into structured sections
  6. Saves as DRAFT with version 1
  7. Notifies user via WebSocket or email
      ↓
User reviews draft → Provides feedback via chat
      ↓
Agent:
  1. Loads contract version 1
  2. Calls Claude with: [v1 content] + [user feedback] + [relevant clauses]
  3. Generates version 2
  4. Saves with change summary
      ↓
User approves → Agent updates status to READY_FOR_SIGN → Sends emails
```

---

## Prompt Template for Claude Web

Use this prompt when working with Claude (web version) to start building the agent:

```
I'm building an AI-powered legal contract generation agent for a platform called Pagga.

Current implementation:
- Go backend with PostgreSQL
- Claude AI is used for conversational Q&A only
- Actual contract generation uses hardcoded Go templates (not AI-generated)
- Supports contract types: NDA, Employment, SAFE, Consulting

Your task:
Design an autonomous AI agent that can:
1. Generate complete legal contracts using Claude API (replace hardcoded templates)
2. Use RAG to retrieve relevant clauses from a knowledge base
3. Iteratively refine contracts based on user feedback
4. Analyze uploaded contracts and suggest improvements

Questions:
1. What should the system prompt be for Claude when generating contracts?
2. How should I structure the prompt to ensure consistent JSON output?
3. Should I use streaming or single completion for contract generation?
4. How can I implement RAG with pgvector in Go?
5. What's the best way to handle multi-turn contract refinement?
6. How do I extract structured data from Claude's responses reliably?

Context from the codebase is in the attached markdown file (LEGAL_TECH_BACKEND_ARCHITECTURE.md).
```

---

## Conclusion

**Current State**: Pagga has a working legal tech platform with chat-based contract creation, but document generation is hardcoded.

**Next Steps**:
1. Replace `contract_generator.go` with Claude-powered generation
2. Add RAG for legal knowledge retrieval
3. Implement iterative refinement workflow
4. Build document analysis capabilities
5. Add versioning and diff tracking

This document provides the foundation for designing an intelligent legal agent that can autonomously create, refine, and manage contracts.

---

**Document Version**: 1.0
**Date**: 2026-02-10
**Author**: AI Documentation Assistant
**Purpose**: Guide AI agent development for Pagga legal tech platform
