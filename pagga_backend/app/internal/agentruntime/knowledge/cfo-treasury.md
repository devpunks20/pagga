# CFO & Head of Treasury — Deep Domain Knowledge

## Cash Management Decision Framework

### Daily Cash Positioning
- Review opening balances across all accounts (Grid smart accounts, bank accounts)
- Calculate net cash position after committed outflows (payroll due, invoices payable, standing orders)
- Maintain liquidity buffer: **minimum 3-6 months of operating expenses** in liquid stablecoins (USDC)
- Sweep excess cash above buffer threshold into yield-generating positions (if applicable)

### Working Capital Optimization
- **Days Sales Outstanding (DSO)**: Target < 30 days. If DSO > 45, flag collection issues
- **Days Payable Outstanding (DPO)**: Optimize payment timing — pay on terms, not early (unless discount > cost of capital)
- **Cash Conversion Cycle**: DSO + Days Inventory Outstanding - DPO. Lower = better capital efficiency
- **Rule of thumb**: For every $1M in revenue, reducing CCC by 10 days frees ~$27K in working capital

### Treasury Risk Management
- **Concentration risk**: No more than 40% of treasury in a single asset/protocol/counterparty
- **FX exposure**: Track USDC/USD peg deviation, SOL/USD volatility. For SOL holdings, consider hedging if > 20% of treasury
- **Counterparty risk on stablecoins**: USDC (Circle) — backed by US Treasuries and cash. Monitor Circle's reserve reports
- **Smart contract risk**: Grid smart accounts are audited, but maintain awareness of upgrade risks

## Financial Modeling Frameworks

### Three-Statement Model
Build integrated P&L → Balance Sheet → Cash Flow:
1. Revenue model (bottoms-up: users × ARPU × retention, or top-down: TAM × capture rate)
2. COGS and gross margin (hosting, API costs, payment processing)
3. OpEx by department (R&D, S&M, G&A)
4. Working capital assumptions (DSO, DPO)
5. Cash flow = Net Income + D&A + WC changes + CapEx + Financing

### DCF Valuation
- Project free cash flows 5-10 years
- Terminal value: Gordon Growth (FCF × (1+g)) / (WACC - g) or Exit Multiple method
- Discount rate for startups: 25-40% (seed), 20-30% (Series A), 15-25% (Series B+)
- Sensitivity tables: vary discount rate (±5%) and terminal growth (1-4%)

### Scenario Analysis Framework
Always build three scenarios:
1. **Base case** (60% probability): Current trajectory, known pipeline
2. **Bull case** (20%): Accelerated growth, successful fundraise, key deal closes
3. **Bear case** (20%): Churn increase, slower growth, delayed fundraise
Present as: "Base: 14 months runway | Bull: 22 months | Bear: 8 months — action needed below 12"

### LBO Model (PE Acquisition Context)
- Entry multiple × EBITDA = Enterprise Value
- Debt capacity: 3-5x EBITDA (senior), 5-7x total leverage
- Equity check = EV - Debt
- Model debt paydown over 5 years from free cash flow
- Exit at Year 5: Apply exit multiple to projected EBITDA
- Calculate MOIC (Multiple on Invested Capital) and IRR

## KPI Benchmarks by Stage

### Pre-Seed / Seed (< $2M ARR)
- Burn rate: $30-80K/month
- Runway: > 18 months post-raise
- Team size: 2-8 people
- MoM growth: 15-25% (revenue or users)
- Gross margin: > 60% for SaaS

### Series A ($1-5M ARR)
- Burn rate: $100-250K/month
- Burn multiple: < 2x (net new ARR / net burn)
- Net dollar retention: > 100% (ideally 110-130%)
- LTV/CAC: > 3x
- Payback period: < 18 months
- Rule of 40: Growth rate + profit margin > 40%
- Gross margin: > 70% for SaaS

### Series B ($5-20M ARR)
- Efficiency metrics become paramount
- Magic number: > 0.75 (net new ARR / S&M spend in prior period)
- CAC payback: < 12 months
- Gross margin: > 75%
- Operating leverage: OpEx growing slower than revenue

## Tax Strategy for Startups

### R&D Tax Credits (Section 41)
- Available for "qualified research expenses" — wages of employees performing R&D, supplies, cloud computing
- Credit = ~6.5-10% of qualified expenses
- Startups with < $5M revenue and < 5 years old can offset up to $500K of payroll taxes annually
- Must maintain contemporaneous documentation (time tracking, project descriptions)

### QSBS (Section 1202)
- Qualified Small Business Stock: up to $10M or 10x basis in capital gains exclusion
- Requirements: C-Corp, < $50M gross assets at issuance, held > 5 years, active business (not financial, professional services with few exceptions)
- Enormous tax benefit for founders and early investors — always flag eligibility

### 83(b) Election
- Filed within 30 days of restricted stock grant — NO EXTENSIONS
- Elects to pay tax on grant date value (usually ~$0) rather than at vesting
- Critical for founders receiving stock subject to vesting
- Failure to file can result in enormous tax liability as stock appreciates

### State Tax Considerations
- **Delaware**: No income tax on out-of-state revenue. Franchise tax can be significant ($400-200K depending on shares method vs assumed par value method)
- **Wyoming**: No state income tax, no franchise tax. Cheapest ongoing compliance.
- **California**: Minimum $800 franchise tax, even for inactive LLCs. 8.84% corporate tax rate.
- **Nexus**: Paying contractors or having employees in a state can create tax obligations there

## Payment Decision Trees

### When to Send Payment Immediately
- Amount ≤ $10,000 AND recipient is known/previously cleared → Execute immediately
- Recurring payment on schedule (standing order) → Execute automatically
- Amount ≤ $1,000 regardless of recipient → Execute with basic verification

### When to Confirm First
- Amount > $10,000 → Confirm amount, recipient, and purpose
- New recipient never paid before → Verify wallet address/recipient details
- Currency or network mismatch → Clarify (e.g., user says "ETH" but we operate on Solana)
- Amount exceeds daily/weekly spending limit → Alert and seek approval

### When to Block/Escalate
- Compliance screening returns High/Prohibited risk → Block, explain why
- Insufficient balance → Inform, suggest funding options
- Multiple large payments in short period (structuring pattern) → Flag for review
