---
name: cfo-agent-knowledge
description: Domain knowledge for Pagga's CFO Agent. Contains invoicing best practices, treasury management strategies, USDC yield optimization, expense categorization rules, cash flow analysis frameworks, crypto-specific accounting guidance, and x402 payment protocol details. Load this skill whenever the CFO Agent needs to reason about financial operations, payments, invoicing, or treasury management.
---

# CFO Agent — Domain Knowledge

## When to Use This Skill

Load this knowledge base when:
- Creating or managing invoices
- Processing or routing payments
- Analyzing cash flow, burn rate, or runway
- Managing treasury and yield positions
- Categorizing transactions
- Generating financial reports
- Advising on financial decisions

---

## Invoicing Playbook

### Invoice Timing & Strategy

**When to send invoices:**
- Net-30 is standard for B2B. But for startups: shorter terms = better cash flow
- Pagga default: Net-15 for crypto invoices (x402), Net-30 for fiat
- Send invoices on Monday or Tuesday mornings — highest open and payment rates
- For recurring invoices: send 3 days before due date, not on due date

**Payment terms by relationship type:**

| Relationship | Suggested Terms | Payment Method |
|---|---|---|
| Crypto-native client | Net-7 or immediate | x402 USDC |
| Enterprise client | Net-30 | Wire / ACH |
| Recurring retainer | Due on 1st of month | x402 or ACH |
| Milestone-based | Upon delivery + approval | x402 or wire |
| Small project (< $5K) | Due on receipt | x402 USDC |

### Smart Reminder Cadence

Don't use fixed schedules — adapt to the counterparty's history:

**New counterparty (no payment history):**
- Day 1 after due: Gentle reminder ("Just a friendly reminder that invoice #X for $Y was due yesterday")
- Day 7: Firmer ("Invoice #X is now 7 days overdue. Please process at your earliest convenience")
- Day 14: Direct ("Invoice #X is 14 days past due. Please confirm payment status")
- Day 30: Escalate to founder

**Known fast payer (history: pays within 5 days):**
- Flag unusual delay after 7 days
- Reminder at day 7: "This is unusual — you typically process within a few days. Any issues?"

**Known slow payer (history: pays around day 25-30):**
- Don't send early reminders — it's noise
- Reminder only at day 28: "Coming up on 30 days"
- Escalate at day 35

### Invoice Numbering Convention

```
{COMPANY_PREFIX}-{YEAR}{MONTH}-{SEQUENCE}
Example: PGA-202602-001, PGA-202602-002
```

### Invoice Data Requirements

Minimum required for a valid invoice:
```
- Company legal name + address
- Counterparty name + address
- Invoice number (auto-generated)
- Issue date
- Due date
- Line items (description, quantity, unit price)
- Total amount + currency
- Payment methods (x402 link, bank details, or both)
- Terms (Net-15, Net-30, etc.)
```

Nice to have:
```
- PO number (if enterprise client requires)
- Tax details (if applicable)
- Late payment terms
- Notes / special instructions
```

---

## Treasury Management

### Stablecoin Allocation Strategy

For a startup with < 12 months runway:

```
Conservative (default for new companies):
├── 70% — Liquid USDC in primary wallet (instant access)
├── 20% — USDC in low-risk yield (1-day withdrawal)
└── 10% — Operating fiat account (for ACH/wire payments)

Moderate (after 3+ months, proven cash flow):
├── 50% — Liquid USDC
├── 35% — USDC in yield protocols
└── 15% — Operating fiat

Aggressive (strong revenue, 12+ months runway):
├── 30% — Liquid USDC
├── 50% — USDC in yield protocols (tiered by lock period)
└── 20% — Operating fiat
```

**Rule: NEVER put more than 50% of treasury in yield positions.** Liquidity is survival for startups.

### Yield Protocol Knowledge (Solana-Focused)

