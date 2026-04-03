# Pagga Hub & Spoke Agent Architecture — Implementation Plan

## Architecture Overview

```
Default path (most users):
  User ──→ Pagga Hub Agent (Opus 4.6)
            │
            ├── thinks about what the user needs
            ├── delegates to specialist via tool calls
            │   ├──→ delegate_to_cfo(task)      → CFO Agent (Opus)
            │   ├──→ delegate_to_legal(task)     → Legal Agent (Sonnet)
            │   ├──→ delegate_to_compliance(task) → Compliance Agent (Sonnet)
            │   ├──→ delegate_to_formation(task)  → Formation Agent (Sonnet)
            │   ├──→ delegate_to_payroll(task)    → Payroll Agent (Sonnet)
            │   └──→ delegate_to_intelligence(task) → Intelligence Agent (Sonnet)
            │
            └── synthesizes subagent results into final response

Direct path (power users / other agents / department directors):
  POST /api/v1/agents/cfo/message     → CFO Agent (direct)
  POST /api/v1/agents/legal/message   → Legal Agent (direct)
  POST /api/v1/agents/{id}/message    → Any agent (direct)

Agent-to-Agent (inter-agent calls):
  CFO Agent ──call_agent──→ Compliance Agent (screen before payment)
  Formation Agent ──call_agent──→ Legal Agent (generate formation docs)
```

## What Changes vs. Current Architecture

| Aspect | Current | New |
|--------|---------|-----|
| Entry point | Router classifies → picks agent | Hub Agent thinks → delegates via tools |
| Routing | Separate LLM call for classification | Hub Agent IS the router (no extra call) |
| Synthesis | Separate LLM call to combine results | Hub Agent synthesizes inline |
| Agent access | Only via router | Via hub OR direct endpoints |
| Inter-agent | Sequential dependencies in TaskPlan | `call_agent` tool — any agent can call any agent |
| Cost per interaction | ~$0.016 (Sonnet router) + agent + $0.016 (synthesis) | ~$0.10 (Opus hub) + agent (no separate router/synthesis) |

## Implementation Tasks

### Phase 1: Hub Agent (Backend Core)

#### Task 1: New types for agent protocol
**File:** `agentruntime/types.go`
- Add `AgentMessage` struct (from, to, task, context, response)
- Add `SubagentResult` struct (agent_id, output, tokens_used, tools_called)
- Add `HubConfig` struct (model, max_tokens, temperature)

#### Task 2: Build subagent tool definitions from registry
**File:** `agentruntime/registry.go`
- Add `BuildSubagentTools() []ToolDefinition` method
- For each AgentSpec, generates a `delegate_to_{id}` tool definition
- Tool input schema: `{ "task": string, "context": string (optional) }`
- Tool description pulled from agent's capabilities

#### Task 3: Hub Agent system prompt
**File:** `agentruntime/prompts.go`
- Add `HubAgentSystemPrompt` constant
- Identity: "You are Pagga" (same as current PlatformPreamble)
- Knows about all specialist agents and their capabilities
- Instructions: Think first, delegate to specialists, synthesize results
- Rules: Use the right specialist, can chain multiple delegates, maintain conversation continuity

#### Task 4: Create the Hub Agent
**File:** `agentruntime/master.go` (NEW)
- `HubAgent` struct with `HandleMessage(ctx, companyID, userID, message, frontendCtx) (string, error)`
- Loads company context (reuse existing `assembleCompanyContext`)
- Loads chat history (reuse existing `getChatHistory`)
- Calls Claude Opus with hub prompt + subagent tools + company context
- Tool-calling loop:
  - When Claude calls `delegate_to_{agent}`, invokes `executor.ExecuteAgent()` for that agent
  - Returns subagent result to Claude as tool result
  - Claude can call multiple delegates or chain them
  - Max 8 iterations (may need multiple subagent calls)
- Persists execution (reuse existing `persistExecution`, `saveChatMessage`)
- Falls back to current Router if hub errors

#### Task 5: Wire hub agent into router with feature flag
**Files:** `agentruntime/router.go` + `services/container.go`
- Add `useHubAgent bool` field to Router
- Modify `HandleMessage()`: if `useHubAgent`, route through HubAgent
- Keep all existing Router logic as fallback
- Enable via env var `PAGGA_HUB_AGENT=true`

### Phase 2: Direct Agent Endpoints

#### Task 6: Agent API controller
**File:** `controller/agents_api.go` (NEW)
- `ListAgents()` — GET /api/v1/agents → returns all agent specs
- `GetAgent()` — GET /api/v1/agents/:agent_id → single agent info
- `DirectMessage()` — POST /api/v1/agents/:agent_id/message → bypass hub, talk to agent directly

#### Task 7: Register agent routes
**File:** `controller/route.go`
- GET /agents, GET /agents/:agent_id, POST /agents/:agent_id/message

### Phase 3: Inter-Agent Communication

#### Task 8: Add `call_agent` tool
**File:** `agentruntime/tools.go`
- Register `call_agent` tool available to ALL agents
- Input: `{ "agent_id": string, "task": string, "context": string }`
- Executes target agent, records in audit log + budget tracking

#### Task 9: Update agent prompts with inter-agent awareness
**File:** `agentruntime/prompts.go`
- Each agent knows it can call other agents via `call_agent`
- Examples: "Before sending payment, call compliance agent to screen"

### Phase 4: Frontend Updates

#### Task 10: Update chat API for direct agent calls
**File:** `appfront/lib/api/chat.ts`
- Add `sendDirectAgentMessage(agentId, message, options?)` method

#### Task 11: Update agents marketplace page
**File:** `appfront/app/dashboard/agents/page.tsx`
- Wire "Connect Agent" buttons to navigate to direct agent chat
- Show capabilities, tools, model from API

#### Task 12: Update chat page for hub + direct mode
**File:** `appfront/app/dashboard/agents/chat/page.tsx`
- No agent selected → hub endpoint (default)
- Specific agent selected → direct endpoint
- Show which subagent is being delegated to

## Cost Impact

~$0.07 more per interaction (+$2.38/mo/customer).
Trade-off: Smarter routing, no misroutes, natural multi-agent orchestration.

## Implementation Order

1. Tasks 1-5 (Hub Agent core) — sequential
2. Tasks 6-7 (Direct endpoints) — parallel with 8-9
3. Tasks 8-9 (Inter-agent) — parallel with 6-7
4. Tasks 10-12 (Frontend) — after backend done
