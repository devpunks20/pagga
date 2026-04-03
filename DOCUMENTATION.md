# Pagga — Complete Technical & Product Documentation

> **Legal & Banking Infrastructure for Crypto Companies**

Pagga is an all-in-one platform that provides AI-powered contracts, on-chain e-signatures, unified crypto + fiat financial analytics, treasury management, compliance screening, and team collaboration — purpose-built for Web3-native companies.

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Features](#2-features)
3. [Technology Stack](#3-technology-stack)
4. [System Architecture](#4-system-architecture)
5. [Backend (Go API)](#5-backend-go-api)
6. [Frontend (Next.js Dashboard)](#6-frontend-nextjs-dashboard)
7. [AI Agent Runtime System](#7-ai-agent-runtime-system)
8. [Blockchain & Payment Integrations](#8-blockchain--payment-integrations)
9. [Authentication & Authorization](#9-authentication--authorization)
10. [Database Schema](#10-database-schema)
11. [API Reference](#11-api-reference)
12. [Infrastructure & Deployment](#12-infrastructure--deployment)
13. [Third-Party Partners & Integrations](#13-third-party-partners--integrations)
14. [Environment Configuration](#14-environment-configuration)
15. [Landing Page](#15-landing-page)

---

## 1. Product Overview

### What is Pagga?

Pagga is a vertical SaaS platform for crypto-native companies. It replaces the need for separate legal tools (DocuSign, Ironclad), banking dashboards (Mercury, Brex), compliance vendors, and AI assistants by unifying them into a single product with an AI agent layer on top.

### Target Users

- **Crypto startups** forming their first entity (LLC, C-Corp)
- **Web3 companies** managing partners, contractors, and investors
- **Founders** who need treasury visibility across wallets and bank accounts
- **Legal teams** generating SAFEs, NDAs, contractor agreements, and IP assignments
- **Finance teams** tracking cash flow, runway, and compliance across crypto + fiat

### Value Proposition

| Problem | Pagga Solution |
|---------|---------------|
| Legal documents are expensive and slow | AI generates SAFEs, NDAs, and contracts in seconds |
| E-signatures require third-party accounts | On-chain or email signatures, no account needed |
| Treasury is fragmented across wallets and banks | Unified dashboard with Solana wallets + Plaid bank connections |
| Compliance screening is manual | AI-powered KYC/AML screening with risk scores |
| Company formation is complex | Guided incorporation wizard with AI-generated formation documents |
| Financial analysis requires spreadsheets | Real-time health scores, cash flow charts, anomaly detection |

### Key Metrics (Landing Page)

- **12,000+** connected banks (via Plaid)
- **4 chains** supported: Ethereum, Polygon, Arbitrum, Base (+ Solana for treasury)
- **Claude AI** native platform
- **SAFE-ready** pre-built legal templates

---

## 2. Features

### 2.1 AI-Powered Contract Generation

Generate legally sound documents instantly using Claude AI. Supported document types:

| Document | Description | Agent |
|----------|-------------|-------|
| **SAFE** (Simple Agreement for Future Equity) | Fundraising instrument for startups | Legal Agent |
| **NDA** (Non-Disclosure Agreement) | Mutual or one-way confidentiality | Legal Agent |
| **Contractor Agreement** | Independent contractor engagement | Legal Agent |
| **IP Assignment** | Intellectual property transfer | Legal Agent |
| **Employment Agreement** | Full-time employment contracts | Legal Agent |
| **Operating Agreement** | LLC operating structure | Formation Agent |
| **Articles of Incorporation** | Corporate formation docs | Formation Agent |
| **Bylaws** | Corporate governance rules | Formation Agent |

**How it works:**
1. User describes what they need in natural language via the AI Assistant
2. Router Agent classifies the intent and routes to the Legal or Formation specialist
3. The specialist agent calls the appropriate tool (e.g., `generate_nda`, `generate_safe`)
4. The tool generates the document with company-specific details pre-filled
5. The document is stored as a Contract record with DRAFT status
6. User can review, edit, and proceed to signature collection

### 2.2 On-Chain E-Signatures

Multi-party contract signing with flexible delivery:

- **Email signatures**: Counterparties receive a link, sign without creating an account
- **Wallet signatures**: Sign with a connected crypto wallet (MetaMask, Coinbase Wallet, Rainbow, WalletConnect)
- **Configurable signing order**: Define required sequence of signatures
- **Public sharing**: Generate shareable links with expiry dates
- **Signature tracking**: Real-time status per signatory

**Contract Lifecycle:**
```
DRAFT → READY_FOR_SIGN → PARTIALLY_SIGNED → SIGNED → (DECLINED | EXPIRED | CANCELLED)
```

**Notification Events:**
- `CONTRACT_SHARED` — Contract shared with a recipient
- `SIGNATURE_REQUESTED` — Signature requested from a party
- `CONTRACT_SIGNED` — A party signed the contract
- `CONTRACT_FULLY_SIGNED` — All parties have signed
- `CONTRACT_STATUS_CHANGE` — Status transition

### 2.3 Treasury Management

Unified view of all company finances across crypto wallets and simulated bank accounts.

**Live Wallets (Solana):**
- Wallet creation via Privy embedded wallets (auto-created for email users)
- SOL and USDC balance tracking
- On-chain transaction history
- Solana Explorer integration (clickable tx hashes)

**Treasury Dashboard Features:**
- **Total balance** (USD equivalent) across all wallets
- **Balance chart** with income/expenses/net line graph over time
- **Quick actions**: Send Money, Transfer, Deposit, Request Payment, New Invoice
- **Corporate card** display with spending limits and agent assignment
- **Financial health score** (0-100) with sub-metrics:
  - Cash Flow score
  - Balance score
  - x402 Protocol status
- **AI Financial Insights** powered by the Intelligence agent

**Seed Treasury:** One-click devnet setup that:
1. Creates a Solana devnet wallet
2. Airdrops SOL
3. Mints test USDC
4. Populates demo transactions for testing

### 2.4 Payment Processing

Two payment rails are supported:

#### Coinbase x402 Protocol
- HTTP 402 Payment Required standard for on-chain payments
- Automatic settlement verification
- Idempotent payment processing (replay protection via header hashing)
- Free tier: 1,000 transactions/month
- Facilitator: `https://x402.coinbase.com`

**x402 Payment Flow:**
```
GET /x402/pay/{resource_type}/{resource_id}
  → No X-Payment header → 402 with payment_requirements
  → With X-Payment header → Verify → Record inflow → Update balance → 200 OK
```

#### Squads Grid (Stablecoin Treasury)
- Programmable smart accounts on Solana
- USDC-native accounts
- Spending limits (daily/weekly/monthly)
- Standing orders for recurring payments
- Payment intents for request flows
- Multi-signer support

### 2.5 Partner Management

Comprehensive CRM for managing business relationships:

- **Partner profiles** with 70+ fields including:
  - Legal name, DBA, industry, business type
  - Web3 indicators: blockchains, wallet addresses, smart contracts, tokens
  - Funding stage, employee count, annual revenue
  - Primary/tech/finance contacts
  - LinkedIn, website, logo
- **Status tracking**: Active, Pending, Invited, Inactive, Archived
- **Partner invitations**: Email-based invitation system with accept/decline flow
- **Onboarding methods**: Questionnaire (5-section guided), File upload (JSON/CSV), Manual entry
- **Statistics**: Total, Active, Invited, Web3 Native counts

### 2.6 AI Agent Marketplace

Discover and connect specialized AI agents to partners:

- Browse available agents by capability
- Connect agents to specific partners
- Configure agent behavior per partner
- Trigger agent execution with custom inputs
- Track agent task history and results

### 2.7 Company Incorporation

AI-guided entity formation workflow:

**Supported Entity Types:**
- LLC (Limited Liability Company)
- C-Corp (C Corporation)

**Supported Jurisdictions:**
- Delaware (most popular for startups)
- Wyoming (crypto-friendly)
- Other U.S. states

**Formation Wizard Steps:**
1. Company details (name, type, jurisdiction)
2. Founder information
3. Document generation (articles, bylaws/operating agreement)
4. Review and sign
5. Filing status tracking

**Formation Agent Tools:**
- `check_name_availability` — Search for business name conflicts
- `create_entity` — Create entity record
- `generate_formation_docs` — Generate articles, bylaws, operating agreement
- `get_entity_status` — Check formation status

### 2.8 Compliance & KYC/AML

Automated compliance screening for counterparties:

- **Screen counterparty**: KYC/AML check with risk scoring
- **Batch screening**: Screen multiple payees at once
- **KYC/AML statuses**: Pending, Clear, Flagged, Blocked
- **Risk scores**: Numeric risk assessment per entity
- **Compliance-first routing**: Compliance checks are blocking — no money movement without screening

### 2.9 Invoicing

Create and manage crypto-native invoices:

- **Invoice lifecycle**: DRAFT → SENT → PAID → OVERDUE → CANCELLED
- **Multi-currency**: USD, USDC, and other tokens
- **Line items**: Description, quantity, unit price, amount
- **Blockchain payment**: x402-powered payment collection
- **PDF export**: Generate professional PDF invoices via jspdf

### 2.10 Team Collaboration

Role-based access control for company teams:

| Role | Permissions |
|------|------------|
| **Owner** | Full access, manage team, delete company |
| **Admin** | Manage members, create contracts, sign |
| **Legal Counsel** | Create/edit contracts, sign, view |
| **Member** | View contracts, limited actions |

**Features:**
- Invite team members by email
- Resend invitations
- Update roles
- Permission matrix: canSignContracts, canCreateContracts, canEditContracts, canDeleteContracts, canInviteMembers, canManageTeam

### 2.11 Reimbursements

Employee expense tracking and approval:

- Submit reimbursement with receipt upload
- Category classification (Software, Hardware, Travel, Food, etc.)
- Manager approval/rejection workflow
- Payment tracking: Pending → Approved → Paid (or Rejected)

### 2.12 Notifications

Real-time notification system:

- Bell icon with unread badge count
- Polling interval: 30 seconds
- Notification types: Contract events, signature requests, sharing
- Mark as read (individual or all)
- Click-to-navigate to relevant page

### 2.13 Global Search

Platform-wide search accessible via Cmd+K / Ctrl+K:

- Search across: names, emails, companies, invoices, phone numbers
- Keyboard shortcut activation
- Modal overlay interface

### 2.14 AI Assistant (Chat Widget)

Always-available floating AI chat interface:

- **Floating button**: Bottom-right corner with sparkle icon and unread badge
- **Chat modes**: Normal (400x600px) and fullscreen
- **Contextual suggestions**: Dynamic quick actions based on conversation context
  - Fresh: "What's our runway?", "Check compliance", "Analyze finances"
  - Email detected: "Invite as partner", "Add manually", "Skip"
  - Confirmation: "Yes, confirm", "No, cancel"
  - Jurisdiction: "Delaware", "Wyoming", "Other"
- **Markdown rendering**: Bold, italic, bullet points, code blocks
- **Agent metadata**: Shows which specialist agent handled the request
- **Direct actions**: Can create partners, send invitations directly from chat

---

## 3. Technology Stack

### 3.1 Backend

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Go** | 1.25.0 | Primary backend language |
| **Gin** | latest | HTTP web framework |
| **GORM** | latest | ORM for PostgreSQL |
| **PostgreSQL** | 16-alpine | Primary database |
| **JWT** | golang-jwt/v5 | Token-based authentication |
| **Swagger/Swag** | latest | API documentation generation |
| **solana-go** | gagliardetto | Solana blockchain SDK |
| **x402/go** | coinbase | Payment protocol library |
| **mail.v2** | gopkg.in | SMTP email delivery |

### 3.2 Frontend (Dashboard)

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Next.js** | 15.1.6 | React meta-framework (App Router) |
| **React** | 19.2.1 | UI library (concurrent rendering) |
| **TypeScript** | 5.9.3 | Type safety |
| **Tailwind CSS** | 3.4.18 | Utility-first CSS |
| **Privy React Auth** | 3.13.1 | Web3 authentication |
| **Axios** | 1.13.4 | HTTP client |
| **Zustand** | 5.0.9 | Lightweight state management |
| **Framer Motion** | 12.23.25 | Animations and transitions |
| **Recharts** | 3.5.1 | Financial charts and graphs |
| **Lucide React** | 0.555.0 | 555+ SVG icon library |
| **jspdf** | 4.1.0 | Client-side PDF generation |
| **next-themes** | 0.4.6 | Dark/light mode theming |
| **Anthropic SDK** | 0.73.0 | Claude AI client |
| **class-variance-authority** | 0.7.1 | Component variant management |

### 3.3 Frontend (Contract Test App)

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Vite** | latest | Build tool |
| **React** | 18.2.0 | UI library |
| **@react-pdf/renderer** | latest | PDF document generation |
| **@noble/hashes** | latest | Cryptographic hashing |
| **react-router-dom** | latest | Client-side routing |
| **Privy React Auth** | latest | Wallet authentication |

### 3.4 Landing Page

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Next.js** | 15.1.6 | Static site generation |
| **React** | 19.2.1 | UI framework |
| **Tailwind CSS** | 3.4.17 | Styling |

### 3.5 Infrastructure

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Docker** | latest | Containerization |
| **Docker Compose** | latest | Multi-service orchestration |
| **Nginx** | alpine | Reverse proxy and static serving |
| **PostgreSQL** | 16-alpine | Database server |

### 3.6 AI

| Technology | Model | Purpose |
|-----------|-------|---------|
| **Claude AI (Anthropic)** | claude-sonnet-4-5-20250929 | Agent routing, document generation, financial analysis |

---

## 4. System Architecture

### 4.1 High-Level Architecture

```
                    ┌─────────────────────────────────────────────────────┐
                    │                    NGINX PROXY                       │
                    │              stage.pagga.io (:8007)                  │
                    │                                                      │
                    │  /api/v1/*  ──────►  pagga_backend (:8006)          │
                    │  /webhook/* ──────►  pagga_backend (:8006)          │
                    │  /          ──────►  pagga_appfront (:80)           │
                    │  /test-front ─────►  pagga_frontend (:80)          │
                    └─────────────────────────────────────────────────────┘
                                            │
                    ┌───────────────────────┼───────────────────────┐
                    │                       │                       │
            ┌───────▼───────┐     ┌────────▼────────┐    ┌────────▼────────┐
            │   Appfront    │     │    Backend (Go)  │    │ Frontend-Test   │
            │   Next.js 15  │     │    Gin + GORM    │    │  Vite + React   │
            │   React 19    │     │                  │    │  Contracts App  │
            │   Dashboard   │     │  50+ API routes  │    │                 │
            └───────────────┘     │  20+ services    │    └─────────────────┘
                                  │  6 AI agents     │
                                  └────────┬─────────┘
                                           │
                    ┌──────────────────────┼──────────────────────┐
                    │                      │                      │
            ┌───────▼───────┐    ┌────────▼────────┐   ┌────────▼────────┐
            │  PostgreSQL   │    │   Claude API     │   │  External APIs  │
            │   16-alpine   │    │   (Anthropic)    │   │  Privy, Solana  │
            │   Port 5436   │    │  Tool-calling    │   │  Grid, x402     │
            └───────────────┘    └──────────────────┘   └─────────────────┘
```

### 4.2 Service Architecture

The Go backend follows a layered architecture:

```
Controller Layer (HTTP handlers)
        │
        ▼
Service Layer (Business logic)
        │
        ▼
Storage Layer (Repository pattern)
        │
        ▼
Database Layer (GORM + PostgreSQL)
```

**Service Container Pattern:** All services are initialized through a `ServiceContainer` that manages dependency injection.

### 4.3 Request Flow

```
Client Request
     │
     ▼
Nginx Reverse Proxy (CORS, routing)
     │
     ▼
Gin Router (middleware stack)
     │
     ├── Panic Recovery
     ├── Request Logging
     ├── Security Headers (HSTS, CSP, X-Frame-Options)
     ├── Body Size Limit (1MB)
     ├── Rate Limiting (600 req/min per IP)
     └── CORS
     │
     ▼
JWT Middleware (protected routes only)
     │
     ├── Extract Bearer token
     ├── Validate JWT claims
     ├── Resolve user_id → company_id
     └── Set context
     │
     ▼
Controller → Service → Storage → Database
```

---

## 5. Backend (Go API)

### 5.1 Project Structure

```
pagga_backend/
├── app/
│   ├── cmd/main/
│   │   └── main.go                    # Entry point, server initialization
│   └── internal/
│       ├── agentruntime/              # AI Agent orchestration system
│       │   ├── router.go             # Message routing & orchestration (~900 lines)
│       │   ├── executor.go           # Plan execution engine (~500 lines)
│       │   ├── registry.go           # Agent specifications (~600 lines)
│       │   ├── prompts.go            # System prompts (~1000 lines)
│       │   ├── tools.go              # Tool implementations (~1000+ lines)
│       │   ├── llm.go               # Claude API client (~150 lines)
│       │   ├── memory.go            # Context assembly (~100+ lines)
│       │   ├── guardrails.go        # Safety checks
│       │   └── types.go             # Data structures (~217 lines)
│       ├── config/
│       │   └── config.go            # Environment variable loading
│       ├── controller/               # HTTP route handlers (30+ files)
│       │   ├── route.go             # Route definitions (210 lines)
│       │   ├── auth.go              # Authentication endpoints
│       │   ├── contracts.go         # Contract CRUD
│       │   ├── treasury.go          # Treasury & x402
│       │   ├── agent_chat.go        # AI chat endpoints
│       │   ├── partners_agents.go   # Partner agent management
│       │   ├── notifications.go     # Notification endpoints
│       │   ├── privy_webhook.go     # Privy webhook handler
│       │   └── ...
│       ├── db/
│       │   └── pg.go                # PostgreSQL connection & migrations
│       ├── middleware/               # HTTP middleware
│       │   ├── jwt.go               # JWT validation
│       │   ├── rate_limiter.go      # Rate limiting (600/min)
│       │   ├── security_headers.go  # Security headers
│       │   ├── body_limit.go        # Request size limit
│       │   └── logger.go           # Request logging
│       ├── models/                   # GORM data models (16+ entities)
│       ├── services/                 # Business logic (20+ services)
│       │   ├── container.go         # Service container / DI
│       │   ├── auth.go             # Privy authentication
│       │   ├── jwt_service.go      # JWT generation/validation
│       │   ├── solana_service.go   # Solana RPC interactions
│       │   ├── grid_service.go     # Squads Grid API
│       │   ├── x402_service.go     # Coinbase x402 protocol
│       │   ├── privy_wallet.go     # Embedded wallet creation
│       │   ├── notification.go     # Notification management
│       │   ├── partner_service.go  # Partner CRUD + import
│       │   ├── chat.go            # Chat message handling
│       │   ├── formation_agent.go # Formation assistant
│       │   └── ...
│       └── storage/                  # Repository pattern (13 repositories)
│           ├── storage.go           # Storage initialization
│           ├── user_repository.go
│           ├── contract_repository.go
│           ├── partner_repository.go
│           └── ...
├── go.mod                            # Go module definition (Go 1.25.0)
├── go.sum                            # Dependency lock file
├── Dockerfile                        # Multi-stage Go build
└── README.md
```

### 5.2 Server Initialization

**File:** `app/cmd/main/main.go`

The server starts with the following sequence:
1. Initialize structured logging
2. Load config from environment variables
3. Validate `CLAUDE_API_KEY` (must start with `sk-ant-`)
4. Connect to PostgreSQL with connection pooling (max 25 connections)
5. Initialize storage layer (all 13 repositories)
6. Create service container (all 20+ services)
7. Configure Gin router with middleware stack
8. Register all routes (50+ endpoints)
9. Start HTTP server on configurable port (default: 8006)

### 5.3 Middleware Stack

| Middleware | Purpose | Configuration |
|-----------|---------|---------------|
| **Recovery** | Panic recovery with error response | Built-in |
| **Logger** | Request/response logging | Custom |
| **Security Headers** | HSTS, CSP, X-Frame-Options, etc. | Custom |
| **Body Limit** | Maximum request body size | 1MB |
| **Rate Limiter** | Request throttling per IP | 600 requests/minute |
| **CORS** | Cross-origin resource sharing | localhost + *.rpine.xyz |
| **JWT** | Token validation + company resolution | Protected routes only |

### 5.4 Database Connection

**Connection Pool Settings:**
- Max open connections: 25
- Max idle connections: 5
- Connection max lifetime: 5 minutes
- Idle timeout: 10 minutes

**Auto-migrations** run on startup for 99+ model types, including:
- Core: User, Contract, Template, Company, Invoice, Notification, TeamMember
- Agent Runtime: AgentRuntimeTask, AgentAuditLog, TrustState, ChatMessage
- Treasury: CompanyWallet, TreasuryBalance, TreasuryTransaction, X402Endpoint
- Formation: Entity, EntityMember, Filing, Workflow, WorkflowStep
- Partners: Partner, AIAgent, PartnerAgent, AgentTask

**Seeding:** Supported tokens (USDC, USDT, SOL, etc.) are seeded on startup.

---

## 6. Frontend (Next.js Dashboard)

### 6.1 Project Structure

```
appfront/
├── app/                              # Next.js App Router
│   ├── layout.tsx                   # Root layout (Privy + Theme providers)
│   ├── page.tsx                     # Redirect → /signup
│   ├── globals.css                  # Global styles + CSS variables
│   ├── login/page.tsx               # Login page
│   ├── signup/page.tsx              # Signup page with hero
│   ├── onboarding/page.tsx          # 5-step onboarding wizard
│   └── dashboard/
│       ├── layout.tsx               # Protected dashboard layout
│       ├── page.tsx                 # Overview / Home (treasury, charts, cards)
│       ├── partners/
│       │   ├── page.tsx             # Partners list + filters
│       │   ├── create/page.tsx      # Create partner
│       │   └── [id]/page.tsx        # Partner detail
│       ├── transactions/page.tsx    # Transaction history
│       ├── accounts/page.tsx        # Treasury wallets & accounts
│       ├── company/                 # Company profile
│       ├── settings/page.tsx        # User settings
│       ├── chat/page.tsx            # AI chat interface
│       ├── invoices/                # Invoice CRUD
│       ├── cards/page.tsx           # Virtual cards
│       ├── agents/page.tsx          # AI agents marketplace
│       ├── compliance/page.tsx      # Compliance tracking
│       ├── subscriptions/page.tsx   # Subscriptions
│       ├── team/page.tsx            # Team management
│       ├── legal/                   # Legal documents & templates
│       ├── billing/                 # Billing & reimbursements
│       └── notifications/           # Notification center
├── components/                       # 40+ React components
│   ├── layout/
│   │   ├── Sidebar.tsx              # Navigation sidebar (w-60, fixed)
│   │   └── Topbar.tsx               # Header with search, theme, notifications
│   ├── dashboard/
│   │   ├── FinancialModals.tsx      # Send/Transfer/Deposit/Request/Invoice modals
│   │   ├── StatsCard.tsx            # Metric card with trend indicator
│   │   └── DataManager.tsx          # Data loading utility
│   ├── ui/
│   │   ├── button.tsx               # Button variants (primary, secondary, ghost)
│   │   ├── card.tsx                 # Card wrapper components
│   │   ├── badge.tsx                # Status badges
│   │   ├── input.tsx                # Input field
│   │   ├── progress.tsx             # Progress bar
│   │   ├── toast.tsx                # Toast notifications
│   │   ├── GlassCard.tsx            # Glass-morphism card
│   │   ├── MentionInput.tsx         # @ mention autocomplete
│   │   └── alert-modal.tsx          # Confirmation modal
│   ├── chat/
│   │   └── AIAssistantWidget.tsx    # Floating AI chat (487 lines)
│   ├── cards/
│   │   └── CorporateCard.tsx        # Mock corporate card display
│   ├── charts/
│   │   └── BalanceChart.tsx          # Recharts line chart
│   ├── notifications/
│   │   └── NotificationDropdown.tsx  # Bell icon + dropdown
│   ├── auth/
│   │   ├── UserMenu.tsx             # User dropdown
│   │   └── LogoutModal.tsx          # Logout confirmation
│   ├── providers/
│   │   └── PrivyProvider.tsx        # Privy configuration
│   ├── search/
│   │   └── GlobalSearch.tsx         # Cmd+K search modal
│   ├── incorporate/                 # 7 incorporation wizard components
│   ├── formation/                   # 2 formation workflow components
│   ├── agents/
│   │   └── AgentsMarketplace.tsx    # Agent marketplace UI
│   ├── analytics/
│   │   └── AnalyticsDashboard.tsx   # Financial analytics
│   └── theme-provider.tsx           # Dark/light mode provider
├── hooks/
│   ├── useAuth.ts                   # Authentication hook (Privy + backend)
│   └── useChat.ts                   # Chat state hook
├── lib/
│   ├── api/                         # API client services
│   │   ├── index.ts                 # Central exports
│   │   ├── client.ts               # Axios instance with auth interceptors
│   │   ├── partners.ts             # Partners API (70+ field model)
│   │   ├── treasury.ts             # Treasury API (wallets, balances, payments)
│   │   ├── auth.ts                 # Authentication API
│   │   ├── chat.ts                 # Chat API
│   │   ├── contracts.ts            # Contracts API
│   │   ├── invoices.ts             # Invoices API
│   │   ├── notifications.ts        # Notifications API
│   │   ├── team.ts                 # Team API
│   │   ├── templates.ts            # Templates API
│   │   ├── agents.ts               # AI Agents API
│   │   ├── financial-analytics.ts  # Analytics API
│   │   └── incorporation.ts        # Formation API
│   ├── constants.ts                 # Navigation structure, blockchains
│   └── utils.ts                     # Utility functions
├── types/
│   └── api.ts                       # TypeScript API types (350+ lines)
├── package.json                     # Dependencies
├── tsconfig.json                    # TypeScript config
├── tailwind.config.ts               # Tailwind theme
├── next.config.js                   # Next.js config
├── postcss.config.js                # PostCSS setup
└── Dockerfile                       # Multi-stage Node.js build
```

### 6.2 Navigation Structure

The sidebar organizes pages into four sections:

**Main:**
- Overview (`/dashboard`)
- Transactions (`/dashboard/transactions`)
- Cards (`/dashboard/cards`)
- Accounts (`/dashboard/accounts`)

**Operations:**
- Invoices (`/dashboard/invoices`) — badge: 5
- Billing (`/dashboard/billing`)
- Reimbursements (`/dashboard/billing/reimbursements`) — badge: NEW
- Tasks (`/dashboard/tasks`) — coming soon
- Payroll (`/dashboard/payroll`) — coming soon
- Subscriptions (`/dashboard/subscriptions`) — coming soon

**Compliance & Legal:**
- Compliance (`/dashboard/compliance`) — coming soon
- Legal House (`/dashboard/legal`)
- AI Assistant (`/dashboard/chat`) — badge: NEW
- Partners (`/dashboard/partners`) — badge: NEW
- AI Agents (`/dashboard/agents`) — badge: NEW

**Company:**
- Company Details (`/dashboard/company`)
- Team (`/dashboard/team`) — badge: NEW
- Settings (`/dashboard/settings`)

### 6.3 API Client Architecture

The API client (`lib/api/client.ts`) implements:

- **Base URL**: Configurable via `NEXT_PUBLIC_API_URL`
- **Request interceptor**: Adds Bearer token from localStorage
- **Response interceptor**:
  - 401 handling: Auto-refresh tokens
  - Token queue: Prevents concurrent refresh attempts
  - Error normalization
- **Token storage keys**: `pagga_access_token`, `pagga_refresh_token`
- **Singleton pattern**: Single `apiClient` instance shared across all services

### 6.4 Theming

**Dark Mode (Default):**
- Background: `#000000` → `#0A0A0A` → `#111111` → `#1A1A1A`
- Text: `#FFFFFF` (primary), `#A1A1AA` (secondary), `#71717A` (tertiary)
- Accents: Purple `#A78BFA`, Cyan `#22D3EE`, Green `#34D399`, Yellow `#FBBF24`, Red `#F87171`
- Glass effects: `backdrop-blur` with semi-transparent backgrounds
- Custom animations: shimmer (skeleton loading), agent-pulse (AI avatar), progress-glow

**Fonts:**
- Sans: Inter
- Mono: JetBrains Mono, Fira Code

### 6.5 Dashboard Overview Page

The main dashboard page (`/dashboard`) contains:

1. **Welcome section** with user greeting
2. **Quick action buttons**: Send Money, Transfer, Deposit, Request, New Invoice
3. **Treasury Hero Banner**:
   - Live SOL/USDC balance (large display)
   - Network badge (Solana Devnet + x402 status)
   - Copyable wallet address with Explorer link
   - 3-column breakdown: SOL Treasury, USDC Balance, Net Flow
4. **Balance Chart**: Recharts line graph with income/expenses/net
5. **Corporate Card Section**: Mock card with spending limits
6. **Financial Health Score**: 0-100 with colored progress bar
7. **AI Financial Insights**: 3 info boxes powered by Intelligence agent
8. **Company Profile & Partners**: 2-column grid with top partners
9. **Accounts & Virtual Cards**: Live wallets + simulated accounts

---

## 7. AI Agent Runtime System

### 7.1 Overview

The Agent Runtime is a multi-agent orchestration system built on Claude AI. It receives natural language requests from founders, classifies intent, routes to specialist agents, executes tool calls, and synthesizes human-friendly responses.

**Location:** `pagga_backend/app/internal/agentruntime/`

### 7.2 Agent Architecture

```
Founder Message
       │
       ▼
┌──────────────────┐
│   Router Agent   │  ← Classifies intent, creates execution plan
│   (Orchestrator) │
└────────┬─────────┘
         │
    ┌────┼────┬────────┬──────────┬───────────┐
    ▼    ▼    ▼        ▼          ▼           ▼
  ┌───┐ ┌───┐ ┌───────┐ ┌────────┐ ┌────────┐ ┌──────────┐
  │CFO│ │Law│ │Comply │ │Payroll │ │Form   │ │Intel    │
  │💰 │ │📜 │ │🛡️     │ │💸      │ │🏛️     │ │📊       │
  └───┘ └───┘ └───────┘ └────────┘ └────────┘ └──────────┘
```

### 7.3 Specialist Agents

#### CFO Agent (💰)
**Purpose:** Treasury, payments, invoices, runway analysis

**Tools:**
| Tool | Description |
|------|-------------|
| `get_treasury_overview` | Wallets, balances, and transactions |
| `record_transaction` | Log inflow/outflow transactions |
| `get_wallet_info` | Wallet address + network details |
| `create_invoice` | Create invoice with x402 support |
| `calculate_runway` | Calculate runway based on burn rate |
| `analyze_cash_flow` | Cash flow analysis by period |
| `send_payment` | Send USDC/SOL via x402 protocol |

#### Legal Agent (📜)
**Purpose:** Contracts, NDAs, SAFEs, IP assignments, cap table

**Tools:**
| Tool | Description |
|------|-------------|
| `generate_nda` | Generate non-disclosure agreement |
| `generate_contractor_agreement` | Generate contractor agreement |
| `generate_safe` | Generate SAFE for fundraising |
| `generate_ip_assignment` | Generate IP assignment document |
| `initialize_cap_table` | Set up equity tracking |
| `update_cap_table` | Record equity events |
| `lookup_partner` | Check if partner exists |
| `send_partner_invitation` | Send partner invitation |

#### Compliance Agent (🛡️)
**Purpose:** KYC/AML screening, risk assessment

**Tools:**
| Tool | Description |
|------|-------------|
| `screen_counterparty` | KYC/AML check on a single entity |
| `batch_screen_payees` | Screen multiple entities at once |

#### Payroll Agent (💸)
**Purpose:** Contractor payments

**Tools:**
| Tool | Description |
|------|-------------|
| `setup_contractor` | Onboard a new contractor |
| `process_single_payment` | Process one-time payment |

#### Formation Agent (🏛️)
**Purpose:** Entity incorporation and formation

**Tools:**
| Tool | Description |
|------|-------------|
| `check_name_availability` | Search for business name conflicts |
| `create_entity` | Create entity record |
| `generate_formation_docs` | Generate articles, bylaws, operating agreement |
| `get_entity_status` | Check formation status |

#### Intelligence Agent (📊)
**Purpose:** Analytics, anomaly detection, team tracking

**Tools:**
| Tool | Description |
|------|-------------|
| `log_team_change` | Record hiring/departures |
| `detect_anomalies` | Flag unusual spending patterns |

### 7.4 Message Processing Pipeline

The Router processes each founder message through a 7-stage pipeline:

**Stage 1 — Continuation Detection** (`router.go:173-256`)
- Checks if the message is an answer to a previous agent question
- Detection signals: emails, names, simple answers ("yes"/"no"), affirmations
- Blocking signals: new-topic commands ("generate", "create", "send")
- If continuation: routes directly to the same agent, skipping classification

**Stage 2 — Fast-Path Detection** (`router.go:258-373`)
- Pattern matching for common queries (bypasses Claude LLM call)
- Pattern categories:
  - Formation: "incorporate", "formation status", "llc", "c-corp"
  - Legal: "nda", "safe", "contractor agreement", "ip assignment"
  - CFO: "runway", "treasury", "cash flow", "send payment"
  - Intelligence: "anomaly", "analytics", "team change"
- Handles ~80% of queries without LLM routing

**Stage 3 — Assemble Context** (`memory.go`)
- Pulls company data from database:
  - Company details (name, entity type, jurisdiction)
  - Trust states per agent (autonomy level 1-4)
  - Recent transactions (7-day window, max 20)

**Stage 4 — Route with LLM** (`router.go`)
- Sends message + context to Claude with RouterSystemPrompt
- Claude returns a JSON `TaskPlan` with:
  - Classification (primary/secondary intent, complexity, confidence)
  - Reasoning explanation
  - Ordered steps with dependencies

**Stage 5 — Execute Plan** (`executor.go`)
- Dependency graph execution:
  - Groups steps by priority
  - Checks dependencies before execution
  - Executes independent steps in parallel goroutines
  - Cascading cancellation on blocking failures
- Per-step execution:
  - Assembles agent-specific memory context
  - Builds multi-turn messages from chat history
  - Tool-calling loop (up to 5 iterations)
  - Guardrail checking for each tool call
  - Audit trail recording

**Stage 6 — Synthesize Response** (`router.go`)
- Claude converts raw tool results into a founder-facing message
- Uses SynthesisSystemPrompt for natural language generation
- Includes relevant data (amounts, dates, names)

**Stage 7 — Persist** (`router.go`)
- Saves to `agent_runtime_tasks` table
- Creates `agent_audit_log` entries
- Updates chat message history

**Fallback Routing** (`router.go:782-871`)
- Keyword-based routing when Claude API is unavailable
- Mirrors fast-path patterns
- Returns friendly error message if no match

### 7.5 Trust & Guardrails

**Trust Levels (per agent, per company):**

| Level | Name | Description |
|-------|------|-------------|
| 1 | Supervised | All tool calls require human approval |
| 2 | Guided | Soft guardrails, warnings but allows |
| 3 | Trusted | Most actions auto-approved |
| 4 | Autonomous | Full autonomy, only hard guardrails block |

**Guardrail Types:**
- **Hard guardrails**: Always block (e.g., payment > threshold without approval)
- **Soft guardrails**: Warn but allow (e.g., unusual transaction category)
- **Trust-level overrides**: Higher trust levels bypass soft guardrails

### 7.6 Intent Classification

| Intent | Description | Typical Agent |
|--------|-------------|---------------|
| `PAYMENT` | Money movement, payments, invoicing | CFO |
| `COMPLIANCE` | KYC/AML screening, risk checks | Compliance |
| `LEGAL` | Contracts, agreements, documents | Legal |
| `FORMATION` | Entity incorporation, formation | Formation |
| `REPORTING` | Analytics, dashboards, insights | Intelligence |
| `COMPOSITE` | Multi-domain requests | Multiple agents |

**Complexity Levels:**
- `single-agent` — One specialist handles the request
- `two-agent` — Two specialists collaborate (e.g., compliance + payment)
- `multi-agent` — Three or more specialists (e.g., screen + generate contract + send payment)

### 7.7 Critical Rules

1. **ONE QUESTION AT A TIME** — Agents must never ask multiple questions in a single response
2. **Compliance first** — Compliance checks are blocking; no money moves without screening
3. **Tool-based generation** — Documents must be generated via tools, never as chat text
4. **Conversation continuity** — Follow-up answers route to the same agent
5. **Max 8 steps** per execution plan
6. **5 tool iterations** max per agent execution

---

## 8. Blockchain & Payment Integrations

### 8.1 Solana

**SDK:** `gagliardetto/solana-go`

**Supported Networks:**
| Network | RPC Endpoint |
|---------|-------------|
| Mainnet | `https://api.mainnet-beta.solana.com` |
| Devnet | `https://api.devnet.solana.com` |
| Testnet | `https://api.testnet.solana.com` |

**Token Mint Addresses:**
| Token | Network | Mint Address |
|-------|---------|-------------|
| USDC | Mainnet | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` |
| USDC | Devnet | `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` |
| USDT | Mainnet | `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` |

**Capabilities:**
- `GetWalletBalance()` — Fetch SOL + all SPL token balances
- `GetTransactionHistory()` — Query on-chain transaction history
- Solana Explorer link generation for wallets and transactions

### 8.2 Coinbase x402 Protocol

**Purpose:** HTTP 402 Payment Required standard for automated on-chain payments.

**Configuration:**
- Facilitator: `https://x402.coinbase.com`
- Free tier: 1,000 transactions/month
- Supported tokens: USDC on Solana (extensible)

**Endpoints:**
| Method | Path | Description |
|--------|------|-------------|
| POST | `/x402/invoices` | Create payment invoice |
| POST | `/x402/invoices/:id/verify` | Verify payment |
| GET | `/x402/invoices/:id/status` | Get payment status |
| GET | `/x402/pay/:type/:id` | Public payment endpoint (no auth) |

**Payment Flow:**
1. Create x402 endpoint (invoice) with recipient address, token, amount
2. Client requests resource → receives 402 with `payment_requirements`
3. Client makes on-chain payment → sends `X-Payment` header
4. Server hashes header for idempotency → checks replay protection
5. Generates tx hash → marks as paid → records inflow → updates balance
6. Returns 200 OK

### 8.3 Squads Grid (Stablecoin Treasury)

**Purpose:** Programmable smart accounts on Solana for enterprise treasury management.

**API Base:** `https://developer-api.squads.so`

**Capabilities:**
| Method | Description |
|--------|-------------|
| `CreateAccount()` | Create smart account (email or multi-signer) |
| `GetBalances()` | Get USDC balances |
| `GetTransfers()` | Get transfer history |
| `CreatePaymentIntent()` | Create payment request |
| `CreateSpendingLimit()` | Set daily/weekly/monthly spend caps |
| `CreateStandingOrder()` | Create recurring payments |
| `CancelStandingOrder()` | Cancel standing order |

**Endpoints:**
| Method | Path | Description |
|--------|------|-------------|
| POST | `/grid/accounts` | Create Grid account |
| GET | `/grid/accounts/:addr/balances` | Get balances |
| GET | `/grid/accounts/:addr/transfers` | Get transfers |
| POST | `/grid/accounts/:addr/payment-intent` | Create payment intent |
| POST | `/grid/accounts/:addr/spending-limits` | Create spending limit |
| GET | `/grid/accounts/:addr/spending-limits` | Get limits |
| POST | `/grid/accounts/:addr/standing-orders` | Create standing order |
| GET | `/grid/accounts/:addr/standing-orders` | Get standing orders |
| DELETE | `/grid/accounts/:addr/standing-orders/:id` | Cancel order |

### 8.4 Privy (Wallet Infrastructure)

**Purpose:** Wallet-based authentication and embedded wallet creation.

**API URL:** `https://api.privy.io/v1`

**Authentication Methods:**
- Email + Magic Link
- Crypto Wallet (MetaMask, Coinbase Wallet, Rainbow, WalletConnect)
- OAuth (Google, Twitter/X, Discord)

**Embedded Wallets:**
- Auto-created for email users
- Ethereum wallet (auto-create)
- Solana wallet (auto-create, devnet)

**Supported EVM Chains:**
- Ethereum Mainnet
- Base
- Base Sepolia

**Webhook Events:**
- User creation
- Wallet creation
- Authentication events

---

## 9. Authentication & Authorization

### 9.1 Authentication Flow

```
User (Browser)
     │
     ├── 1. Privy Login (email/wallet/OAuth)
     │     └── Privy creates/returns user + embedded wallets
     │
     ├── 2. Frontend extracts primary linked account
     │     └── Priority: email > OAuth > wallet
     │
     ├── 3. POST /privy/authenticate
     │     └── Body: { linked_account_id, linked_account_type, privy_user_id, privy_wallet_address }
     │
     ├── 4. Backend creates/updates User record
     │     └── Returns: { access_token, refresh_token, expires_in, user }
     │
     └── 5. Tokens stored in localStorage
           ├── pagga_access_token
           └── pagga_refresh_token
```

### 9.2 JWT Token System

| Parameter | Value |
|-----------|-------|
| Algorithm | HS256 |
| Access Token TTL | 1440 minutes (24 hours) |
| Refresh Token TTL | 10080 minutes (7 days) |
| Claims | `user_id` (numeric or email) |

### 9.3 Company Resolution

The JWT middleware resolves the company context:
1. Extract `user_id` from JWT claims
2. Query `team_members` table for the user's company
3. Set `company_id` in request context
4. All subsequent queries scoped to this company

### 9.4 Token Refresh

The API client automatically handles token refresh:
1. Detect 401 response
2. Queue subsequent requests
3. Call `POST /auth/refresh` with refresh token
4. Update stored tokens
5. Replay queued requests with new token

---

## 10. Database Schema

### 10.1 Core Entities

#### Users
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| external_id | UUID | Public-facing ID |
| email | VARCHAR | User email |
| privy_user_id | VARCHAR | Privy user identifier |
| privy_wallet_address | VARCHAR | Primary wallet address |
| first_name | VARCHAR | First name |
| last_name | VARCHAR | Last name |
| username | VARCHAR | Username |
| photo_url | VARCHAR | Profile photo URL |

#### Companies
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| external_id | UUID | Public-facing ID |
| name | VARCHAR | Company name |
| legal_name | VARCHAR | Legal entity name |
| dba | VARCHAR | Doing business as |
| company_type | VARCHAR | LLC, C-Corp, etc. |
| industry | VARCHAR | Industry classification |
| tax_id | VARCHAR | EIN/Tax ID |
| user_id | BIGINT FK | Owner reference |

#### Partners (70+ fields)
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| external_id | UUID | Public-facing ID |
| legal_name | VARCHAR | Legal entity name |
| dba | VARCHAR | Doing business as |
| industry | VARCHAR | Industry |
| business_type | VARCHAR | Business type |
| is_web3_native | BOOLEAN | Web3 indicator |
| wallet_addresses | JSONB | Wallet address list |
| blockchains | TEXT[] | Supported blockchains |
| funding_stage | VARCHAR | Seed, Series A, etc. |
| status | VARCHAR | active/pending/invited/inactive/archived |
| profile_completion | VARCHAR | questionnaire/file_upload/manual |

#### Contracts
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| external_id | UUID | Public-facing ID |
| template_id | BIGINT FK | Template reference |
| creator_id | BIGINT FK | Creator user |
| status | VARCHAR | DRAFT/READY_FOR_SIGN/PARTIALLY_SIGNED/SIGNED/etc. |
| parameters | JSONB | Template parameter values |
| file_data | TEXT | Generated document content |
| metadata | JSONB | Additional metadata |

#### Invoices
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| invoice_number | VARCHAR | Human-readable number |
| company_id | BIGINT FK | Issuing company |
| customer_name | VARCHAR | Customer name |
| amount | DECIMAL | Invoice amount |
| currency | VARCHAR | USD/USDC |
| status | VARCHAR | DRAFT/SENT/PAID/OVERDUE/CANCELLED |
| items | JSONB | Line items array |
| due_date | TIMESTAMP | Payment due date |

### 10.2 Treasury Entities

#### CompanyWallet
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| company_id | BIGINT FK | Company reference |
| address | VARCHAR | Wallet address |
| network | VARCHAR | solana/ethereum |
| is_primary | BOOLEAN | Primary wallet flag |
| label | VARCHAR | Display label |

#### TreasuryBalance
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| wallet_id | BIGINT FK | Wallet reference |
| token | VARCHAR | USDC/SOL/etc. |
| balance | DECIMAL | Token amount |
| usd_value | DECIMAL | USD equivalent |

#### TreasuryTransaction
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| company_id | BIGINT FK | Company reference |
| type | VARCHAR | inflow/outflow |
| category | VARCHAR | payroll/invoice_payment/filing_fee/etc. |
| amount | DECIMAL | Transaction amount |
| token | VARCHAR | Token used |
| status | VARCHAR | pending/confirmed/settled |
| tx_hash | VARCHAR | On-chain transaction hash |
| x402_payment_id | VARCHAR | x402 settlement reference |

### 10.3 Agent Runtime Entities

#### AgentRuntimeTask
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| agent_id | VARCHAR | Specialist agent ID |
| action | VARCHAR | Action performed |
| input | JSONB | Input parameters |
| output | JSONB | Output results |
| status | VARCHAR | pending/running/completed/failed/needs_approval/blocked |
| depends_on | JSONB | Dependency step IDs |
| tokens_used | INT | LLM tokens consumed |
| duration_ms | BIGINT | Execution time |

#### AgentAuditLog
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| task_id | BIGINT FK | Task reference |
| tool_name | VARCHAR | Tool that was called |
| parameters | JSONB | Tool input parameters |
| result | JSONB | Tool output |
| approved | BOOLEAN | Whether approved by guardrails |
| trust_level | INT | Trust level at execution time |

#### ChatMessage
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| company_id | BIGINT FK | Company reference |
| role | VARCHAR | user/assistant/system |
| content | TEXT | Message content |
| request_id | VARCHAR | Links messages to same request |
| created_at | TIMESTAMP | Indexed for retrieval |

#### TrustState
| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT PK | Auto-increment ID |
| company_id | BIGINT FK | Company reference |
| agent_id | VARCHAR | Specialist agent ID |
| level | INT | 1=Supervised, 2=Guided, 3=Trusted, 4=Autonomous |
| success_count | INT | Successful executions |
| correction_count | INT | User corrections |
| correction_rate | DECIMAL | Correction percentage |

---

## 11. API Reference

### 11.1 Public Endpoints (No Auth Required)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/privy/authenticate` | Authenticate with Privy credentials |
| POST | `/webhook/privy` | Privy webhook handler |
| POST | `/auth/refresh` | Refresh JWT tokens |
| GET | `/contracts/view/:token` | View contract by share token |
| GET | `/contracts/public/:token` | Public contract access |
| GET | `/invite/:token` | Get invitation details |
| GET | `/x402/pay/:type/:id` | x402 payment endpoint |

### 11.2 Protected Endpoints (JWT Required)

#### Users & Auth
| Method | Path | Description |
|--------|------|-------------|
| GET | `/users/me` | Current user profile |
| GET | `/users/me/status` | User status check |

#### Contracts (17 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/contracts` | List all contracts |
| POST | `/contracts` | Create contract |
| GET | `/contracts/search` | Search contracts |
| GET | `/contracts/by-status` | Filter by status |
| GET | `/contracts/by-category` | Filter by category |
| GET | `/contracts/pending` | Get pending contracts |
| GET | `/contracts/template/:templateId` | Get by template |
| GET | `/contracts/:id` | Get single contract |
| PUT | `/contracts/:id` | Update contract |
| DELETE | `/contracts/:id` | Delete contract |
| PUT | `/contracts/:id/status` | Update status |
| POST | `/contracts/:id/share` | Share contract |
| POST | `/contracts/:id/public-share` | Generate public link |
| POST | `/contracts/:id/upload` | Upload file |
| GET | `/contracts/:id/signatures` | Get signatures |
| POST | `/contracts/:id/sign` | Sign contract |
| POST | `/contracts/:id/request-signatures` | Request signatures |

#### Templates (4 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/templates` | List templates |
| GET | `/templates/:id` | Get template |
| POST | `/templates` | Create template |
| PUT | `/templates/:id` | Update template |

#### Companies (5 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/companies` | List companies |
| POST | `/companies` | Create company |
| GET | `/companies/:id` | Get company |
| PUT | `/companies/:id` | Update company |
| DELETE | `/companies/:id` | Delete company |

#### Team Management (9 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/team/members` | List team members |
| POST | `/team/members/invite` | Invite member |
| GET | `/team/members/:id` | Get member |
| PUT | `/team/members/:id` | Update member |
| PUT | `/team/members/:id/role` | Update role |
| DELETE | `/team/members/:id` | Remove member |
| POST | `/team/members/:id/resend-invite` | Resend invite |
| POST | `/team/invitations/:token/accept` | Accept invite |
| GET | `/team/me/permissions` | Get my permissions |

#### Invoices (6 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/invoices` | List invoices |
| POST | `/invoices` | Create invoice |
| GET | `/invoices/:id` | Get invoice |
| PUT | `/invoices/:id` | Update invoice |
| PUT | `/invoices/:id/status` | Update status |
| DELETE | `/invoices/:id` | Delete invoice |

#### Reimbursements (7 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/reimbursements` | List reimbursements |
| POST | `/reimbursements` | Create reimbursement |
| GET | `/reimbursements/:id` | Get reimbursement |
| PUT | `/reimbursements/:id` | Update reimbursement |
| POST | `/reimbursements/:id/approve` | Approve |
| POST | `/reimbursements/:id/reject` | Reject |
| POST | `/reimbursements/:id/receipt/upload` | Upload receipt |

#### AI Chat (5 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/chat/message` | Send message (basic chat) |
| POST | `/chat/questions` | Generate follow-up questions |
| POST | `/chat/agent/message` | Send to agent runtime |
| GET | `/chat/agent/history` | Get conversation history |
| GET | `/chat/agent/audit` | Get audit log |

#### Notifications (5 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/notifications` | List notifications |
| GET | `/notifications/unread` | Get unread |
| GET | `/notifications/summary` | Get summary |
| PUT | `/notifications/:id/read` | Mark read |
| PUT | `/notifications/read-all` | Mark all read |

#### Partners (18 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/partners` | Create partner |
| POST | `/partners/import` | Import from file |
| GET | `/partners` | List partners |
| GET | `/partners/external/:externalId` | Get by external ID |
| GET | `/partners/:id` | Get partner |
| PUT | `/partners/:id` | Update partner |
| DELETE | `/partners/:id` | Delete partner |
| POST | `/partners/invite` | Send invitation |
| POST | `/partners/invitation/:token/accept` | Accept invitation |
| POST | `/partners/invitation/:token/decline` | Decline invitation |
| GET | `/agents` | List marketplace agents |
| GET | `/agents/:id` | Get agent details |
| GET | `/partners/:id/agents` | List partner's agents |
| POST | `/partners/:id/agents` | Connect agent |
| DELETE | `/partners/:id/agents/:agentId` | Disconnect agent |
| PUT | `/partners/:id/agents/:agentId/config` | Update agent config |
| POST | `/partners/:id/agents/:agentId/trigger` | Trigger agent |
| GET | `/partners/:id/agents/:agentId/tasks` | Get agent tasks |

#### Incorporation (7 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/partners/:id/incorporate` | Start incorporation |
| GET | `/partners/:id/incorporate` | Get incorporation |
| PUT | `/partners/:id/incorporate` | Update incorporation |
| POST | `/partners/:id/incorporate/sign` | Sign documents |
| GET | `/partners/:id/incorporate/documents` | Get documents |
| GET | `/partners/:id/incorporate/documents/:docId/download` | Download document |
| GET | `/partners/:id/incorporate/documents/preview` | Preview document |

#### Treasury (6 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/treasury/overview` | Treasury overview |
| GET | `/treasury/transactions` | Get transactions (paginated) |
| GET | `/treasury/wallets` | Get wallets |
| POST | `/treasury/seed` | Seed devnet test data |
| POST | `/treasury/send` | Send payment |
| POST | `/treasury/request` | Request payment |

#### x402 (3 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/x402/invoices` | Create x402 invoice |
| POST | `/x402/invoices/:id/verify` | Verify payment |
| GET | `/x402/invoices/:id/status` | Get payment status |

#### Solana (3 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/solana/wallets/:address/balance` | Get wallet balance |
| GET | `/solana/wallets/:address/transactions` | Get transaction history |
| GET | `/solana/wallets/mock` | Get mock wallet data |

#### Grid (9 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/grid/accounts` | Create Grid account |
| GET | `/grid/accounts/:addr/balances` | Get balances |
| GET | `/grid/accounts/:addr/transfers` | Get transfers |
| POST | `/grid/accounts/:addr/payment-intent` | Create payment intent |
| POST | `/grid/accounts/:addr/spending-limits` | Create spending limit |
| GET | `/grid/accounts/:addr/spending-limits` | Get limits |
| POST | `/grid/accounts/:addr/standing-orders` | Create standing order |
| GET | `/grid/accounts/:addr/standing-orders` | Get standing orders |
| DELETE | `/grid/accounts/:addr/standing-orders/:id` | Cancel order |

#### Admin (1 endpoint)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/admin/wallets/provision` | Provision wallets |

**Total: 100+ API endpoints**

---

## 12. Infrastructure & Deployment

### 12.1 Docker Composition

```yaml
Services:
  pagga_backend        # Go API server (:8006)
  pagga_appfront       # Next.js dashboard (:80)
  pagga_frontend       # Vite contract app (:80)
  pagga_nginx_app      # Nginx reverse proxy (:8007→80)
  pagga_postgres       # PostgreSQL 16 (:5436)
```

### 12.2 Nginx Routing

| Path | Upstream | Timeout |
|------|----------|---------|
| `/api/v1/*` | `pagga_backend:8007` | 600s |
| `/webhook/privy` | `pagga_backend:8007` | 600s |
| `/test-front/*` | `pagga_frontend:80` | — |
| `/` | `pagga_appfront:80` | — |

**CORS Policy:**
- Allowed origins: `localhost:*`, `127.0.0.1:*`, `*.rpine.xyz`
- Allowed methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
- Request body: unlimited

### 12.3 Build Process

**Backend (Go):**
```dockerfile
FROM golang:1.25.0-bookworm
# Install dependencies, build binary
RUN go build -o ./app/build/main ./app/cmd/main
EXPOSE 8006
```

**Appfront (Next.js):**
```dockerfile
FROM node:20-alpine AS builder
# Build Next.js with environment variables
RUN npm run build

FROM node:20-alpine AS runner
# Serve built application
EXPOSE 80
CMD ["node", "server.js"]
```

**Frontend-Test (Vite):**
```dockerfile
FROM node:20-alpine AS builder
RUN npm run build

FROM nginx:alpine
# Serve static SPA via Nginx
```

### 12.4 Logging

- Backend: max 100MB per log file, 100 files retention
- Request logging: method, path, status, duration
- Agent runtime: per-tool audit logging

---

## 13. Third-Party Partners & Integrations

### 13.1 Anthropic (Claude AI)

| Detail | Value |
|--------|-------|
| **Product** | Claude API |
| **Model** | claude-sonnet-4-5-20250929 |
| **Endpoint** | `https://api.anthropic.com/v1/messages` |
| **Use Case** | Agent routing, document generation, financial analysis, synthesis |
| **Auth** | API key (`sk-ant-*` prefix) |
| **Timeout** | 120 seconds per request |
| **Features Used** | Messages API, Tool calling (function calling), Multi-turn conversations |

### 13.2 Privy

| Detail | Value |
|--------|-------|
| **Product** | Privy Authentication & Embedded Wallets |
| **API URL** | `https://api.privy.io/v1` |
| **Auth** | Basic auth (AppID:AppSecret) |
| **Use Case** | User authentication, wallet creation, webhook events |
| **Login Methods** | Email, Wallet (MetaMask, Coinbase, Rainbow, WalletConnect), OAuth (Google, Twitter, Discord) |
| **Embedded Wallets** | Auto-created Ethereum + Solana wallets for email users |
| **Supported Chains** | Ethereum Mainnet, Base, Base Sepolia, Solana Devnet |

### 13.3 Coinbase (x402 Protocol)

| Detail | Value |
|--------|-------|
| **Product** | x402 Payment Protocol |
| **Facilitator** | `https://x402.coinbase.com` |
| **Use Case** | On-chain payment settlement via HTTP 402 standard |
| **Free Tier** | 1,000 transactions/month |
| **Supported Tokens** | USDC on Solana |
| **Features** | Automatic settlement, replay protection, idempotency |

### 13.4 Squads Protocol (Grid)

| Detail | Value |
|--------|-------|
| **Product** | Grid API — Programmable Smart Accounts |
| **API Base** | `https://developer-api.squads.so` |
| **Use Case** | Stablecoin treasury management on Solana |
| **Features** | Smart accounts, spending limits, standing orders, payment intents, multi-signer |
| **Environment** | Devnet (configurable to mainnet) |

### 13.5 Solana

| Detail | Value |
|--------|-------|
| **SDK** | `gagliardetto/solana-go` |
| **Use Case** | On-chain balance queries, transaction history, token operations |
| **Networks** | Mainnet-Beta, Devnet, Testnet |
| **Tokens** | SOL, USDC, USDT + all SPL tokens |

### 13.6 Plaid (Planned/Referenced)

| Detail | Value |
|--------|-------|
| **Product** | Bank account connectivity |
| **Use Case** | Connect traditional bank accounts for unified financial view |
| **Status** | Referenced in landing page (12,000+ connected banks) |

### 13.7 SMTP Email

| Detail | Value |
|--------|-------|
| **Use Case** | Notifications, invitations, payment receipts |
| **Port** | 587 (TLS) |
| **Library** | gopkg.in/mail.v2 |

---

## 14. Environment Configuration

### 14.1 Required Environment Variables

```bash
# ─── Database ──────────────────────────────────────
POSTGRES_USER=pagga
POSTGRES_PASSWORD=<secure-password>
POSTGRES_HOST=pagga_postgres
POSTGRES_PORT=5436
POSTGRES_DB=pagga

# ─── API Server ────────────────────────────────────
HTTP_PORT=8006
API_BASE_URL=http://localhost:8006
FRONTEND_URL=http://localhost:3000

# ─── JWT Authentication ────────────────────────────
JWT_SECRET=<secure-random-string>
JWT_ACCESS_TOKEN_TTL=1440        # 24 hours (minutes)
JWT_REFRESH_TOKEN_TTL=10080      # 7 days (minutes)

# ─── SMTP Email ────────────────────────────────────
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=<username>
SMTP_PASSWORD=<password>
SMTP_FROM=noreply@pagga.io

# ─── Privy (Wallet Auth) ──────────────────────────
PRIVY_APP_ID=<privy-app-id>
PRIVY_APP_SECRET=<privy-app-secret>
PRIVY_API_URL=https://api.privy.io/v1
PRIVY_WEBHOOK_SECRET=<webhook-secret>

# ─── Claude AI (Anthropic) ─────────────────────────
CLAUDE_API_KEY=sk-ant-<your-key>
CLAUDE_MODEL=claude-sonnet-4-5-20250929

# ─── Squads Grid ───────────────────────────────────
GRID_API_KEY=<grid-api-key>
GRID_BASE_URL=https://developer-api.squads.so
GRID_ENVIRONMENT=devnet           # devnet or mainnet
```

### 14.2 Frontend Environment Variables

```bash
NEXT_PUBLIC_API_URL=https://pagga.stage.rpine.xyz/api/v1
NEXT_PUBLIC_PRIVY_APP_ID=<privy-app-id>
```

---

## 15. Landing Page

### 15.1 Overview

The landing page (`/landing`) is a Next.js static site that serves as the marketing/promotional page for Pagga.

**URL:** `pagga.io` (marketing site)
**App URL:** `stage.pagga.io` (dashboard)

### 15.2 Page Sections

1. **Header** — Fixed navbar with logo, navigation (Features, How it works, Pricing), Sign in / Get started CTAs
2. **Hero** — "The all-in-one platform built for Web3" with gradient orbs, badge, and dual CTA buttons
3. **Stats Row** — 12,000+ connected banks, 4 chains, Claude AI, SAFE-ready
4. **Features Grid** — 6 feature cards (3-column):
   - AI-Powered Contracts
   - On-Chain E-Signatures
   - Unified Financial Analytics
   - Crypto-Native Invoicing
   - Team Collaboration
   - Company Incorporation
5. **How It Works** — 4-step workflow:
   1. Connect your accounts (Plaid + crypto wallets)
   2. Generate your first contract (AI-powered)
   3. Collect signatures (email or wallet)
   4. Monitor your finances (unified dashboard)
6. **CTA Section** — "Ready to simplify your legal & financial stack?" with Get started button
7. **Footer** — Logo, copyright, Privacy, Terms links

### 15.3 Design

- Dark theme with purple → gray gradient background
- Glass-morphism cards with backdrop blur
- Purple/cyan gradient text for brand elements
- Glow orb decorations (CSS `blur()` effects)
- Responsive (mobile-first with md/lg breakpoints)

---

## Appendix A: Supported Blockchains

The platform references the following blockchains across its features:

| Blockchain | Treasury | Auth | Partners |
|-----------|----------|------|----------|
| Ethereum | — | Yes | Yes |
| Polygon | — | — | Yes |
| Arbitrum | — | — | Yes |
| Optimism | — | — | Yes |
| Base | — | Yes | Yes |
| Solana | Yes (primary) | Yes | Yes |
| Stellar | — | — | Yes |
| Avalanche | — | — | Yes |

## Appendix B: Transaction Categories

| Category | Type | Description |
|----------|------|-------------|
| `invoice_payment` | Inflow | Payment received for an invoice |
| `payroll` | Outflow | Salary/contractor payment |
| `filing_fee` | Outflow | Government filing fee |
| `api_service` | Outflow | API/service subscription cost |
| `subscription` | Outflow | Software subscription |
| `airdrop` | Inflow | Token airdrop receipt |
| `transfer` | Both | Internal wallet transfer |
| `refund` | Inflow | Refund received |
| `other` | Both | Uncategorized |

## Appendix C: Contract Template Types

| Template | Category | Description |
|----------|----------|-------------|
| SAFE | Fundraising | Simple Agreement for Future Equity |
| NDA | Legal | Non-Disclosure Agreement |
| EMPLOYMENT | HR | Employment agreement |
| CONSULTING | HR | Consulting/contractor agreement |
| IP_ASSIGNMENT | Legal | Intellectual property transfer |
| OPERATING_AGREEMENT | Formation | LLC operating agreement |
| ARTICLES | Formation | Articles of incorporation |
| BYLAWS | Formation | Corporate bylaws |

## Appendix D: Notification Types

| Type | Icon | Color | Description |
|------|------|-------|-------------|
| `CONTRACT_SHARED` | Share2 | Purple | Contract shared with user |
| `CONTRACT_SIGNED` | CheckCheck | Green | A party signed |
| `CONTRACT_FULLY_SIGNED` | CheckCheck | Green | All parties signed |
| `SIGNATURE_REQUESTED` | FileSignature | Yellow | Signature needed |
| `CONTRACT_STATUS_CHANGE` | FileText | Blue | Status transition |
| `CONTRACT_COMMENT` | Bell | Gray | Comment added |

---

*Generated from comprehensive codebase analysis of the Pagga platform.*
*Last updated: February 2026*