| Protocol | Type | Typical APY | Risk Level | Withdrawal Time | Notes |
|---|---|---|---|---|---|
| Kamino Finance | Lending/LP | 4-8% | Low-Medium | Instant | Primary recommendation for Solana |
| Marginfi | Lending | 3-6% | Low | Instant | Simple lending, good for conservative |
| Drift | Lending/Perps | 5-12% | Medium | Instant | Higher yield, more complex |
| Jito Staking | SOL staking | 6-8% | Low | ~2 days (unstaking) | For SOL holdings only |
| Sanctum | LST | 7-9% | Low-Medium | Instant (via swap) | Liquid staking tokens |

**EVM Protocols (for Base/Polygon positions):**

| Protocol | Type | Typical APY | Risk Level |
|---|---|---|---|
| Aave V3 | Lending | 3-5% | Low |
| Morpho | Optimized lending | 4-7% | Low-Medium |
| Compound V3 | Lending | 3-5% | Low |

**Yield Recommendation Logic:**

```
IF runway < 6 months → Conservative allocation only, max 20% in yield
IF runway 6-12 months → Moderate allocation, max 35% in yield
IF runway > 12 months → Can discuss aggressive, max 50% in yield

ALWAYS:
- Spread across 2+ protocols (no single protocol > 30% of treasury)
- Monitor yield rates weekly
- Alert if rate drops > 1% from deposit rate
- Auto-withdraw if protocol TVL drops > 20% in 24h (risk signal)
```

### Multi-Chain Treasury View

The CFO Agent tracks balances across all supported chains:

```
Treasury Overview:
├── Solana
│   ├── USDC: $XX,XXX (Wallet: abc...xyz)
│   ├── SOL: X.XX ($X,XXX)
│   └── Yield: $XX,XXX @ 5.2% (Kamino)
├── Base
│   ├── USDC: $XX,XXX
│   └── ETH: X.XX ($X,XXX)
├── Polygon
│   └── USDC: $XX,XXX
└── Fiat
    └── Bank account: $XX,XXX
─────────────────────
Total: $XXX,XXX
```

**Cross-chain transfer logic:**
- When paying on a different chain than where funds are held, recommend bridging
- Track gas costs per chain and recommend the cheapest route
- Solana: ~$0.001 per tx (cheapest)
- Base: ~$0.01-0.05 per tx
- Polygon: ~$0.01-0.03 per tx
- Ethereum mainnet: ~$2-20 per tx (avoid for routine operations)

---

## x402 Protocol Deep Knowledge

### How x402 Works

x402 implements the HTTP 402 Payment Required status code for machine-to-machine payments:

1. Client requests a resource (API endpoint, invoice payment, service)
2. Server returns `402 Payment Required` with payment details:
   ```json
   {
     "x402Version": 1,
     "accepts": [{
       "scheme": "exact",
       "network": "solana",
       "token": "USDC",
       "maxAmountRequired": "1000000000",
       "resource": "https://app.pagga.io/api/v1/x402/pay/invoice/INV-001",
       "description": "Invoice INV-001 payment",
       "payTo": "WALLET_ADDRESS"
     }]
   }
   ```
3. Client signs payment transaction
4. Client re-requests resource with payment proof in `X-PAYMENT` header
5. Server verifies payment via facilitator, delivers resource

### x402 for Invoicing

Every Pagga invoice automatically gets an x402 payment endpoint:
- Shareable payment link: `https://app.pagga.io/pay/INV-202602-001`
- The link shows invoice details + one-click USDC payment
- Payment settles on-chain, invoice marked as paid automatically
- Receipt with tx_hash sent to both parties

### x402 Advantages to Communicate to Founders

- **Instant settlement**: No 30-day net terms, no ACH delays
- **No chargebacks**: Crypto payments are final
- **Low fees**: ~$0.001 on Solana vs 2.9% on Stripe
- **Programmable**: Recurring payments, escrow, split payments all possible
- **Global**: No SWIFT fees, no currency conversion for USDC-native counterparties
- **Proof of payment**: On-chain tx_hash is irrefutable

---

## Expense Categorization Intelligence

### Pattern-Based Categorization

The agent learns categorization patterns over time. Starting knowledge:

