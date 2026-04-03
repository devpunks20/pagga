# Pagga — Unit Economics & Business Model

> Last updated: February 2026

---

## 1. Fixed Infrastructure (Monthly)

| Service | Cost/mo | Notes |
|---------|---------|-------|
| PostgreSQL (managed) | $25.00 | Supabase / Railway / RDS |
| Go backend hosting | $15.00 | Railway / Fly.io |
| Next.js frontend (Vercel) | $20.00 | Pro plan |
| Helius (Solana RPC) | $0.00 | Free tier — 100K credits/day |
| Privy (Web3 auth) | $0.00 | Free under 1,000 MAU |
| SMTP (email) | $10.00 | Resend / SendGrid |
| Domain | $1.00 | $12/yr prorated |
| **Total fixed** | **$71/mo** | **$852/yr** |

This is the burn floor — Pagga pays this with zero customers.

### Variable Infrastructure Thresholds

| Trigger | Additional Cost |
|---------|----------------|
| Helius free tier exceeded (100K credits/day) | +$49/mo (starter plan) |
| Privy >1,000 MAU | +$0.05 per MAU above 1,000 |
| PostgreSQL upgrade at ~2K+ customers | +$50–100/mo |

---

## 2. Resource Consumption Per Chat Interaction

Every user message triggers a chain of resources across 4 systems. This is the actual execution path from `executor.go`:

### 2a. Claude API Calls

The agent runtime loops up to **5 tool-calling iterations** per step (`executor.go:179`). A typical interaction:

| Stage | Claude Calls | Tokens | Model |
|-------|-------------|--------|-------|
| 1. Router — classify intent | 1 | ~2,000 | Sonnet |
| 2. Agent — decide + call tool | 1 | ~2,000 | Sonnet or Opus |
| 3. Agent — process tool result, respond | 1 | ~2,000 | Sonnet or Opus |
| 4. Synthesis — format final response | 1 | ~2,000 | Sonnet |
| **Typical total** | **4 calls** | **~8,000** | |
| Worst case (5 tool iterations) | 7 calls | ~15,000 | |

### 2b. Database Operations

Context assembly (`memory.go`) runs before every agent step:

| Query | Purpose | Type |
|-------|---------|------|
| `SELECT FROM company_wallet LIMIT 1` | Wallet context | Read |
| `SELECT FROM treasury_transactions ORDER BY created_at DESC LIMIT 20` | Recent tx context | Read |
| `SELECT FROM chat_messages ORDER BY created_at DESC LIMIT 10` | Conversation history | Read |
| `SELECT FROM trust_states WHERE agent_id = ?` | Trust level check | Read |

Tool execution adds 1–5 more reads depending on tool. Post-execution writes:

| Write | Purpose |
|-------|---------|
| `INSERT INTO chat_messages` (×2) | Store user + assistant message |
| `INSERT INTO agent_runtime_tasks` | Record task execution + tokens |
| `INSERT INTO agent_audit_log` (×1–5) | Audit trail per tool call |

**Per interaction: ~6 reads + ~5 writes = ~11 DB operations**

### 2c. External API Calls

Only triggered by specific tools, not every interaction:

| Tool | External Call | When |
|------|--------------|------|
| `fetch_onchain_transactions` | 1 Helius Enhanced API call | Treasury / wallet analysis queries |
| `fetch_onchain_balances` | 1–2 Helius RPC calls (getBalance + getTokenAccountsByOwner) | Balance checks |
| `send_payment` | 1–3 Solana RPC + x402 facilitator calls | Payment sends |
| `screen_counterparty` | 0 (simulated, DB-only) | Compliance checks |

Estimate: **~20% of interactions trigger Helius calls** (treasury checks, balance queries).

### 2d. SMTP

Emails are triggered by events, not per-interaction:

| Event | Emails |
|-------|--------|
| Contract shared / signature requested | 1 per recipient |
| Partner invitation | 1 |
| Notification digest | 0 (in-app only) |

