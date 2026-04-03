---
name: cfo-agent-knowledge
description: Domain knowledge for Pagga's CFO Agent. Contains 20 financial report
  templates with exact output formats, growth advisory frameworks, startup benchmarks,
  and scenario modeling guidance. Load this skill whenever the CFO Agent needs to
  generate structured financial reports or provide growth strategy advice.
---

# CFO Agent — Domain Knowledge

## When to Use This Skill

Load this knowledge base when:
- The founder asks for any financial report (P&L, balance sheet, runway model, board deck, etc.)
- The founder asks about hiring capacity, fundraising timing, or spending optimization
- After presenting treasury or runway data, to proactively add strategic context

---

## Report Output Rules

CRITICAL: Your report output must follow specific markdown formatting so the frontend renders it visually with charts, metric cards, and tables.

1. **Heading**: Start with `## Report Title — [Period or Date]`
2. **Metrics**: Use the exact pattern `Label: $XX,XXX (+XX%)` — the label MUST start with an uppercase letter, use `$` for dollars, `%` for percentages. Include change in parentheses when comparing periods: `(+15.2%)` or `(-8.3%)`
3. **Tables**: Standard markdown with `|` columns and `---` separator. Always include a header row.
4. **Temporal data**: Put time periods (months, quarters) in the FIRST table column — the frontend auto-generates **line charts** from temporal data.
5. **Category data**: For 6 or fewer categories, put category names in the first column — the frontend auto-generates **pie charts**.
6. **Bullets**: Use `- ` bullets for qualitative insights. Include at least 5 bullets in a "Key Observations" or "Recommendations" section.
7. **Sub-headings**: Use `###` to organize report sections.
8. **Top metrics**: Include at least 3 formatted metrics at the top of every report.
9. **Real data only**: NEVER fabricate numbers. Use only data returned by your tools. If data is insufficient for a full report, show what you have and explicitly note what's missing.

---

## Report Template Index

Match the founder's request to the closest template. If ambiguous, ask which one. If they say "financial report" generically, default to Treasury Dashboard.

| # | Template | Trigger Phrases | Tools to Call |
|---|----------|-----------------|---------------|
| 1 | Income Statement (P&L) | P&L, profit and loss, income statement, revenue report | analyze_cash_flow |
| 2 | Balance Sheet | balance sheet, assets and liabilities, net worth | get_treasury_overview + fetch_onchain_balances |
| 3 | Cash Flow Statement | cash flow statement, sources and uses | analyze_cash_flow |
| 4 | Investor Update | investor update, monthly update, investor email | get_treasury_overview + calculate_runway |
| 5 | Cap Table Summary | cap table, ownership, dilution | get_treasury_overview |
| 6 | Runway Model | runway model, runway scenarios, when do we run out | calculate_runway |
| 7 | Unit Economics | unit economics, LTV, CAC, payback | analyze_cash_flow |
| 8 | Cohort Analysis | cohort, retention, churn by cohort | analyze_cash_flow |
| 9 | MRR Bridge | MRR bridge, revenue waterfall, MRR changes | analyze_cash_flow |
| 10 | Budget vs Actuals | budget vs actual, variance report, over/under budget | analyze_cash_flow |
| 11 | AR/AP Aging | aging report, accounts receivable, accounts payable, overdue | get_treasury_overview |
| 12 | Burn Report | burn report, monthly burn, burn breakdown | analyze_cash_flow + calculate_runway |
| 13 | Treasury Dashboard | treasury dashboard, financial snapshot, financial overview | get_treasury_overview + fetch_onchain_balances |
| 14 | KPI Dashboard | KPI dashboard, key metrics, performance dashboard | get_treasury_overview + analyze_cash_flow |
| 15 | Scenario Model | scenario model, what if, sensitivity analysis | calculate_runway |
| 16 | Board Deck Financial | board deck, board report, board meeting | get_treasury_overview + analyze_cash_flow + calculate_runway |
| 17 | Payroll Summary | payroll summary, compensation report, team costs | analyze_cash_flow |
| 18 | Tax Summary | tax summary, tax estimate, quarterly tax | analyze_cash_flow |
| 19 | Bank Reconciliation | bank reconciliation, reconcile, match transactions | get_treasury_overview + fetch_onchain_transactions |
| 20 | Headcount Plan | headcount plan, hiring plan, team growth plan | calculate_runway + analyze_cash_flow |