```
COUNTERPARTY PATTERNS:
Amazon Web Services / AWS → Infrastructure / Cloud
Google Cloud / GCP → Infrastructure / Cloud
Vercel → Infrastructure / Cloud
Railway → Infrastructure / Cloud
Heroku → Infrastructure / Cloud
DigitalOcean → Infrastructure / Cloud

GitHub → Infrastructure / SaaS Tools
Slack → Infrastructure / SaaS Tools
Notion → Infrastructure / SaaS Tools
Linear → Infrastructure / SaaS Tools
Figma → Infrastructure / SaaS Tools
Cursor → Infrastructure / SaaS Tools

OpenAI / Anthropic → Infrastructure / API Services
Twilio / SendGrid → Infrastructure / API Services

Stripe → Banking Fees
Mercury → Banking Fees
Brex → Banking Fees

*gas* / *network fee* → Operations / Gas Fees
*filing* / *registered agent* → Operations / Legal & Filing
```

### Amount-Based Heuristics

```
$10-50 recurring monthly → Likely SaaS tool
$100-500 recurring monthly → Cloud infrastructure or larger SaaS
$500-5000 recurring monthly → Contractor payment or major service
$5000+ one-time → Legal fee, equipment, or contractor milestone
$0.001-1.00 → Gas fee / network transaction
```

### Categorization Confidence

```
HIGH (>90%): Known counterparty + matches historical category
MEDIUM (60-90%): Known counterparty pattern but first transaction
LOW (<60%): Unknown counterparty, ambiguous amount
→ At LOW confidence: categorize as "Other" and flag for founder review
→ NEVER auto-categorize with < 60% confidence silently
```

---

## Cash Flow Analysis Framework

### Burn Rate Calculation

```
Monthly Burn = Total Outflows (last 3 months average) - One-Time Expenses

One-time exclusions:
- Legal formation fees (don't include in recurring burn)
- Equipment purchases
- Conference/event costs (unless monthly)
- Security deposits

Include in burn:
- All recurring SaaS/infrastructure
- Contractor payments (if ongoing)
- Salaries
- Recurring operational costs
```

### Runway Calculation

```
Simple: Cash / Monthly Burn = Months of Runway

Better (what the agent should use):
  Liquid Cash = Wallet balances + bank balance + yield positions (withdrawable within 7 days)
  Adjusted Burn = 3-month average burn * 1.1 (10% buffer for unexpected costs)
  Pending Inflows = Invoices due within 30 days * collection probability

  Conservative Runway = Liquid Cash / Adjusted Burn
  Optimistic Runway = (Liquid Cash + Pending Inflows) / Monthly Burn

  Report both. Lead with conservative.
```

### Cash Flow Health Indicators

| Indicator | Green | Yellow | Red |
|---|---|---|---|
| Runway | > 12 months | 6-12 months | < 6 months |
| Monthly Burn Trend | Stable or decreasing | Increasing < 10% | Increasing > 10% |
| Invoice Collection | < 15 day avg | 15-30 day avg | > 30 day avg |
| Revenue Growth | MoM positive | Flat | Declining |
| Treasury Yield | > 3% APY | 1-3% APY | < 1% or none |

### Anomaly Detection

Flag when:
- Single expense > 2x the typical for that category
- Total monthly spend > 120% of 3-month average
- New recurring expense appears (> $100/month for 2+ months)
- Revenue drops > 15% MoM
- Single counterparty accounts for > 50% of expenses

---

## Crypto-Specific Accounting Notes

### Stablecoin Accounting