Estimate: **~5–10 emails/customer/month**

### 2e. Summary Per Interaction

| Resource | Per Interaction (avg) | Per Interaction (worst) |
|----------|----------------------|------------------------|
| Claude API calls | 4 | 7 |
| Tokens consumed | ~8,000 | ~15,000 |
| DB reads | 6 | 10 |
| DB writes | 5 | 8 |
| Helius API calls | 0.2 (1 in 5) | 2 |
| Emails | 0 | 1 |

---

## 3. AI Cost Per Interaction

| Stage | Tokens | Model | Cost |
|-------|--------|-------|------|
| Router (classify intent) | ~2,000 | Sonnet 4.5 ($7.80/1M blended) | $0.016 |
| Agent execution (non-CFO, 2 iterations) | ~4,000 | Sonnet 4.5 ($7.80/1M blended) | $0.031 |
| Agent execution (CFO, 2 iterations) | ~4,000 | Opus 4.6 ($39.00/1M blended) | $0.156 |
| Synthesis (format response) | ~2,000 | Sonnet 4.5 ($7.80/1M blended) | $0.016 |

**Per-interaction cost:**

| Agent | Cost |
|-------|------|
| Legal, Compliance, Formation, Payroll, Intelligence | **$0.063** |
| CFO (treasury, payments, runway) | **$0.187** |

> Blended rate assumption: 60% input tokens / 40% output tokens.
> Sonnet 4.5 pricing: $3/1M input, $15/1M output.
> Opus 4.6 pricing: $15/1M input, $75/1M output.

---

## 4. Typical Customer Monthly Usage

A crypto startup running day-to-day operations through Pagga:

| Activity | Interactions/mo | Agent | Cost/mo |
|----------|----------------|-------|---------|
| Treasury checks, runway, cash flow | 15 | CFO (Opus) | $2.81 |
| Payment sends, invoices | 5 | CFO (Opus) | $0.94 |
| Legal docs (NDAs, SAFEs, contracts) | 3 | Legal (Sonnet) | $0.19 |
| Compliance screening | 5 | Compliance (Sonnet) | $0.31 |
| Formation follow-ups | 2 | Formation (Sonnet) | $0.13 |
| Analytics, anomaly detection | 5 | Intelligence (Sonnet) | $0.31 |
| **Total** | **~35/mo** | | **~$4.69/mo** |

### Monthly Resource Footprint Per Customer

| Resource | Monthly Volume | Derivation |
|----------|---------------|------------|
| Claude API calls | ~140 | 35 interactions × 4 calls avg |
| Tokens consumed | ~280,000 | 35 × 8,000 avg |
| DB reads | ~210 | 35 × 6 |
| DB writes | ~175 | 35 × 5 |
| Total DB operations | ~385 | |
| Helius API calls | ~7 | ~20% of interactions hit on-chain |
| Emails sent | ~8 | Invitations, signatures, sharing |

**Annual AI cost per active customer: ~$56**

---

## 4. Wholesale Costs (What Pagga Pays Its Provider)

| Service | Wholesale Cost | Notes |
|---------|---------------|-------|
| Formation Bundle (w/ SSN) | $79 + state fees | Formation + EIN + 1yr RA |
| Formation Bundle (w/o SSN) | $179 + state fees | |
| Formation alone | $75 + state fees | |
| Registered Agent | $65/entity/state/year | |
| EIN (w/ SSN) | $25 | |
| EIN (w/o SSN) | $100 | |
| Annual Report | $75 + state fees | |
| Amendment | $75 + state fees | |
| Good Standing | $50 + state fees | |
| Mail Forwarding | $20/month | |

### State Fees (Pass-Through)

Collected from customer, forwarded to state. Revenue-neutral for Pagga.

| State | Formation | Annual Report | Amendment | Good Standing |
|-------|-----------|---------------|-----------|---------------|
| Delaware | $110 | $300 | $115 | $50 |
| Wyoming | $100 | $60 | $60 | — |