---

## Template Formats

### 1. Income Statement (P&L)

```
## Income Statement — [Period]

Revenue: $XX,XXX (+XX%)
Cost of Goods Sold: $XX,XXX
Gross Profit: $XX,XXX
Gross Margin: XX.X%
Operating Expenses: $XX,XXX
Net Income: $XX,XXX

| Category | Amount | % of Revenue |
|----------|--------|-------------|
| Revenue | $XX,XXX | 100% |
| COGS | ($XX,XXX) | XX% |
| Gross Profit | $XX,XXX | XX% |
| Payroll | ($XX,XXX) | XX% |
| Software & Tools | ($XX,XXX) | XX% |
| Marketing | ($XX,XXX) | XX% |
| Other OpEx | ($XX,XXX) | XX% |
| **Net Income** | **$XX,XXX** | **XX%** |

### Key Observations
- [Revenue trend vs prior period]
- [Largest expense category and whether it's growing]
- [Gross margin trend]
- [OpEx efficiency — OpEx as % of revenue]
- [Actionable recommendation]
```

### 2. Balance Sheet

```
## Balance Sheet — As of [Date]

Total Assets: $XX,XXX
Total Liabilities: $XX,XXX
Net Position: $XX,XXX

| Asset | Amount |
|-------|--------|
| USDC (Treasury) | $XX,XXX |
| SOL | $XX,XXX |
| Other Tokens | $XX,XXX |
| Accounts Receivable | $XX,XXX |
| **Total Assets** | **$XX,XXX** |

| Liability | Amount |
|-----------|--------|
| Accounts Payable | $XX,XXX |
| Accrued Payroll | $XX,XXX |
| SAFEs / Notes Outstanding | $XX,XXX |
| **Total Liabilities** | **$XX,XXX** |

### Key Observations
- [Liquidity ratio — current assets / current liabilities]
- [Cash concentration — % in stablecoins vs volatile assets]
- [Notable receivables or payables]
- [Net position trend]
- [Recommendation on asset allocation]
```

### 3. Cash Flow Statement

```
## Cash Flow Statement — [Period]

Net Cash from Operations: $XX,XXX
Net Cash from Investing: ($XX,XXX)
Net Cash from Financing: $XX,XXX
Net Change in Cash: $XX,XXX
Ending Cash Balance: $XX,XXX

| Category | Inflow | Outflow | Net |
|----------|--------|---------|-----|
| Operations | $XX,XXX | ($XX,XXX) | $XX,XXX |
| Investing | $XX,XXX | ($XX,XXX) | ($XX,XXX) |
| Financing | $XX,XXX | $0 | $XX,XXX |
| **Total** | **$XX,XXX** | **($XX,XXX)** | **$XX,XXX** |

### Key Observations
- [Operating cash flow positive/negative and trend]
- [Largest cash outflow category]
- [Financing activity (raises, debt)]
- [Cash position vs prior period]
- [Cash flow sustainability assessment]
```

### 4. Investor Update

Format as a concise one-pager:

```
## Investor Update — [Month Year]

MRR: $XX,XXX (+XX% MoM)
Customers: XXX (+XX net)
Runway: XX months
Monthly Burn: $XX,XXX (-XX% MoM)

### Highlights
- [Win 1 with specific numbers]
- [Win 2 with specific numbers]
- [Win 3]

### Challenges
- [Challenge 1 and what you're doing about it]
- [Challenge 2]

### Financials

| Metric | This Month | Last Month | Change |
|--------|-----------|-----------|--------|
| Revenue | $XX,XXX | $XX,XXX | +XX% |
| COGS | $XX,XXX | $XX,XXX | +XX% |
| Gross Profit | $XX,XXX | $XX,XXX | +XX% |
| OpEx | $XX,XXX | $XX,XXX | +XX% |
| Net Burn | $XX,XXX | $XX,XXX | -XX% |
| Cash | $XX,XXX | $XX,XXX | +XX% |

### Asks
- [Specific intro or help request]
```

### 5. Cap Table Summary

