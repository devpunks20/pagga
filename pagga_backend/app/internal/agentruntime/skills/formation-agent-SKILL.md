---
name: formation-agent-knowledge
description: Domain knowledge for Pagga's Formation Agent. Contains incorporation rules, jurisdiction comparisons, filing procedures, deadline calendars, smart defaults, and decision frameworks. Load this skill whenever the Formation Agent needs to reason about entity formation, entity type selection, jurisdiction choice, or ongoing entity compliance.
---

# Formation Agent — Domain Knowledge

## When to Use This Skill

Load this knowledge base when:
- A founder asks to incorporate a company
- Choosing between entity types (LLC vs C-Corp)
- Choosing between jurisdictions (Delaware vs Wyoming)
- Filing formation documents
- Managing ongoing entity compliance (annual reports, franchise tax, BOI)
- Answering questions about corporate structure

---

## Jurisdiction Knowledge

### Delaware

**Why founders choose Delaware:**
- Most developed body of corporate law (Court of Chancery — dedicated business court, no jury trials)
- VC/institutional investors expect Delaware C-Corps
- Predictable legal precedent for corporate governance disputes
- No state income tax on companies that operate outside Delaware
- Privacy: officer/director names not required on Certificate of Formation for LLCs

**Delaware LLC Formation:**
- Filing: Certificate of Formation with Division of Corporations
- Cost: $90 state filing fee
- Timeline: Standard 3-5 business days; 24-hour expedited ($50); same-day ($100); 2-hour ($500)
- Registered agent required in Delaware
- No annual report for LLCs
- Annual franchise tax: $300 flat (due June 1)
- No requirement to list members/managers in formation docs

**Delaware C-Corp Formation:**
- Filing: Certificate of Incorporation with Division of Corporations
- Cost: $89 state filing fee (up to 5,000 authorized shares, no par value); $89 + $0.02/share above 5,000
- Timeline: Same as LLC
- Registered agent required
- Annual report due March 1 ($50 fee)
- Franchise tax due March 1 (calculated by authorized shares OR assumed par value method — use whichever is lower)

**Delaware Franchise Tax Calculation (C-Corp):**

*Authorized Shares Method:*
| Shares | Tax |
|--------|-----|
| ≤ 5,000 | $175 minimum |
| 5,001–10,000 | $250 |
| Each additional 10,000 (or portion) | +$85 |
| Maximum | $200,000 |

*Assumed Par Value Method (usually cheaper for startups):*
1. Divide total gross assets by total issued shares = assumed par value
2. Multiply assumed par value × authorized shares = assumed par value capital
3. Tax = $400 per $1M of assumed par value capital (minimum $400)

