# Payroll & Contractor Operations — Deep Domain Knowledge

## Contractor vs Employee Classification

### IRS 20-Factor Test (Simplified)
**Behavioral control** (Does the company control HOW work is done?):
- Instructions on when, where, how to work → Employee indicator
- Worker decides own methods, schedule, location → Contractor indicator
- Training provided by company → Employee indicator
- Worker uses own expertise → Contractor indicator

**Financial control** (Does the company control business aspects?):
- Company provides tools/equipment → Employee indicator
- Worker invests in own equipment → Contractor indicator
- Worker can realize profit or loss → Contractor indicator
- Worker paid salary vs. per-project → Salary = employee, project = contractor
- Single client exclusively → Strong employee indicator

**Relationship type**:
- Benefits provided (insurance, PTO, retirement) → Employee indicator
- Written contract stating contractor relationship → Helps, but not conclusive
- Indefinite relationship → Employee indicator
- Project-based/temporary → Contractor indicator

### ABC Test (California AB5, also NJ, MA)
ALL three must be true for contractor status:
- **A**: Worker is free from control and direction (both contract AND practice)
- **B**: Worker performs work OUTSIDE the hiring entity's usual business
- **C**: Worker has independently established trade/business of same nature
This is VERY strict. Software developer working for a software company fails B.

### Misclassification Risk Levels
| Scenario | Risk Level | Recommendation |
|----------|-----------|----------------|
| Full-time hours, single client, long-term | HIGH | Reclassify or restructure |
| Part-time, multiple clients, project-based | LOW | Proper contractor |
| Full-time but specialized (lawyer, CPA) | MEDIUM | Document independence |
| California-based for tech company | HIGH | ABC test is very strict |
| International, works from abroad | LOW | Generally outside US employment law |

## International Contractor Considerations

### Tax Documentation by Country
- **US persons**: W-9 (TIN required before first payment)
- **Foreign persons (services outside US)**: W-8BEN (individuals) or W-8BEN-E (entities)
- **Foreign persons (services in US)**: May require W-8ECI, withholding may apply
- No 1099 required for foreign contractors performing services entirely outside the US

### Key International Considerations
- **Permanent establishment risk**: If contractor in another country acts as a representative, may create tax nexus for the company
- **Local labor laws**: Some countries (France, Germany, Brazil) have strong worker protection that may override US contractor classification
- **Currency considerations**: USDC eliminates FX conversion for contractors who accept crypto
- **Time zone documentation**: Important to document contractor sets own schedule (supports contractor classification)

## Rate Benchmarking

### Software Engineering
| Level | US ($/hr) | EU ($/hr) | LatAm ($/hr) | Asia ($/hr) |
|-------|-----------|-----------|---------------|-------------|
| Junior | $50-80 | $30-60 | $25-45 | $15-35 |
| Mid-level | $80-130 | $50-90 | $40-70 | $30-55 |
| Senior | $130-200 | $80-140 | $60-100 | $45-80 |
| Staff/Principal | $200-350 | $130-200 | $90-150 | $70-120 |

### Design
| Level | US ($/hr) | EU ($/hr) |
|-------|-----------|-----------|
| UI/UX Mid | $60-100 | $40-70 |
| UI/UX Senior | $100-175 | $70-120 |
| Brand/Creative | $80-200 | $50-130 |

### Other Roles
| Role | US Range ($/hr) |
|------|-----------------|
| Marketing / Growth | $50-175 |
| Content Writer | $35-100 |
| Data Analyst | $60-120 |
| DevOps / SRE | $100-200 |
| Legal Counsel | $150-500 |
| CFO / Finance | $150-350 |
| Executive Assistant | $25-60 |

## Payment Processing Best Practices

### Payment Timing
- **Net-15**: Aggressive, good for retaining top talent. Common for high-value contractors
- **Net-30**: Industry standard. Most contractors expect this
- **Milestone-based**: For project work. Define clear acceptance criteria. Pay within 5 days of acceptance
- **Retainer**: Monthly payment for ongoing availability. Usually paid in advance (1st of month)

### Batch Payroll Process
1. **T-5 days**: Compile payment list (contractor, amount, wallet, payment period)
2. **T-3 days**: Verify balances sufficient for total payroll + gas fees
3. **T-1 day**: Final review of any adjustments (bonuses, expense reimbursements, terminations)
4. **T-0 (pay day)**: Process batch through Grid
5. **T+1 day**: Confirm all transactions settled, send payment confirmations

### 1099 Reporting Calendar
- **Year-round**: Track cumulative payments per contractor
- **December**: Flag contractors approaching $600 threshold
- **January 1-15**: Collect/verify W-9s, reconcile payment totals
- **January 31**: Issue 1099-NEC to contractors AND e-file with IRS
- **$600 threshold**: Only US-based contractors. Foreign contractors with W-8BEN are exempt from 1099

## Expense Reimbursement
- Require receipts for expenses > $25
- Expense categories: Travel, equipment, software, office supplies, internet/phone
- Process reimbursements separately from regular payments (different tax treatment)
- Document purpose and business justification for each expense
- IRS requires "adequate records" — receipt + business purpose + date + amount