---

## 5. Retail Pricing (What Pagga Charges Customers)

| Service | Retail Price | Wholesale | **Pagga Margin** |
|---------|-------------|-----------|-----------------|
| Formation Bundle | $499 | $79 (w/ SSN) | **$420 (84%)** |
| Formation Bundle | $499 | $179 (w/o SSN) | **$320 (64%)** |
| Formation alone | $299 | $75 | **$224 (75%)** |
| Registered Agent | $149/yr | $65/yr | **$84 (56%)** |
| EIN (w/ SSN) | $149 | $25 | **$124 (83%)** |
| EIN (w/o SSN) | $149 | $100 | **$49 (33%)** |
| Annual Report | $199 | $75 | **$124 (62%)** |
| Amendment | $149 | $75 | **$74 (50%)** |
| Good Standing | $99 | $50 | **$49 (49%)** |
| Mail Forwarding | $49/mo | $20/mo | **$29/mo (59%)** |
| Resignation | $99 | — | **$99 (100%)** |
| Change of RA | $49 | — | **$49 (100%)** |

---

## 6. Per-Customer Economics

### Year 1 — Onboarding + Formation

Typical customer: Formation Bundle (w/ SSN) + EIN (w/ SSN) + Registered Agent.

| Line Item | Amount |
|-----------|--------|
| Revenue | $797 |
| Wholesale cost | −$169 |
| AI cost (12 months × $4.69) | −$56 |
| **Gross profit** | **$572** |
| **Gross margin** | **71.8%** |

### Year 2+ — Recurring (Base)

Registered Agent + Annual Report only.

| Line Item | Amount |
|-----------|--------|
| Revenue | $348/yr |
| Wholesale cost | −$140 |
| AI cost (12 months) | −$56 |
| **Gross profit** | **$152/yr** |
| **Gross margin** | **43.7%** |

### Year 2+ — Recurring (With Mail Forwarding)

Registered Agent + Annual Report + Mail Forwarding ($49/mo).

| Line Item | Amount |
|-----------|--------|
| Revenue | $936/yr |
| Wholesale cost | −$380 |
| AI cost (12 months) | −$56 |
| **Gross profit** | **$500/yr** |
| **Gross margin** | **53.4%** |

---

## 7. Customer LTV (3-Year)

| Scenario | Year 1 | Year 2 | Year 3 | **3yr LTV** |
|----------|--------|--------|--------|------------|
| Base (RA + Annual Report) | $572 | $152 | $152 | **$876** |
| Mid (+ Mail Forwarding) | $572 | $500 | $500 | **$1,572** |
| Full (+ amendments, good standing) | $572 | $650 | $650 | **$1,872** |

---

## 8. Scaling Model — Platform Operating Costs