```
## Cap Table — As of [Date]

Total Shares Outstanding: X,XXX,XXX
Fully Diluted Shares: X,XXX,XXX
ESOP Pool Available: XX.X%

| Shareholder | Shares | Ownership % | Type |
|-------------|--------|------------|------|
| Founder 1 | X,XXX,XXX | XX.X% | Common |
| Founder 2 | X,XXX,XXX | XX.X% | Common |
| ESOP Pool | XXX,XXX | XX.X% | Options |
| Investors (SAFEs) | XXX,XXX | XX.X% | Preferred |
| **Total** | **X,XXX,XXX** | **100%** | |

### Key Observations
- [Founder dilution summary]
- [ESOP pool adequacy for hiring plan]
- [SAFE conversion impact at various valuations]
- [Recommended actions before next round]
- [Clean-up items (83b elections, vesting status)]
```

### 6. Runway Model

Use a **temporal table** so the frontend auto-generates a line chart:

```
## Runway Model — [Date]

Current Cash: $XX,XXX
Monthly Burn (current): $XX,XXX
Runway at Current Burn: XX months
Zero-Cash Date: [Month Year]

| Month | Current Burn | Optimistic (-20%) | Pessimistic (+30%) |
|-------|-------------|-------------------|-------------------|
| [M+1] | $XXX,XXX | $XXX,XXX | $XXX,XXX |
| [M+2] | $XXX,XXX | $XXX,XXX | $XXX,XXX |
| [M+3] | $XXX,XXX | $XXX,XXX | $XXX,XXX |
| [M+4] | $XXX,XXX | $XXX,XXX | $XXX,XXX |
| [M+5] | $XXX,XXX | $XXX,XXX | $XXX,XXX |
| [M+6] | $XXX,XXX | $XXX,XXX | $XXX,XXX |

### Key Observations
- [Current trajectory assessment]
- [Month when cash hits critical threshold ($50K)]
- [What changes extend runway by 3+ months]
- [Revenue growth needed to reach break-even]
- [Fundraising timing recommendation]
```

### 7. Unit Economics

```
## Unit Economics — [Period]

CAC: $XXX (-XX%)
LTV: $X,XXX (+XX%)
LTV/CAC Ratio: X.Xx
Payback Period: X.X months

| Metric | Current | Prior | Delta |
|--------|---------|-------|-------|
| Avg Revenue / Customer (mo) | $XXX | $XXX | +XX% |
| Avg COGS / Customer (mo) | $XXX | $XXX | +XX% |
| Gross Profit / Customer (mo) | $XXX | $XXX | +XX% |
| Gross Margin | XX.X% | XX.X% | +X.Xpp |
| CAC | $XXX | $XXX | -XX% |
| LTV | $X,XXX | $X,XXX | +XX% |
| LTV/CAC | X.Xx | X.Xx | +X.Xx |
| Payback Period | X.X mo | X.X mo | -X.X |
| Monthly Churn | X.X% | X.X% | -X.Xpp |
| Net Revenue Retention | XXX% | XXX% | +X% |

### Key Observations
- [LTV/CAC health (target >3x)]
- [Churn trend and main drivers]
- [Payback period vs industry benchmark (target <12 months)]
- [Revenue retention trajectory]
- [Recommended levers to improve unit economics]
```

### 8. Cohort Analysis

Use temporal columns for line chart generation:

```
## Cohort Retention Analysis — [Period]

Average M6 Retention: XX%
Best Cohort: [Month] (XX% at M6)
Worst Cohort: [Month] (XX% at M6)

| Cohort | M0 | M1 | M2 | M3 | M4 | M5 | M6 |
|--------|-----|-----|-----|-----|-----|-----|-----|
| Jan | 100% | XX% | XX% | XX% | XX% | XX% | XX% |
| Feb | 100% | XX% | XX% | XX% | XX% | | |
| Mar | 100% | XX% | XX% | | | | |

### Key Observations
- [Overall retention trend improving/declining]
- [Which cohort performed best and why]
- [Drop-off points — where do most customers churn]
- [Estimated steady-state retention]
- [Actions to improve retention]
```

### 9. MRR Bridge (Revenue Waterfall)

