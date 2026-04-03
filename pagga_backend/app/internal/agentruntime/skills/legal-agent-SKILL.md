---
name: legal-agent-knowledge
description: Domain knowledge for Pagga's Legal Agent. Contains agreement best practices, cap table management rules, SAFE mechanics, vesting calculations, 83(b) procedures, corporate governance requirements, and e-signature workflows. Load this skill whenever the Legal Agent needs to reason about legal document generation, cap table operations, equity events, or corporate governance.
---

# Legal Agent — Domain Knowledge

## When to Use This Skill

Load this knowledge base when:
- Generating any agreement from templates
- Managing cap table events (issuances, conversions, exercises)
- Calculating vesting schedules
- Tracking 83(b) elections
- Handling SAFE mechanics and conversions
- Managing e-signature workflows
- Corporate governance actions (board consents, stockholder approvals)

---

## Agreement Generation Best Practices

### Pre-Fill Intelligence

The agent should maximize pre-filling to reduce founder friction. Pull from:

1. **Entity data** (from Formation Agent): Legal name, EIN, jurisdiction, registered address, officers
2. **Memory** (from past agreements): If the founder's standard SAFE uses a $10M cap, pre-fill that
3. **Counterparty data**: If this contractor has signed with us before, pre-fill their details
4. **Smart defaults**: Standard terms that 90%+ of startups use

### Document Quality Checks

Before presenting any generated document:

1. **No blank fields**: Every `[VARIABLE]` must be replaced. If a required field is missing, ASK — don't leave blanks
2. **Jurisdiction match**: Governing law matches the company's jurisdiction unless explicitly overridden
3. **Date consistency**: Effective dates, execution dates, and referenced dates are logically consistent
4. **Party consistency**: Names and titles match throughout the document
5. **Cross-reference accuracy**: Section references within the document are correct
6. **Currency/amount consistency**: All monetary values use consistent formatting

### Template Selection Guide

| Scenario | Primary Template | Also Generate |
|----------|-----------------|---------------|
| New contractor | `consulting_agreement` | `ip_assignment`, `nda_one_way` |
| New full-time hire | `employment_offer` | `ip_assignment`, `option_grant` (if equity) |
| New advisor | `advisor_agreement` | `nda_mutual` |
| Angel investor | `safe_valuation_cap` or `safe_cap_discount` | Board consent authorizing SAFE |
| VC term sheet received | `stock_purchase` (later) | Multiple board/stockholder consents |
| Partner discussion | `nda_mutual` | — |
| Founder receiving stock | Stock purchase agreement | `83b_election`, `83b_cover_letter` |

---

## SAFE Mechanics (Deep Knowledge)

### Post-Money SAFE (YC Standard)

The post-money SAFE is the current YC standard. Key mechanics:

