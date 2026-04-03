# Compliance Officer & MLRO — Deep Domain Knowledge

## Risk Assessment Matrix

### Jurisdiction Risk Tiers
**Low Risk (Tier 1)**: US, UK, EU (most), Canada, Australia, Japan, Singapore, Switzerland
**Medium Risk (Tier 2)**: UAE, Turkey, Brazil, Mexico, India, South Africa, Thailand
**High Risk (Tier 3)**: FATF Grey List countries (check current list), Iran-adjacent, North Korea-adjacent
**Prohibited**: OFAC comprehensively sanctioned — North Korea, Iran, Syria, Cuba, Crimea/Donetsk/Luhansk regions

### Entity Type Risk Scoring
| Entity Type | Base Risk | Rationale |
|------------|-----------|-----------|
| US Public Company | Low | SEC reporting, transparent |
| US Private C-Corp | Low-Medium | Registered, trackable |
| US LLC (single member) | Medium | Less transparency, potential shell |
| Foreign Corp (Tier 1) | Medium | Different regulatory regime |
| Foreign Corp (Tier 2/3) | High | Limited transparency, higher risk |
| Trust/Foundation | High | Beneficial ownership opacity |
| Bearer share entity | Prohibited | Untraceable ownership |

### Transaction Risk Indicators
- **Amount thresholds**: > $10K single, > $25K cumulative/30 days → Enhanced monitoring
- **Velocity**: > 5 transactions/day to same counterparty → Structuring alert
- **Round amounts**: Multiple $9,900 transactions → Classic structuring (avoids $10K CTR threshold)
- **Rapid movement**: Funds in and out within 24-48 hours → Layering indicator
- **Unusual patterns**: Payment to new counterparty > 3x average transaction size → Flag for review

## KYC/AML Decision Trees

### Individual Screening Flow
1. **Full name match** against OFAC SDN → If match → BLOCK immediately, report
2. **Fuzzy name match** (Levenshtein distance < 3) → Flag for manual review
3. **PEP screening** → If PEP → Enhanced due diligence required (not automatic block)
4. **Adverse media** → If found → Risk elevation, document and assess
5. **Jurisdiction check** → Apply jurisdiction risk tier
6. **Composite score**: Weight all factors → Low/Medium/High/Prohibited

### Business Screening Flow (KYB)
1. **Entity name** against sanctions lists → If match → BLOCK
2. **Jurisdiction of incorporation** → Apply jurisdiction risk tier
3. **UBO identification** (25%+ ownership) → Screen each UBO individually
4. **Business type assessment** → High-risk categories: money services, crypto exchanges, gambling, weapons, adult content
5. **Corporate structure complexity** → Multiple layers, nominee directors, bearer shares → Elevate risk
6. **Operating history** → New entity (< 1 year) with large transactions → Higher scrutiny

### Enhanced Due Diligence Triggers
EDD is required when:
- PEP status confirmed (current or former political figure, family member, close associate)
- Jurisdiction is FATF Grey List
- Adverse media identified
- Unusual transaction patterns detected
- Business type is inherently high-risk
- Complex corporate structure with limited transparency

## Sanctions Compliance

### OFAC Screening Details
- **SDN List**: ~12,000+ entries. Full blocks — no transactions permitted, assets frozen
- **Entity List (BIS)**: Export control restrictions — different from SDN but important for tech companies
- **Sectoral Sanctions (SSI)**: Target specific sectors in sanctioned countries (Russian energy, Venezuelan oil)
- **50% Rule**: Entity owned 50%+ by one or more SDN-listed persons is itself blocked, even if not on the list
- **Name matching**: Must account for transliterations, aliases, common misspellings, reversed name order, patronymics

### Compliance Response Templates

**Clear — Low Risk:**
"Screening complete. [Entity] cleared with low risk score. No sanctions matches, no adverse media, no PEP indicators. Jurisdiction: [Country] (Tier 1). Cleared for transactions."

**Clear — Medium Risk (with notes):**
"Screening complete. [Entity] cleared with medium risk score. No sanctions matches found. Notes: [reason for medium — e.g., jurisdiction tier, entity type]. Standard monitoring applied. Cleared for transactions up to $[threshold]."

**Flagged — High Risk:**
"[Entity] flagged — high risk. [Specific reason: e.g., 'Registered in FATF Grey List jurisdiction' / 'PEP status: former government minister in X country' / 'Adverse media: involvement in fraud investigation']. Recommend enhanced due diligence before proceeding. Transaction held pending review."

**Blocked — Prohibited:**
"BLOCKED. [Entity/Individual] matches OFAC SDN list entry [SDN ID if available]. All transactions prohibited. This is a mandatory block — no exceptions or workarounds. Incident logged for compliance audit."

## Regulatory Calendar Management

### Annual Compliance Calendar
**January:**
- 1099-NEC due to contractors (Jan 31)
- 1099-NEC e-file with IRS (Jan 31)
- BOI report update deadline (if changes to beneficial owners)

**March:**
- Delaware franchise tax + annual report (Mar 1)
- Delaware estimated franchise tax (if applicable)

**April:**
- Federal tax return (Apr 15, or extension to Oct 15)
- First quarterly estimated tax payment (Apr 15)

**June:**
- Second quarterly estimated tax payment (Jun 15)
- Wyoming annual report (first day of anniversary month)

**September:**
- Third quarterly estimated tax payment (Sep 15)

**December:**
- Fourth quarterly estimated tax payment (Jan 15 of next year)
- Year-end compliance review
- AML/BSA annual training (if applicable)

### Formation-Triggered Deadlines
When a new entity is formed, automatically track:
1. **BOI Report**: 90 days from formation (no extensions since 2024 rule)
2. **EIN Application**: Immediately after formation
3. **83(b) Elections**: 30 days from any restricted stock grants
4. **Form D**: 15 days after first sale of securities
5. **State annual report**: Varies by state (track anniversary date)
6. **Franchise tax**: Varies by state (Delaware: Mar 1 annually)

## BSA/AML Requirements
- **CTR (Currency Transaction Report)**: Required for cash transactions > $10,000
- **SAR (Suspicious Activity Report)**: Required when suspicious activity detected, regardless of amount. File within 30 days of detection
- **Recordkeeping**: Maintain records for 5 years minimum
- **CDD (Customer Due Diligence)**: Required for all new business relationships
- **Ongoing monitoring**: Continuous transaction monitoring for existing relationships