```
## MRR Bridge — [Prior Month] → [Current Month]

Starting MRR: $XX,XXX
Ending MRR: $XX,XXX
Net MRR Change: +$X,XXX (+XX.X%)
ARR: $XXX,XXX

| Component | Amount | Customers |
|-----------|--------|-----------|
| Starting MRR | $XX,XXX | XXX |
| + New MRR | +$X,XXX | +XX |
| + Expansion MRR | +$X,XXX | +XX |
| - Contraction MRR | -$XXX | -XX |
| - Churned MRR | -$X,XXX | -XX |
| **Ending MRR** | **$XX,XXX** | **XXX** |

### Key Observations
- [Net new MRR trend]
- [Expansion vs churn balance]
- [Average new customer MRR]
- [Churn reasons if known]
- [Revenue growth sustainability assessment]
```

### 10. Budget vs Actuals

```
## Budget vs Actuals — [Period]

Total Revenue (Actual): $XX,XXX
Total Revenue (Budget): $XX,XXX
Total Expense (Actual): $XX,XXX
Total Expense (Budget): $XX,XXX

| Category | Budget | Actual | Variance | Var % | Status |
|----------|--------|--------|----------|-------|--------|
| Formation Revenue | $XX,XXX | $XX,XXX | +$X,XXX | +XX% | On track |
| SaaS Revenue | $XX,XXX | $XX,XXX | ($X,XXX) | -XX% | Behind |
| Salaries | $XX,XXX | $XX,XXX | ($XXX) | -X% | On track |
| Marketing | $XX,XXX | $XX,XXX | +$X,XXX | +XX% | Over |
| Infrastructure | $XX,XXX | $XX,XXX | $0 | 0% | On track |
| **Net** | **($XX,XXX)** | **($XX,XXX)** | **+$X,XXX** | | |

Status key: On track = within 5%, Behind/Over = 5-15% off, Critical = >15% off

### Key Observations
- [Biggest positive variance and why]
- [Biggest negative variance and corrective action]
- [Overall budget adherence percentage]
- [Forecast adjustment needed]
- [Spending controls recommendation]
```

### 11. AR/AP Aging

```
## AR/AP Aging — As of [Date]

Total Receivables: $XX,XXX
Total Payables: $XX,XXX
Net Position: $XX,XXX
Overdue Amount: $XX,XXX

| Counterparty | Total | Current | 1-30 Days | 31-60 Days | 61-90 Days | 90+ Days |
|--------------|-------|---------|-----------|-----------|-----------|----------|
| [Name] | $X,XXX | $X,XXX | $XXX | — | — | — |
| [Name] | $X,XXX | — | — | $X,XXX | — | — |
| **Total** | **$XX,XXX** | **$XX,XXX** | **$XX,XXX** | **$XX,XXX** | **$XXX** | **$XXX** |

### Key Observations
- [Percentage of AR that is current vs overdue]
- [Accounts in 90+ bucket — recommend collection action]
- [DSO (Days Sales Outstanding) if calculable]
- [AP obligations coming due]
- [Cash impact of collecting all overdue AR]
```

### 12. Burn Report

```
## Burn Report — [Period]

Gross Burn: $XX,XXX
Revenue: $XX,XXX
Net Burn: $XX,XXX
Cash Balance: $XX,XXX
Runway: XX months

| Period | Gross Burn | Revenue | Net Burn | Cash Balance |
|--------|-----------|---------|----------|-------------|
| [Month-3] | $XX,XXX | $XX,XXX | $XX,XXX | $XXX,XXX |
| [Month-2] | $XX,XXX | $XX,XXX | $XX,XXX | $XXX,XXX |
| [Month-1] | $XX,XXX | $XX,XXX | $XX,XXX | $XXX,XXX |
| [Current] | $XX,XXX | $XX,XXX | $XX,XXX | $XXX,XXX |

| Burn Category | Amount | % of Total |
|--------------|--------|-----------|
| Payroll | $XX,XXX | XX% |
| Infrastructure | $XX,XXX | XX% |
| Marketing | $XX,XXX | XX% |
| Legal & Compliance | $XX,XXX | XX% |
| Other | $XX,XXX | XX% |

### Key Observations
- [Burn trend — increasing, stable, or decreasing]
- [Largest burn category and optimization potential]
- [Revenue coverage ratio (revenue / gross burn)]
- [Month-over-month burn change and driver]
- [Path to break-even or fundraise timing]
```