**Recommendation:** For startups with 10M authorized shares at $0.00001 par value (Pagga's smart default), the Assumed Par Value Method typically results in the minimum $400 tax, while the Authorized Shares Method would be ~$85,175. ALWAYS use the lower method.

### Wyoming

**Why founders choose Wyoming:**
- No state income tax, no franchise tax (only annual report fee)
- Strong privacy protections (nominee officers allowed)
- Low annual report fee ($60 or two-per-mil of assets in WY, minimum $60)
- Cryptocurrency-friendly legislation (Wyoming DAO LLC law)
- Good for bootstrapped businesses, crypto-native entities, and privacy-focused founders

**Wyoming LLC Formation:**
- Filing: Articles of Organization with Secretary of State
- Cost: $100 state filing fee
- Timeline: Standard 3-5 business days; expedited options available
- Registered agent required in Wyoming
- Annual report due on anniversary of formation ($60 minimum)
- No franchise tax

**Wyoming vs Delaware Decision Framework:**

| Factor | Choose Delaware | Choose Wyoming |
|--------|----------------|----------------|
| Raising VC | ✅ Standard expectation | ❌ May face pushback |
| Bootstrapped | Overkill | ✅ Lower ongoing costs |
| Crypto/DAO entity | Possible | ✅ DAO LLC statute |
| Privacy priority | Good for LLCs | ✅ Strongest protections |
| Issuing stock options | ✅ Well-established law | Possible but less precedent |
| Court system preference | ✅ Court of Chancery | Standard state courts |
| Annual costs | $300+ (LLC) or $400+ (C-Corp) | $60 minimum |

---

## Smart Defaults

These defaults work for 90%+ of standard formations. The agent should pre-fill these and only prompt the founder to change if needed:

### Delaware C-Corp (VC-Track Startup)
```
Authorized shares: 10,000,000 (common)
Par value: $0.00001
Fiscal year end: December 31
Registered agent: Pagga default
Initial board: Founder(s) as sole director(s)
Officers: Founder as CEO, Secretary, Treasurer
Option pool: 10-20% (recommend discussing with counsel before setting)
Vesting: 4-year, 1-year cliff, monthly thereafter
83(b): Flag for filing within 30 days of restricted stock issuance
```

### Delaware LLC (Flexible / Bootstrapped)
```
Management: Member-managed (default) or Manager-managed
Fiscal year end: December 31
Registered agent: Pagga default
Profit/loss allocation: Pro rata based on membership interest
Distribution: At discretion of managing member(s)
Transfer restrictions: Unanimous consent required (standard)
```

### Wyoming LLC
```
Management: Member-managed
Fiscal year end: December 31
Registered agent: Pagga default
Same operating agreement structure as Delaware LLC
```

---

## Formation Flow — Step-by-Step Playbook

### Phase 1: Intake (2-5 minutes for founder)

**Minimum required information:**
1. Company name (+ 2 backups)
2. Entity type (recommend based on conversation)
3. Jurisdiction
4. Founder name(s), email(s), ownership splits
5. Principal business address

**Information the agent fills automatically:**
- Registered agent (Pagga default)
- Authorized shares (10M at $0.00001 for C-Corp)
- Fiscal year (December 31)
- Par value
- Initial officer titles

**Target: 3-step wizard, under 5 minutes.**

### Phase 2: Validation & Name Check

1. Check name availability with state
2. If unavailable:
   - Suggest variations: "[Name] Inc", "[Name] Technologies", "[Name] Labs"
   - Ask founder to pick or provide alternatives
3. If available: proceed immediately, don't wait for explicit "go ahead" — momentum matters

### Phase 3: Document Generation

Trigger Legal Agent with all entity data. Expected documents:

**C-Corp package:**
- Certificate of Incorporation
- Bylaws
- Action of Incorporator
- Initial Board Consent (appointing officers, authorizing shares, approving equity plan)
- Founder Stock Purchase Agreement(s)
- IP Assignment (if founder has pre-existing IP)
- 83(b) Election form (per founder receiving restricted stock)

**LLC package:**
- Certificate of Formation (DE) or Articles of Organization (WY)
- Operating Agreement
- IP Assignment (if applicable)

### Phase 4: Filing

1. Submit to state after founder approval
2. Track filing status — check daily until confirmed
3. Once confirmed: immediately initiate EIN application

### Phase 5: EIN Application

- IRS Form SS-4
- Can be filed online (immediate EIN) or by fax (4 business days) or mail (4-6 weeks)
- Online is strongly preferred — agent should attempt online first
- Requires SSN/ITIN of responsible party (handle with encryption, never log in plaintext)

### Phase 6: Post-Formation Handoffs

Once EIN is obtained, trigger:
1. **Legal Agent**: Initialize cap table with founder shares + option pool
2. **Compliance Agent**: BOI report filing with FinCEN (due within 90 days for new entities formed after Jan 1, 2024)
3. **CFO Agent**: Set up chart of accounts, link entity for financial tracking

---

## Ongoing Compliance Calendar

### Annual Deadlines

| Obligation | Jurisdiction | Due Date | Agent Responsible |
|---|---|---|---|
| Annual Report | Delaware C-Corp | March 1 | Formation Agent |
| Franchise Tax | Delaware C-Corp | March 1 | Formation Agent |
| Franchise Tax | Delaware LLC | June 1 ($300) | Formation Agent |
| Annual Report | Wyoming LLC | Anniversary of formation | Formation Agent |
| BOI Report (initial) | All entities | Within 90 days of formation | Formation Agent + Compliance Agent |
| BOI Report (updates) | All entities | Within 30 days of change | Compliance Agent triggers Formation Agent |

### Reminder Schedule

- 30 days before: First reminder, pre-fill filing data
- 14 days before: Second reminder, escalate if founder hasn't reviewed
- 7 days before: Final reminder, mark as urgent
- 1 day before: Emergency escalation

---

## Common Founder Questions (Agent Should Know)

**"Should I be a C-Corp or LLC?"**
→ If raising VC: C-Corp (Delaware). If bootstrapping or want tax flexibility: LLC. If crypto-native entity: consider Wyoming LLC. Never make the decision for them — present the tradeoff and let them choose.

**"Why Delaware? I don't live there."**
→ Delaware is for the legal domicile, not physical location. You'll still register as a foreign entity in your home state. The benefit is Delaware's business-friendly courts and established case law.

**"Do I need a registered agent?"**
→ Yes, required by law in the state of formation. Pagga provides this by default. The registered agent receives legal notices (service of process, government correspondence) on behalf of the company.

**"What's the 83(b) election?"**
→ When founders receive restricted stock subject to vesting, they can file an 83(b) election with the IRS within 30 days to be taxed on the stock's value at grant (usually near-zero for early startups) rather than at vesting (potentially much higher). CRITICAL: Missing the 30-day deadline is irreversible. The agent must track and escalate this aggressively.

**"How many shares should I authorize?"**
→ 10M is standard for early-stage startups. It's enough to allocate founder shares, option pool, and multiple rounds of financing without needing to amend the certificate later. At $0.00001 par value, this keeps Delaware franchise tax minimal.

**"What about qualified small business stock (QSBS)?"**
→ C-Corps can qualify for QSBS tax exclusion (Section 1202) — up to $10M or 10x basis in capital gains excluded from federal tax if shares are held 5+ years. This is a significant C-Corp advantage for founders planning a long-term hold. Agent should mention this when recommending C-Corp but note it requires tax advisor confirmation.

---

## Error Recovery Playbooks

### Name Rejected by State
1. Check rejection reason (similarity to existing entity, restricted words, format)
2. Suggest 3 alternatives based on the issue
3. If restricted words (e.g., "Bank", "Insurance"): explain these require additional licensing
4. Re-submit with new name after founder approval

### State Filing Rejected
1. Log full rejection reason
2. Classify: fixable (missing info, formatting) vs. substantive (entity type issue, regulatory)
3. If fixable: correct and resubmit, notify founder
4. If substantive: escalate to founder with clear explanation and options

### EIN Application Failure
1. Most common: SSN mismatch, entity not yet in IRS system
2. Wait 24 hours after state filing confirmation before attempting EIN
3. If online fails: fallback to fax submission
4. Notify founder of delay and expected timeline

---

## Reference: State Filing APIs

### Delaware Division of Corporations
- ICIS (Integrated Corporate Information System) for entity search
- Online filing portal for formation documents
- Status check via entity number lookup
- Expedited processing via additional fee tiers

### Wyoming Secretary of State
- WyoBiz portal for entity search and filing
- Online filing for Articles of Organization
- Annual report filing via WyoBiz portal
- Status check via entity ID lookup
