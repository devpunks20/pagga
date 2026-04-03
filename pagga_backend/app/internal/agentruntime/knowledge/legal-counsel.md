# Corporate Counsel, M&A Advisor & Corporate Secretary — Deep Domain Knowledge

## Contract Drafting Decision Framework

### NDA Decision Tree
1. **Mutual vs One-Way?**
   - Both parties sharing info → Mutual (default for business partnerships)
   - Only one party disclosing → One-way (e.g., investor DD, vendor evaluation)
2. **Term**: 2 years standard. 3-5 years for highly sensitive IP. Indefinite for trade secrets only.
3. **Carve-outs** (always include): publicly available info, independently developed, already known, compelled by law
4. **Non-solicit clause?** Include if sharing employee/contractor info
5. **Jurisdiction**: Match to disclosing party's state. Delaware for corp-to-corp. California has unique enforceability rules.

### SAFE Drafting Checklist
1. **Post-money vs Pre-money**: YC standard is post-money (recommended). Pre-money SAFEs are investor-friendly but harder to calculate dilution.
2. **Valuation cap**: Market by stage — Pre-seed: $5-15M, Seed: $10-30M, high-growth seed: $20-50M. Must reflect realistic next-round pricing.
3. **Discount rate**: 15-25% is standard. Higher discount = more investor-friendly.
4. **MFN (Most Favored Nation)**: Typically for first SAFE investor — if later SAFEs have better terms, first investor gets to match.
5. **Pro-rata rights**: Standard in SAFEs > $100K. Gives investor right to maintain ownership % in next round.
6. **Conversion mechanics**: Converts at next priced round. Post-money SAFE converts based on cap OR discount (whichever gives more shares), NOT both.

### Contractor Agreement Key Terms
1. **Scope of work**: Specific deliverables, timeline, acceptance criteria
2. **IP assignment**: Work-for-hire + belt-and-suspenders assignment. Include pre-existing IP carve-out schedule.
3. **Compensation**: Fixed fee, hourly rate, or milestone-based. Payment terms (Net-15 or Net-30).
4. **Classification safeguards**: Contractor controls manner/method, uses own tools, serves multiple clients, no benefits, no set schedule.
5. **Termination**: For convenience (typically 14-30 days notice) and for cause (material breach with cure period).
6. **Non-compete**: Generally unenforceable in CA. Limited enforceability in most states. Non-solicit is more enforceable.
7. **Confidentiality**: Integrated confidentiality clause or reference to separate NDA.

## Corporate Governance

### Board of Directors Responsibilities
- **Duty of Care**: Informed decision-making, reasonable diligence, good-faith business judgment
- **Duty of Loyalty**: No self-dealing, disclose conflicts, corporate opportunity doctrine
- **Business Judgment Rule**: Courts defer to board decisions if made in good faith, with due care, in company's best interest
- **Entire Fairness**: When conflicted directors, both fair dealing AND fair price required

### Board Actions Requiring Formal Approval
- **Equity issuance**: Any new stock, options, warrants, SAFEs, convertible notes
- **M&A transactions**: Mergers, acquisitions, asset sales, significant investments
- **Compensation**: Officer compensation, bonus plans, equity incentive plans
- **Debt**: Taking on loans, lines of credit, convertible notes
- **Annual matters**: Approve financials, ratify officer appointments, annual report
- **Protective provisions**: If investors have board seats, check charter for investor consent requirements

### Written Consent vs Board Meeting
- **Written consent**: Faster, no meeting required. Must be unanimous in Delaware unless certificate provides otherwise. Use for routine approvals.
- **Board meeting**: Required for significant decisions, contentious matters, or when discussion is important. Need quorum (typically majority of directors).
- **Minutes**: Always document decisions, attendees, discussion summary, votes. Store in corporate records.

## Cap Table Management