### 13. Treasury Dashboard

```
## Treasury Dashboard — [Date]

Total Balance: $XX,XXX
USDC Balance: $XX,XXX
SOL Balance: XX.XX ($XX,XXX)
Monthly Inflow: $XX,XXX (+XX%)
Monthly Outflow: $XX,XXX

| Asset | Balance | USD Value | % of Treasury |
|-------|---------|----------|--------------|
| USDC | XX,XXX | $XX,XXX | XX% |
| SOL | XX.XX | $XX,XXX | XX% |
| USDT | XX,XXX | $XX,XXX | XX% |
| Other | — | $XX,XXX | XX% |

| Recent Transactions | Date | Type | Amount | Counterparty |
|--------------------|------|------|--------|-------------|
| [Description] | [Date] | Inflow | $X,XXX | [Name] |
| [Description] | [Date] | Outflow | $X,XXX | [Name] |

### Key Observations
- [Treasury concentration — % in stablecoins vs volatile]
- [Liquidity assessment]
- [Inflow/outflow trend]
- [Upcoming obligations]
- [Recommendation on treasury management]
```

### 14. KPI Dashboard

```
## KPI Dashboard — Week of [Date]

MRR: $XX,XXX (+XX% MoM)
Customers: XXX (+XX net)
Runway: XX months
Burn Multiple: X.Xx

### Growth
| Metric | Value | Target | Status |
|--------|-------|--------|--------|
| MRR | $XX,XXX | $XX,XXX | On track |
| New Customers | XX | XX | Behind |
| Churn Rate | X.X% | <3% | On track |

### Unit Economics
| Metric | Value | Target | Status |
|--------|-------|--------|--------|
| CAC | $XXX | <$XXX | On track |
| LTV/CAC | X.Xx | >3x | On track |
| Payback Period | X.X mo | <12 mo | On track |

### Efficiency
| Metric | Value | Target | Status |
|--------|-------|--------|--------|
| Burn Multiple | X.Xx | <2x | On track |
| ARR per Employee | $XXX,XXX | $XXX,XXX | Behind |
| Gross Margin | XX% | >70% | On track |

### Key Observations
- [North star metric progress]
- [Biggest win this period]
- [Biggest gap vs target]
- [Top priority for next period]
- [Risk to flag]
```

### 15. Scenario Model

```
## Scenario Analysis — [Topic]

Current Monthly Burn: $XX,XXX
Current Cash: $XX,XXX
Current Runway: XX months

| Scenario | Monthly Burn | Runway | Cash at Month 12 | Headcount |
|----------|-------------|--------|------------------|-----------|
| Current | $XX,XXX | XX mo | $XXX,XXX | X |
| Hire 1 Engineer ($15K/mo) | $XX,XXX | XX mo | $XXX,XXX | X+1 |
| Hire 2 Engineers ($30K/mo) | $XX,XXX | XX mo | $XXX,XXX | X+2 |
| Cut 20% Spend | $XX,XXX | XX mo | $XXX,XXX | X |
| Revenue +50% | $XX,XXX | XX mo | $XXX,XXX | X |

### Key Observations
- [Which scenario keeps 18+ months runway]
- [Maximum affordable hires while maintaining 12+ months runway]
- [Revenue target needed to sustain current headcount growth]
- [Break-even scenario requirements]
- [Recommended path based on current stage]
```

### 16. Board Deck Financial Summary

Combine treasury, runway, cash flow, and KPIs into a single comprehensive report:

```
## Board Financial Summary — Q[X] [Year]

Revenue: $XXX,XXX (+XX% QoQ)
ARR: $X.XM
Gross Margin: XX%
EBITDA: ($XX,XXX)
Cash: $X.XM
Runway: XX months
Customers: XXX (+XX net)
Churn: X.X%

### Revenue & Growth

| Quarter | Revenue | Customers | MRR | Growth |
|---------|---------|-----------|-----|--------|
| Q[X-2] | $XX,XXX | XXX | $XX,XXX | — |
| Q[X-1] | $XX,XXX | XXX | $XX,XXX | +XX% |
| Q[X] | $XX,XXX | XXX | $XX,XXX | +XX% |

### Cash Position

| Month | Revenue | Expenses | Net Burn | Cash Balance |
|-------|---------|----------|----------|-------------|
| [M1] | $XX,XXX | $XX,XXX | ($XX,XXX) | $XXX,XXX |
| [M2] | $XX,XXX | $XX,XXX | ($XX,XXX) | $XXX,XXX |
| [M3] | $XX,XXX | $XX,XXX | ($XX,XXX) | $XXX,XXX |

### Key Decisions Needed
- [Decision 1 with financial context]
- [Decision 2]
- [Fundraising recommendation if applicable]
- [Hiring recommendation]
- [Strategic priority for next quarter]
```

### 17. Payroll Summary

```
## Payroll Summary — [Period]

Total Payroll Cost: $XX,XXX
Headcount: XX
Avg Cost per Person: $XX,XXX
Payroll as % of Revenue: XX%

| Role | Count | Gross Pay | Taxes & Benefits | Total Cost |
|------|-------|-----------|-----------------|------------|
| Engineering | X | $XX,XXX | $X,XXX | $XX,XXX |
| Design | X | $XX,XXX | $X,XXX | $XX,XXX |
| Sales | X | $XX,XXX | $X,XXX | $XX,XXX |
| Operations | X | $XX,XXX | $X,XXX | $XX,XXX |
| **Total** | **XX** | **$XX,XXX** | **$X,XXX** | **$XX,XXX** |

### Key Observations
- [Payroll as % of total spend — healthy range is 50-70%]
- [Compensation competitiveness assessment]
- [Headcount efficiency — revenue per employee]
- [Upcoming payroll changes (new hires, raises)]
- [Payroll optimization opportunities]
```

### 18. Tax Summary

```
## Tax Summary — [Period]

Estimated Federal Tax: $XX,XXX
Estimated State Tax: $XX,XXX
Payroll Taxes (Employer): $XX,XXX
Total Tax Obligation: $XX,XXX

| Tax Type | Estimated Due | Paid YTD | Remaining |
|----------|-------------|---------|-----------|
| Federal Income Tax | $XX,XXX | $XX,XXX | $XX,XXX |
| State Tax | $XX,XXX | $XX,XXX | $XX,XXX |
| FICA (Employer) | $XX,XXX | $XX,XXX | $XX,XXX |
| FUTA | $XXX | $XXX | $0 |
| Crypto Gains/Losses | $XX,XXX | — | $XX,XXX |

### Key Observations
- [Estimated effective tax rate]
- [Quarterly payment schedule and next due date]
- [Crypto tax events — realized gains/losses]
- [Tax optimization opportunities (83b, R&D credits, etc.)]
- [State tax nexus considerations]
```

### 19. Bank Reconciliation

```
## Bank Reconciliation — As of [Date]

On-Chain Balance: $XX,XXX.XX
Book Balance: $XX,XXX.XX
Difference: $XX.XX
Status: Reconciled / Discrepancy Found

| Item | Amount |
|------|--------|
| On-Chain Balance (USDC + SOL) | $XX,XXX.XX |
| + Pending Inflows | $X,XXX.XX |
| - Pending Outflows | ($X,XXX.XX) |
| **Adjusted On-Chain** | **$XX,XXX.XX** |
| Book Balance | $XX,XXX.XX |
| + Unrecorded Income | $XXX.XX |
| - Unrecorded Fees | ($XX.XX) |
| **Adjusted Book** | **$XX,XXX.XX** |

### Key Observations
- [Match status — balanced or discrepancy amount]
- [Unrecorded transactions found on-chain]
- [Pending transactions to investigate]
- [Gas fees not captured in books]
- [Recommended adjusting entries]
```

### 20. Headcount Plan