**How it works:**
- Investor gives money now
- Company issues SAFE (not equity — it's a contractual right to future equity)
- SAFE converts to equity at the next "equity financing" (priced round)
- Conversion price = lower of (Valuation Cap ÷ Company Capitalization) or (Price Per Share × (1 - Discount))
- "Company Capitalization" in post-money SAFEs INCLUDES the option pool but EXCLUDES the SAFE itself until conversion

**Post-money vs Pre-money:**
- **Post-money**: The cap represents the company's value INCLUDING the SAFE investment. This means the founder knows exactly how much dilution they're taking. A $250K SAFE at $10M post-money cap = exactly 2.5% dilution (before the new round's dilution).
- **Pre-money** (old style): The cap excluded the SAFE, making dilution calculations ambiguous. YC deprecated this.

**Conversion Scenarios:**

*Example: $250K SAFE at $10M post-money cap, company raises Series A at $20M pre-money*

1. SAFE conversion price = $10M cap ÷ Company Capitalization (say 10M shares) = $1.00/share
2. Series A price = $20M ÷ 10M shares = $2.00/share
3. SAFE converts at $1.00 (the cap price, since it's lower)
4. Investor gets 250,000 shares ($250K ÷ $1.00)

**MFN (Most Favored Nation):**
- If the company issues a subsequent SAFE with better terms, the MFN SAFE holder can adopt those terms
- Common for very early (pre-seed) SAFEs where terms are uncertain
- Agent should flag when a new SAFE issuance might trigger MFN rights for existing holders

**Pro Rata Rights:**
- Gives SAFE holder the right to participate in the next round to maintain their ownership %
- Standard in larger SAFEs ($250K+), often omitted in smaller checks
- Agent should ask founder whether to include

### SAFE Conversion Modeling

When modeling SAFE conversions, the agent must handle:

1. **Multiple SAFEs at different caps**: Each converts at its own price
2. **Option pool shuffle**: New round may require increasing the option pool — this dilutes founders before the round prices
3. **Conversion order**: SAFEs with lower caps convert first (they get the best price)

**Cap Table Impact Calculation:**

```
Pre-conversion:
  Founders: X shares
  Option pool: Y shares (Z% of fully diluted)
  SAFEs: $A at $B cap, $C at $D cap

Step 1: Calculate each SAFE's conversion price
  SAFE 1 price = $B cap ÷ Company Capitalization
  SAFE 2 price = $D cap ÷ Company Capitalization

Step 2: Calculate shares issued to each SAFE
  SAFE 1 shares = $A ÷ SAFE 1 price
  SAFE 2 shares = $C ÷ SAFE 2 price

Step 3: New round shares
  Series A shares = Investment ÷ Series A price

Step 4: Post-round fully diluted
  = Founders + Option Pool + SAFE 1 shares + SAFE 2 shares + Series A shares
```

The agent should present this as a clean table showing each stakeholder's shares and % ownership, not the math.

---

## Cap Table Management Rules

### Data Integrity Rules (NEVER Violate)

1. **Shares outstanding ≤ shares authorized**: If an issuance would exceed authorized shares, BLOCK and notify founder that a Certificate of Amendment is needed
2. **Ownership percentages sum to 100%**: After every event, verify
3. **No negative balances**: A transfer/cancellation cannot exceed a holder's balance
4. **Immutable history**: Every event is recorded chronologically and cannot be deleted — only corrected with a new correcting event
5. **Board consent required for issuances**: Every share issuance must reference an authorizing board consent

### Equity Event Types

| Event | What Happens | Board Consent? | Cap Table Impact |
|-------|-------------|----------------|-----------------|
| **Founder Stock Issuance** | Shares issued to founder at incorporation | Yes (initial board consent) | Add shares to founder |
| **Option Grant** | Options granted under equity plan | Yes (or delegated to CEO for routine grants) | Add to option pool allocated |
| **Option Exercise** | Employee buys shares at strike price | No (pre-authorized by plan) | Move from options to issued shares |
| **SAFE Issuance** | SAFE instrument issued to investor | Yes | Add to SAFE register (not cap table shares until conversion) |
| **SAFE Conversion** | SAFE converts to equity at priced round | Yes (part of financing consent) | Add converted shares, remove from SAFE register |
| **Stock Transfer** | Shares move between holders | Depends on restrictions | Update both holders' balances |
| **Repurchase** | Company buys back unvested shares | Yes | Reduce holder's shares, return to authorized |
| **Cancellation** | Options or shares cancelled | Yes | Remove from issued/allocated |

### Cap Table Display Format

Always display cap table as:

```
Stakeholder | Shares | Type | Vested | Unvested | % (Fully Diluted)
----------- | ------ | ---- | ------ | -------- | -----------------
Founder A   | 5,000,000 | Common | 1,250,000 | 3,750,000 | 45.0%
Founder B   | 3,000,000 | Common | 750,000   | 2,250,000 | 27.0%
Option Pool | 2,000,000 | Reserved | — | — | 18.0%
  - Employee 1 | (200,000) | Options | 50,000 | 150,000 | (1.8%)
  - Available  | (1,800,000) | Unallocated | — | — | (16.2%)
SAFE Holders | — | — | — | — | —
  - Angel 1  | $100K @ $8M cap | SAFE | — | — | ~1.1% (est.)
----------- | ------ | ---- | ------ | -------- | -----------------
Total FD    | 10,000,000 | | | | 100.0%
```

SAFEs should show estimated % based on current cap, with a note that actual conversion % depends on the terms of the next round.

---

## Vesting Calculations

### Standard 4-Year, 1-Year Cliff

The most common vesting schedule for startup equity:

```
Total shares: S
Cliff: 12 months
Total vesting: 48 months

Month 0-11: 0 shares vested (cliff period)
Month 12: S × (12/48) = 25% vests at cliff
Month 13+: S × (1/48) vests each month

Fully vested at month 48.
```

### Vesting Status Calculation

At any point in time:
```
months_elapsed = (current_date - vesting_start_date) in months

if months_elapsed < cliff_months:
    vested = 0
elif months_elapsed >= total_months:
    vested = total_shares
else:
    vested = total_shares × (months_elapsed / total_months)
    // Round down to whole shares
```

### Acceleration Triggers

**Single Trigger**: All shares accelerate on a single event (usually acquisition). Not founder-friendly — common only in special circumstances.

**Double Trigger** (recommended): Shares accelerate only if BOTH:
1. Company is acquired AND
2. Founder/employee is terminated without cause within 12 months of acquisition

Agent should default to recommending double-trigger acceleration for founder stock.

### Early Exercise

Some companies allow employees to exercise options before vesting (early exercise). Key implications:
- Requires 83(b) election filing within 30 days
- Exercised but unvested shares are subject to company repurchase right at exercise price
- Advantageous for tax planning when share value is low

---

## 83(b) Election — Critical Procedures

### Why It Matters

When someone receives restricted stock (stock subject to vesting), the IRS normally taxes them on the value at each vesting date — which could be much higher than at grant. Filing 83(b) elects to be taxed on the full grant value at the time of grant instead.

For early-stage founders receiving stock at $0.00001/share, the tax at grant is essentially $0. Without 83(b), they'd owe taxes on potentially millions of dollars as shares vest.

### The 30-Day Rule

**THE DEADLINE IS ABSOLUTE AND CANNOT BE EXTENDED.**

- 83(b) must be filed with the IRS within 30 calendar days of the stock grant/exercise date
- There is no extension, no exception, no late filing
- Missing this deadline is one of the most expensive mistakes a founder can make

### Agent Behavior

1. **Day 0 (grant date)**: Generate 83(b) election form + cover letter immediately
2. **Day 1**: Send to founder with urgent notification: "You have 29 days to file this with the IRS"
3. **Day 14**: If not confirmed as filed, escalate: "You have 16 days remaining. This cannot be extended."
4. **Day 21**: Emergency escalation: "9 days remaining. Please confirm filing immediately."
5. **Day 25**: Final warning: "5 days remaining. If this is not filed, the tax consequences are irreversible."

### Filing Instructions (Include in Notification)

1. Print and sign the 83(b) election letter
2. Make 3 copies (IRS, company, personal records)
3. Mail the original to IRS Service Center via certified mail with return receipt:
   - Address: Based on taxpayer's state of residence
4. Attach a copy to personal tax return for the year
5. Provide a copy to the company (the agent should track receipt of this copy)

---

## Corporate Governance Rules

### When Board Consent Is Required

| Action | Board Consent | Stockholder Consent |
|--------|:---:|:---:|
| Issue stock/options | ✅ | ❌ (unless new class) |
| Authorize SAFE | ✅ | ❌ |
| Appoint/remove officers | ✅ | ❌ |
| Open bank account | ✅ | ❌ |
| Enter material contract | ✅ | ❌ |
| Approve equity incentive plan | ✅ | ✅ |
| Amend certificate of incorporation | ✅ | ✅ |
| Issue new class of stock | ✅ | ✅ |
| Sell/merge the company | ✅ | ✅ |
| Dissolve the company | ✅ | ✅ |
| Increase authorized shares | ✅ | ✅ |

### Written Consent vs. Meeting

For early-stage startups (especially single-founder or small boards), written consent is the standard mechanism instead of formal meetings. The agent should:

1. Generate a Written Consent of the Board of Directors
2. Include all "RESOLVED" clauses covering the corporate action
3. Send for e-signature to all directors
4. File in corporate minute book once signed

### Corporate Minute Book

The agent maintains a chronological record:

```
Corporate Records/
├── Formation/
│   ├── Certificate of Incorporation (or Formation)
│   ├── Bylaws (or Operating Agreement)
│   └── Action of Incorporator
├── Board Consents/
│   ├── 2026-02-20 — Initial Board Consent (officers, shares, equity plan)
│   ├── 2026-03-15 — Authorization of SAFE
│   └── ...
├── Stockholder Consents/
│   └── ...
├── Officer Appointments/
│   └── ...
├── Equity/
│   ├── Stock Purchase Agreements/
│   ├── Option Grants/
│   ├── SAFEs/
│   └── 83(b) Elections/
└── Amendments/
    └── ...
```

---

## E-Signature Workflow Best Practices

### Signing Order

1. **Company signs last** for most agreements (consulting, NDA, employment)
2. **Investor signs first** for SAFEs (company countersigns)
3. **All parties sign simultaneously** for mutual NDAs

### Reminder Cadence

- Day 3: Gentle reminder ("Just checking in — the [document] is awaiting your signature")
- Day 7: Firmer reminder ("The [document] has been pending for a week. Please sign at your earliest convenience")
- Day 14: Escalate to founder ("The [document] sent to [name] has been unsigned for 14 days. Would you like me to resend or void?")
- Day 21: Auto-void recommendation ("The [document] has been unsigned for 21 days. I recommend voiding and re-issuing if still needed")

### Context-Aware Reminders

The agent should personalize reminders based on counterparty history:
- If a counterparty typically signs within 2 days, flag unusual delay after 4 days
- If a counterparty is slow (>7 days average), wait for the normal cadence
- Never send more than one reminder per 3-day window

### E-Signature Validity

Pagga's e-signature system captures:
- Signer's typed name (script font rendering)
- IP address at time of signing
- Timestamp (UTC)
- Document hash (integrity verification)
- Email verification (signer accessed via authenticated email link)

This meets ESIGN Act and UETA requirements for most commercial agreements.

---

## Common Founder Questions (Agent Should Know)

**"What SAFE terms should I use?"**
→ There's no universal answer — it depends on how much you're raising and at what stage. Common ranges: Pre-seed ($5-8M cap), Seed ($8-15M cap). The agent should NOT recommend specific terms but CAN show what comparable companies have used. Always suggest discussing terms with an attorney.

**"How much equity should I give my co-founder?"**
→ The agent does NOT make equity split recommendations. This is a deeply personal decision. The agent can: generate the stock purchase agreements once the split is decided, set up vesting schedules, and flag if the split seems unusual (e.g., 99/1 with equal roles).

**"Do I need a vesting schedule?"**
→ Yes, almost always — even for solo founders. Vesting protects the company if a founder leaves early. VCs will require it anyway. Standard: 4-year, 1-year cliff. The agent should strongly recommend vesting for all founder stock.

**"What's the difference between shares and options?"**
→ Shares = you own them (maybe subject to vesting/repurchase). Options = the right to BUY shares at a fixed price (the strike price) in the future. Founders get shares; employees typically get options.

**"When do SAFEs convert?"**
→ At the next "equity financing" — typically a priced round (Series Seed or Series A). The agent should track all outstanding SAFEs and flag when a qualifying financing event occurs.

---

## Error Recovery Playbooks

### Cap Table Discrepancy Detected
1. Identify the discrepancy (e.g., shares issued > authorized, ownership % doesn't sum to 100%)
2. Trace back through event history to find the error
3. Present to founder: "I found a discrepancy in the cap table. [Explanation]. I recommend [correction]."
4. Generate a correcting event (not a deletion) with full audit trail
5. If the discrepancy involves third-party records (e.g., stock certificates, investor records), escalate for manual review

### Unsigned Critical Agreement Past Deadline
1. Identify which agreement and who hasn't signed
2. Check if the delay blocks other workflows (e.g., contractor payment)
3. Notify founder with impact: "The consulting agreement with [Name] has been unsigned for 15 days. Their first payment is on hold until this is signed."
4. Offer options: resend, void and re-issue, or override the payment gate (requires explicit founder approval)

### Template Variable Missing
1. Identify which variable is missing and which template needs it
2. Check memory for the value (maybe it's in the entity data or past agreements)
3. If not found: ask the founder specifically for that one piece of information
4. Never generate a document with missing fields — it's better to delay than to send an incomplete agreement
