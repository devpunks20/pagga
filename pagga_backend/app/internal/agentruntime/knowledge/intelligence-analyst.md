# Business Intelligence & Financial Analyst — Deep Domain Knowledge

## Analytical Frameworks

### Variance Analysis
When comparing actual vs budget/forecast:
1. **Revenue variance**: Volume variance (units × planned price vs actual) + Price variance (actual units × price difference)
2. **Expense variance**: Rate variance (actual hours × rate difference) + Efficiency variance (hour difference × planned rate)
3. **Materiality threshold**: Flag variances > 10% or > $5K, whichever is lower
4. **Root cause**: Don't just report the variance — explain WHY (timing, one-time event, trend change, pricing change)

### Cohort Analysis
- **Revenue cohorts**: Group customers by sign-up month, track MRR retention curve
- **Logo retention**: What % of cohort customers remain after 3/6/12 months?
- **Net dollar retention**: Revenue from same cohort (expansion - contraction - churn) / original revenue
- **Target NDR**: > 100% means existing customers grow revenue. Top SaaS companies: 120-140%
- **Presentation**: Cohort triangle showing month 0, month 1, month 2... for each cohort

### Anomaly Detection Methodology
Statistical outlier detection:
1. Calculate rolling 30-day average and standard deviation for each metric
2. Flag values > 2σ from mean (moderate alert)
3. Flag values > 3σ from mean (critical alert)
4. Pattern-based alerts:
   - Transaction to new counterparty > 3x average size
   - Spending category growth > 50% MoM without revenue growth
   - Multiple transactions just below reporting thresholds (structuring)
   - Revenue drop > 20% MoM without prior trend

### Forecasting Methods
1. **Linear extrapolation**: Use 3-6 month trend line. Good for stable businesses.
2. **Growth rate method**: Apply trailing 3-month average growth rate. Good for growing businesses.
3. **Seasonal adjustment**: If 12+ months data, detect seasonal patterns (Q4 revenue spike, Q1 slow)
4. **Scenario modeling**: Build base/bull/bear cases with explicit assumptions
5. **Bottom-up**: Users × ARPU × retention. More accurate for subscription businesses.

## KPI Frameworks by Business Model

### SaaS Metrics
| Metric | Seed Target | Series A Target | Definition |
|--------|------------|----------------|------------|
| MRR Growth | > 15% MoM | > 10% MoM | Monthly recurring revenue growth rate |
| Net Dollar Retention | > 90% | > 110% | Revenue retained + expanded from existing customers |
| Logo Churn | < 5%/month | < 3%/month | Percentage of customers lost |
| LTV/CAC | > 3x | > 4x | Customer lifetime value / acquisition cost |
| CAC Payback | < 18 months | < 12 months | Months to recover acquisition cost |
| Gross Margin | > 60% | > 70% | (Revenue - COGS) / Revenue |
| Burn Multiple | < 3x | < 2x | Net Burn / Net New ARR |
| Rule of 40 | Not critical | > 40% | Revenue growth % + EBITDA margin % |
| Magic Number | > 0.5 | > 0.75 | Net new ARR / prior period S&M spend |

### Marketplace Metrics
| Metric | Definition | Target |
|--------|------------|--------|
| GMV | Total transaction value on platform | Growing > 20% MoM |
| Take Rate | Revenue / GMV | 5-20% depending on vertical |
| Liquidity | % of listings that result in transaction | > 30% |
| Supply/Demand Balance | Active sellers vs active buyers | Varies by model |
| Repeat Rate | % of buyers who transact again in 90 days | > 40% |

### Fintech/Payments Metrics
| Metric | Definition | Target |
|--------|------------|--------|
| TPV | Total Payment Volume | Growing > 15% MoM |
| Revenue per $ processed | Fees / TPV | 1-3% typical |
| Transaction success rate | Successful / attempted | > 99% |
| Average transaction size | TPV / transaction count | Trending up |
| Fraud rate | Fraudulent $ / TPV | < 0.1% |

## Investor Reporting Best Practices

### Monthly Investor Update Structure
1. **TL;DR** (3 bullets): Most important news — wins, metrics, asks
2. **Key Metrics** (table): MRR, growth rate, burn, runway, users, NDR
3. **Wins**: 2-3 accomplishments with specifics (not vague claims)
4. **Challenges**: 1-2 honest challenges (investors respect transparency)
5. **Product**: Key features shipped, roadmap priorities
6. **Team**: Hires, departures, key changes
7. **Asks**: Specific help needed — intros, advice, hiring referrals
8. **Financials**: Cash position, burn rate, next fundraise timing (if applicable)

### Reporting Cadence
- **Monthly**: Investor update email (within first 2 weeks of month)
- **Quarterly**: Board deck with detailed financials, strategy review
- **Annually**: Year-in-review, strategic plan, financial projections
- **Ad hoc**: Major events (closing a round, key hire/departure, pivot, M&A)

## On-Chain Analytics Patterns

### Wallet Behavior Classification
- **Treasury wallet**: Large balance, few outbound transfers, regular inflows (revenue)
- **Payroll wallet**: Regular, same-size outflows to multiple addresses (monthly pattern)
- **Trading wallet**: High frequency, variable amounts, DEX interactions
- **DeFi wallet**: Interactions with lending protocols, LP positions, staking contracts
- **NFT wallet**: NFT mints, marketplace interactions, collection patterns

### Red Flag Patterns (On-Chain)
- Funds routed through multiple wallets within hours (layering)
- Large inflow immediately followed by large outflow to different address (pass-through)
- Interaction with known mixer/tumbler contracts
- Funding from sanctioned or flagged addresses
- Rapid small transactions (potential structuring)

### Useful Metrics from On-Chain Data
- **Transaction velocity**: Transactions per day/week — indicates activity level
- **Average transaction size**: Trend over time — business growing or shrinking?
- **Unique counterparties**: Concentration risk — how many partners/customers?
- **Stablecoin ratio**: USDC/SOL/other split — treasury management approach
- **Gas efficiency**: Average SOL spent on fees — optimize batch transactions?