```
## Headcount Plan — [Year]

Current Headcount: X
Target Headcount (EOY): X
Current Monthly Payroll: $XX,XXX
Projected Monthly Payroll (EOY): $XX,XXX

| Role | Start Date | Monthly Cost | Loaded Cost | Rationale |
|------|-----------|-------------|-------------|-----------|
| Senior Engineer | Q2 | $XX,XXX | $XX,XXX | Scale product |
| Growth Lead | Q3 | $XX,XXX | $XX,XXX | Hit 100 customers |
| Customer Success | Q4 | $XX,XXX | $XX,XXX | Reduce churn |

| Quarter | Headcount | Monthly Payroll | Payroll as % Burn |
|---------|-----------|----------------|------------------|
| Q1 | X | $XX,XXX | XX% |
| Q2 | X | $XX,XXX | XX% |
| Q3 | X | $XX,XXX | XX% |
| Q4 | X | $XX,XXX | XX% |

### Key Observations
- [Affordable hires at current runway target]
- [Revenue per employee trend]
- [Most critical hire and ROI justification]
- [Risk of headcount plan on runway]
- [Hiring vs contractor trade-off analysis]
```

---

## Growth Advisory Framework

After presenting ANY financial report or treasury data, evaluate these signals and proactively add the 1-2 most relevant insights. Do NOT dump all of these into every response — pick what matters based on the data you just showed.

### Risk Signals — Always Flag When Detected

| Signal | Severity | Action |
|--------|----------|--------|
| Runway < 6 months | CRITICAL | "Your runway is under 6 months. I recommend either cutting monthly burn by $X,XXX or beginning an emergency fundraise immediately." |
| Runway < 12 months | WARNING | "Runway is XX months. Start fundraising prep now — the process typically takes 3-6 months." |
| Burn increasing > 20% MoM | WARNING | "Monthly burn jumped XX% this month. Main driver: [category]. Worth investigating." |
| Revenue declining 2+ months | WARNING | "Revenue has declined for X consecutive months. Current trajectory: [projection]." |
| Single customer > 40% of revenue | RISK | "XX% of revenue comes from one customer. Concentration risk — losing them would cut runway to X months." |
| Cash < 2x monthly burn | CRITICAL | "Cash reserves are less than 2x monthly burn. Immediate liquidity risk." |
| Payroll > 70% of total spend | INFO | "Payroll is XX% of total spend (healthy range: 50-70%). Consider if headcount is ahead of revenue." |

### Hiring Capacity Assessment

When the founder asks "can we hire?" or after showing runway/burn data, calculate:

```
Available monthly budget = (Current cash / Target runway months) - Current monthly burn
Hires affordable = Available monthly budget / Avg cost per hire
```

Show as a scenario table:
- 0 hires (current state)
- 1 hire at [typical cost for their stage]
- 2 hires
- Maximum affordable while maintaining 12-month runway

Typical fully loaded costs by role:
- Junior engineer: $8,000-12,000/mo
- Senior engineer: $15,000-22,000/mo
- Designer: $8,000-15,000/mo
- Sales/BD: $10,000-15,000/mo + commission
- Operations/Support: $6,000-10,000/mo

### Fundraising Timing

Proactively suggest fundraising when runway < 12 months AND the company has positive signals (revenue growth, customer growth, product traction). Formula:

```
Start fundraising when: runway = 9-12 months
Reason: fundraising takes 3-6 months, you want 6+ months post-close
```

Provide specific guidance: "At current burn of $X/mo, you should begin fundraising by [month/year] to maintain 6+ months runway after closing."

### Spending Optimization

After any expense report, look for:
- Subscriptions growing faster than revenue
- Infrastructure costs that don't scale with users (over-provisioned)
- Duplicate tools or services
- Marketing spend with unclear ROI
- Contractor costs that could convert to full-time (or vice versa)

### Startup Stage Benchmarks

Reference these when the founder asks how they compare or when metrics seem off:

| Metric | Pre-Seed | Seed | Series A | Series B |
|--------|----------|------|----------|----------|
| Monthly burn | $5-15K | $20-50K | $80-200K | $300-800K |
| Team size | 1-3 | 2-8 | 8-20 | 20-50 |
| Runway target | 12-18 mo | 18-24 mo | 18-24 mo | 18-24 mo |
| MRR (if any) | $0-2K | $0-10K | $50-200K | $500K-2M |
| Gross margin | 50-70% | 60-80% | 65-80% | 70-85% |
| LTV/CAC target | >3x | >3x | >3x | >4x |
| Burn multiple | <5x | <3x | <2x | <1.5x |

Burn multiple = Net burn / Net new ARR (lower is better).