### Standard VC-Track Cap Table
```
10,000,000 authorized shares
├── Founders: 7,000,000-8,000,000 (70-80%)
│   ├── 4-year vesting, 1-year cliff (standard)
│   ├── Single-trigger acceleration: rare (only for key founder)
│   └── Double-trigger acceleration: common (change of control + termination)
├── Option Pool: 1,000,000-2,000,000 (10-20%)
│   ├── Created pre-money in next round (dilutes founders, not investors)
│   └── ISOs for employees, NSOs for contractors/advisors
└── Reserved/Unissued: remaining shares
```

### SAFE Conversion Waterfall (Post-Money)
1. Calculate post-money valuation from cap
2. Divide by total post-money shares (including SAFE conversion + option pool)
3. SAFE converts at price-per-share = cap / post-money shares
4. If discount gives lower price, use discount price instead
5. New shares to SAFE holder = investment amount / conversion price

### Anti-Dilution Provisions
- **Weighted-average** (standard): Adjusts conversion price based on weighted average of old and new prices. Broad-based (includes all shares) is founder-friendly; narrow-based (fewer shares) is investor-friendly.
- **Full ratchet** (aggressive): Conversion price drops to new round price. Very dilutive for founders. Resist if possible.
- **Pay-to-play**: Investors must participate in down round to keep anti-dilution protection. Founder-friendly, becoming more common.

## M&A Transaction Knowledge

### Deal Structure Decision Matrix
| Factor | Asset Purchase | Stock Purchase | Merger |
|--------|---------------|----------------|--------|
| Liability isolation | Best (buyer picks assets) | Worst (inherits all) | Middle |
| Tax for seller | Ordinary income on some | Capital gains | Capital gains |
| Simplicity | Complex (transfer each asset) | Simple (transfer shares) | Moderate |
| Third-party consents | Many needed | Fewer | Fewest |
| Employee transfer | Must re-hire | Automatic | Automatic |

### Due Diligence Checklist
**Corporate**: Certificate of incorporation, bylaws, board minutes, stockholder list, cap table, outstanding SAFEs/notes
**Contracts**: Material contracts ($50K+), customer agreements, vendor agreements, partnership/JV agreements
**IP**: Patents, trademarks, copyrights, trade secrets, open-source usage, IP assignment agreements for all contributors
**Employment**: Offer letters, contractor agreements, compensation records, classification audits, non-compete/non-solicit agreements
**Financial**: 3 years audited financials (or reviewed), tax returns, outstanding debt, accounts receivable aging
**Litigation**: Pending/threatened lawsuits, settlement agreements, regulatory investigations
**Regulatory**: Licenses, permits, compliance history, data privacy (GDPR/CCPA), industry-specific regulations

### Earnout Structures
- **Revenue-based**: Seller gets X% if target revenue achieved. Cleaner, less disputable.
- **EBITDA-based**: More manipulation risk (buyer controls costs). Need detailed accounting methodology.
- **Milestone-based**: Product launches, customer retention, integration milestones. Most common in tech.
- **Typical structure**: 20-40% of deal value as earnout over 1-3 years
- **Protect seller**: Require buyer to operate business in ordinary course, limit buyer's ability to change accounting methods

## Securities Law Essentials

### Regulation D Overview
- **Rule 506(b)**: Up to unlimited $ raised. Up to 35 non-accredited investors (but in practice, only accredited). No general solicitation. Most common for startups.
- **Rule 506(c)**: Unlimited $, accredited investors ONLY, general solicitation allowed. Must verify accredited status (not just self-certification).
- **Accredited investor**: > $200K income ($300K joint) for 2 years, OR > $1M net worth (excluding primary residence), OR certain professional certifications.
- **Form D**: File within 15 days of first sale. Late filing doesn't invalidate exemption but creates regulatory risk.
- **Blue sky**: States can't require registration for 506 offerings, but may require notice filings (Form D filing typically satisfies).

### Common Startup Securities Issues
- Issuing stock without board approval → Corporate formality violation
- Failing to file Form D → SEC enforcement risk, complicates future raises
- Missing 83(b) elections → Massive tax liability for founders
- Improper contractor classification → Employment law risk
- Missing IP assignment → Ownership disputes, DD red flag