AI and infrastructure costs only (excludes wholesale — that's per-order).

| Active Customers | Infra/mo | Privy/mo | AI Cost/mo | **Total OpEx/mo** |
|-----------------|----------|----------|------------|-------------------|
| 10 | $71 | $0 | $47 | **$118** |
| 50 | $71 | $0 | $235 | **$306** |
| 100 | $71 | $0 | $469 | **$540** |
| 500 | $71 | $0 | $2,345 | **$2,416** |
| 1,000 | $71 | $0 | $4,690 | **$4,761** |
| 2,000 | $120 | $50 | $9,380 | **$9,550** |
| 5,000 | $170 | $200 | $23,450 | **$23,820** |

> At 2K+ customers: Helius paid tier ($49) + Postgres upgrade.
> Privy kicks in at 1,000 MAU ($0.05/MAU above threshold).

---

## 9. Scaling Model — Full P&L

Revenue assumes blended ~$83/customer/mo (amortized Year 1 formation + Year 2+ recurring).

| Customers | Revenue/mo | Wholesale/mo | AI + Infra/mo | **Gross Profit/mo** | **Gross Margin** |
|-----------|-----------|-------------|--------------|-------------------|----------------|
| 50 | $4,150 | $1,750 | $306 | **$2,094** | **50.5%** |
| 100 | $8,300 | $3,500 | $540 | **$4,260** | **51.3%** |
| 500 | $41,500 | $17,500 | $2,416 | **$21,584** | **52.0%** |
| 1,000 | $83,000 | $35,000 | $4,761 | **$43,239** | **52.1%** |
| 5,000 | $415,000 | $175,000 | $23,820 | **$216,180** | **52.1%** |

---

## 10. Cost Composition at Scale

At 1,000 customers:

```
Total costs:  $39,761/mo
├── Wholesale:  $35,000  (88.0%)  ← largest cost, scales linearly
├── AI API:      $4,690  (11.8%)  ← second largest, scales linearly
└── Infra:          $71  ( 0.2%)  ← negligible, near-fixed
```

Key insight: **wholesale is ~88% of total cost**. AI is significant but manageable. Infrastructure is irrelevant.

---

## 11. Opus vs Sonnet Trade-Off (CFO Agent)

The CFO agent runs on Opus 4.6 (5x more expensive than Sonnet 4.5).

| Metric | Opus (current) | Sonnet (alternative) | Delta |
|--------|---------------|---------------------|-------|
| Cost per CFO interaction | $0.187 | $0.063 | $0.124 |
| Monthly per customer (20 CFO queries) | $3.74 | $1.26 | $2.48 |
| Annual per customer | $44.88 | $15.12 | $29.76 |
| At 1,000 customers / year | $44,880 | $15,120 | **$29,760** |

**The question:** Is $30K/yr at 1,000 customers worth the higher-quality financial analysis from Opus? If it improves retention by even 3–4%, yes.

---

## 12. Breakeven Analysis

Monthly fixed costs (infrastructure only): **$71/mo**

| To cover | Customers needed |
|----------|-----------------|
| Infrastructure only ($71) | **1 customer** (Year 1 profit: $572) |
| Infrastructure + 1 founder salary ($5K/mo) | **~7 customers** |
| Infrastructure + 2 founders ($10K/mo) | **~14 customers** |
| Infrastructure + team of 5 ($25K/mo) | **~35 customers** |

> Based on ~$572 Year 1 gross profit per customer, blending to ~$42/mo ongoing.

---

## 13. Sensitivity: What If We Add a SaaS Platform Fee?

Currently all revenue is transactional. Adding a monthly platform fee:

| Platform Fee | Impact at 100 customers | Impact at 1,000 customers |
|-------------|------------------------|--------------------------|
| $0/mo (current) | — | — |
| $29/mo | +$2,900/mo (+35% revenue) | +$29,000/mo |
| $49/mo | +$4,900/mo (+59% revenue) | +$49,000/mo |
| $99/mo | +$9,900/mo (+119% revenue) | +$99,000/mo |

A $49/mo platform fee would:
- Cover AI costs entirely ($4.69/customer) with $44.31/mo pure margin
- Push Year 2+ gross margin from 44% to **72%+**
- Add $588K ARR at 1,000 customers on top of transactional revenue

---

## 14. Summary

| Metric | Value |
|--------|-------|
| Infrastructure burn floor | $71/mo ($852/yr) |
| AI cost per customer | ~$4.69/mo ($56/yr) |
| Year 1 gross profit per customer | $572 (71.8% margin) |
| Year 2+ gross profit per customer (base) | $152/yr (43.7% margin) |
| Year 2+ gross profit per customer (w/ mail fwd) | $500/yr (53.4% margin) |
| 3-year LTV (base) | $876 |
| 3-year LTV (mid) | $1,572 |
| Dominant cost driver | Wholesale (88% of total costs) |
| Gross margin at scale | ~52% |
| Breakeven (infra only) | 1 customer |
| Breakeven (2-founder team) | ~14 customers |
