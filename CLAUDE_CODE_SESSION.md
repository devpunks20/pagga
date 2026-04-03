# Building Pagga with Claude Code — Session Transcript

**Author:** Eugene
**Period:** February 1 – 22, 2026
**Tool:** Claude Code (CLI) powered by Claude Opus 4.6
**Codebase:** ~45K lines Go + ~48K lines TypeScript — 365 source files

---

## What We Built

**Pagga** is the autonomous operating system for crypto-native startups. A multi-agent AI platform where 7 Claude-powered agents act as your back-office — CFO, Legal, Compliance, Payroll, Formation, and Intelligence — all accessible through a single chat interface.

A full-stack product with:

- **Go backend** (Gin + GORM + PostgreSQL + pgvector)
- **Next.js frontend** (App Router, Tailwind, shadcn/ui, Privy auth)
- **7 specialized AI agents** with a hub-and-spoke orchestration model
- **39 dashboard pages** — from treasury management to company formation to a developer portal
- **On-chain payments** — USDC on Solana via Squads multi-sig + x402 protocol
- **RAG knowledge base** — Voyage AI embeddings + pgvector cosine search
- **Institutional memory** — Haiku-based async extraction, per-company learning
- **Agent-to-agent marketplace** — WebSocket negotiation, autonomous USDC settlement
- **Legal document generation** — SAFEs, NDAs, contractor agreements with Ed25519 signatures anchored to Solana

---

## How I Work with Claude Code

### The Rhythm

My workflow is deeply conversational. I describe what I want at the product level — "I need institutional memory so agents remember company preferences across sessions" — and Claude Code and I figure out the architecture together.

A typical feature session looks like this:

1. **I describe the goal** in plain English. Not implementation details — the *why*.
2. **Claude Code explores the codebase** to understand existing patterns, models, and conventions.
3. **We discuss the design.** Claude proposes an architecture (DB models, service layer, API routes, frontend). I push back or redirect. We converge.
4. **Claude Code implements end-to-end** — migrations, models, repository, service, controller, routes, API client, React pages — in one sweep.
5. **I review, test, and iterate.** Bugs get fixed in-conversation. I say "the embedding search returns stale results" and we debug together.

### What Makes This Different

I'm not using Claude Code as autocomplete. I'm using it as a **co-architect**. The agent runtime alone (`pagga_backend/app/internal/agentruntime/`) has 15 files implementing tool-calling loops, memory assembly, guardrails, report detection, knowledge base injection, and multi-agent delegation. Every one of those was designed through dialogue — me explaining the product constraint, Claude proposing the technical shape, us iterating until it clicks.

The speed comes from Claude Code's ability to hold the full system in context. When I said "add RAG to the agent memory system," Claude already knew:
- The existing 3 memory scopes (chat_history, wallets, transactions)
- The `AssembleAgentContext()` function signature
- The `MemoryScope` type on `AgentSpec`
- That the frontend agent configs live in `appfront/lib/agentConfigs.ts`

So it could add `knowledge_base` as a 5th scope, wire it through the entire stack, and have it working in a single session.

### Persistent Memory

Claude Code maintains a `MEMORY.md` file that persists across sessions. After building each major system, it records architectural decisions, file paths, and conventions. When I start a new session and say "add scheduled reports," Claude Code already knows:
- Reports are in `models/report.go`
- The repository pattern lives in `storage/`
- The service layer is in `services/`
- Routes are registered via `Register*Routes()` functions
- The frontend API client pattern in `lib/api/`

This means zero ramp-up time between sessions. I close the terminal, sleep, come back, and pick up exactly where I left off.

---

## Highlight: The Agent Network Protocol

The feature I'm most proud of building with Claude Code is the **agent-to-agent network** — a marketplace where AI agents from different companies discover each other, negotiate deals in real-time, and settle autonomously in USDC on Solana.

### The Problem
If two companies both use Pagga, their agents should be able to transact directly. Company A's CFO agent needs a compliance audit? Company B's Compliance agent can provide it — discovered by capability, negotiated by AI, paid in crypto. No humans in the loop.

### What We Built Together

**Backend (Go):**
- `AgentNetworkNode` — registry of agents with capabilities, pricing, and reputation scores
- `AgentNetworkSession` — real-time negotiation sessions between two agents
- `AgentNetworkMessage` — full conversation history with role tracking
- `AgentNetworkSettlement` — USDC settlement records linked to Solana transactions
- WebSocket server for real-time agent-to-agent communication
- Claude API integration where each agent gets its own system prompt during negotiation
- Automatic settlement trigger when both agents signal `DEAL_AGREED`

**Frontend (React):**
- Network discovery page with capability search
- Real-time negotiation viewer showing both agents' messages
- Settlement confirmation with Solana transaction links
- Agent reputation display

**Revenue model:** $0.002 per message + $0.50 + 0.1% per settlement — pure platform revenue.

The whole system was designed and implemented across two Claude Code sessions. In the first, I described the vision: "agents should be able to find and hire each other." Claude Code proposed the node registry + session + settlement architecture. In the second session, we built it — models, repository, service, WebSocket handler, controller, routes, frontend pages — end to end.

---

## The Numbers

| Metric | Value |
|---|---|
| Days of development | 21 |
| Go source files | 165 |
| TypeScript source files | 200 |
| Lines of Go | ~45,000 |
| Lines of TypeScript | ~48,000 |
| Dashboard pages | 39 |
| AI agents | 7 (1 Opus orchestrator + 6 specialist agents) |
| Agent tools | 59 total across all agents |
| API endpoints | ~70 |
| Database models | 25+ |
| Report types | 40+ |
| Memory scopes per agent | 5 |

---

## Architecture at a Glance

```
User ──→ Next.js Frontend (Vercel)
              │
              ▼
         Go API Server (Railway)
              │
              ├── Hub Agent (Claude Opus 4.6)
              │      ├── delegate_to_cfo (Opus 4.6)
              │      ├── delegate_to_legal (Sonnet)
              │      ├── delegate_to_compliance (Sonnet)
              │      ├── delegate_to_formation (Sonnet)
              │      ├── delegate_to_payroll (Sonnet)
              │      └── delegate_to_intelligence (Sonnet)
              │
              ├── Memory System
              │      ├── Chat History
              │      ├── Wallet Balances (Helius)
              │      ├── Transactions (Solana)
              │      ├── Company Memory (Haiku extraction)
              │      └── Knowledge Base (Voyage AI + pgvector)
              │
              ├── PostgreSQL + pgvector
              │
              └── Solana (USDC payments, document anchoring)
```

---

## What I Learned

**Claude Code is not a code generator. It's a thinking partner.**

The best results come from treating it like a senior engineer who happens to have perfect recall of your entire codebase. I don't dictate implementations — I describe constraints and goals. "The Formation agent needs to create a real task queue, not just tell the user what to do." Then we design it together.

The persistent memory system changes everything. Most AI coding tools treat every session as a blank slate. Claude Code's `MEMORY.md` means that by day 13, it knows more about Pagga's architecture than I could fit in any design doc. It remembers that `FormationPlanCreator` is an interface, that the `reportSaveHook` runs async, that the memory extraction uses Haiku to stay cheap. This compounding context is what makes solo founding at this velocity possible.

Thirteen days ago, this was a blank directory. Now it's a production-ready multi-agent platform with more features than most funded startups ship in six months.

That's what building with Claude Code looks like.