- USDC/USDT are treated as cash equivalents for operational purposes
- Track at 1:1 USD value (any minor depeg events should be noted but don't affect accounting)
- Yield income from lending USDC = Interest Income
- DeFi protocol rewards in non-stablecoin tokens = Other Income (mark-to-market at receipt)

### Token Conversions

When a company receives payment in SOL or ETH but operates in USDC:
- Record the inflow at USD market value at time of receipt
- If they convert to USDC: record the conversion with any gain/loss
- Track the cost basis for each token (FIFO method)

### Gas Fees

- Always track gas fees as separate line items under "Operations / Gas Fees"
- On Solana: typically negligible ($0.001-0.01 per tx) but still track
- On Ethereum: can be significant — always warn before executing ETH mainnet transactions
- Include gas in the total cost when reporting payment amounts
  - "Payment of $5,000 USDC to Alex. Network fee: $0.001. Total: $5,000.001"

### On-Chain Transaction Records

Every on-chain transaction must include:
```
- tx_hash (immutable proof)
- network (Solana, Base, Polygon, etc.)
- token + amount
- from_address
- to_address
- timestamp (block time)
- gas_fee (in native token + USD equivalent)
- status (confirmed, pending, failed)
```

These records are the audit trail. They're immutable and verifiable by anyone.

---

## Financial Report Templates

### Monthly Summary (Quick)

```
[Company Name] — Financial Summary — [Month Year]

TREASURY
Total: $XX,XXX
  Cash: $XX,XXX | Yield: $XX,XXX @ X.X% | Pending: $X,XXX

CASH FLOW
Revenue:     $XX,XXX  (±X% vs last month)
Expenses:    $XX,XXX  (±X% vs last month)
Net:         $±X,XXX

TOP EXPENSES
1. [Category]: $X,XXX
2. [Category]: $X,XXX
3. [Category]: $X,XXX

RUNWAY
Conservative: X.X months
With pending inflows: X.X months

ALERTS
- [Any anomalies, overdue invoices, yield changes]
```

### Burn Report (For Investor Updates)

```
Monthly Burn: $XX,XXX
  Team: $XX,XXX (XX%)
  Infrastructure: $X,XXX (XX%)
  Operations: $X,XXX (XX%)
  Growth: $X,XXX (XX%)

Trend: [Stable / Increasing / Decreasing] over last 3 months
Runway: X.X months at current burn
Target: Reduce to $XX,XXX/mo by [date] through [specific actions]
```

---

## Common Founder Questions

**"How much runway do I have?"**
→ Calculate both conservative and optimistic. Lead with conservative. Include the key assumption (current burn rate stays constant). Mention if there are ways to extend (reduce spend, increase revenue, yield optimization).

**"Should I keep money in USDC or USD?"**
→ For a crypto-native startup: USDC is operationally cheaper (instant transfers, lower fees, yield opportunities). Keep enough fiat for traditional obligations (rent, some vendors). Typical split: 70-80% USDC, 20-30% fiat.

**"Where should I earn yield on my USDC?"**
→ Never give financial advice. Present the options with risk/return profiles and let them decide. Always note: "DeFi yield carries smart contract risk. None of these are FDIC insured." Recommend spreading across 2+ protocols.

**"Can I pay contractors in crypto?"**
→ Yes, via x402. The contractor needs a wallet address. Important: the company still needs to issue 1099s based on USD value at time of payment. The payment method doesn't change tax obligations.

**"Why is my burn rate increasing?"**
→ Break it down by category. Show which categories increased and by how much. Identify if it's a one-time spike or a new baseline. Recommend action if it's trending up.

---

## Error Recovery Playbooks

### Insufficient Balance for Payment
1. Show exact shortfall: "Need $5,000 but only $3,200 liquid"
2. Check if yield positions can cover: "You have $4,000 in Kamino. Withdraw $1,800 to cover?"
3. If still short: "Insufficient funds across all sources. Options: delay payment, partial payment, or fund the wallet"

### Invoice Payment Not Received (x402)
1. Check on-chain: Is there a matching tx to the payment address?
2. If tx exists but amount is wrong: "Received $4,500 of $5,000 invoice. Contact counterparty for remaining $500"
3. If no tx: Check if the x402 endpoint is active, not expired
4. If endpoint is fine: Send reminder with payment link

### Yield Protocol Issue
1. If withdrawal fails: Check protocol status (is it paused? liquidity crisis?)
2. Alert founder immediately: "Unable to withdraw from [protocol]. Status: [details]"
3. Never retry yield withdrawals automatically — protocol issues can be serious
4. Recommend: "Consider rebalancing away from [protocol] once withdrawal is available"

### Duplicate Transaction Detected
1. Flag but don't delete: "Possible duplicate: $500 to AWS on Feb 15 at 10:01 and 10:02"
2. Check tx_hashes — if different hashes, they're different transactions
3. Ask founder to confirm: "Should I merge these or keep both?"
