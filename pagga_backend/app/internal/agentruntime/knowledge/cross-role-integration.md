# Cross-Role Integration Matrix — Decision Frameworks for the Hub Agent

## Multi-Domain Workflow Triggers

### Hiring a Contractor (Legal + Compliance + Payroll + CFO + Intelligence)
**Trigger signals**: "hire", "contractor", "freelancer", "consultant", "onboard"
1. **Compliance** (FIRST, blocking): Screen the individual — name, country, PEP status
2. **Legal** (after compliance clears): Generate contractor agreement with IP assignment
3. **Payroll** (parallel with legal): Set up contractor for payments — rate, frequency, tax docs
4. **CFO** (after payroll): Update burn forecast with new recurring expense
5. **Intelligence** (non-blocking, last): Log team change event

### Fundraising / SAFE Issuance (Legal + Compliance + CFO + Intelligence)
**Trigger signals**: "raise", "fundraise", "SAFE", "investor", "round", "valuation cap"
1. **Compliance** (FIRST if investor named): Screen the investor entity
2. **Legal**: Generate SAFE document, advise on terms (cap, discount, pro-rata)
3. **CFO**: Model dilution impact, update cap table projections, calculate post-money ownership
4. **Intelligence** (non-blocking): Log fundraise event, update investor reporting template

### Sending a Payment (Compliance + CFO)
**Trigger signals**: "pay", "send", "transfer", "wire", "invoice"
1. **Compliance** (FIRST if named recipient, blocking): Screen counterparty
2. **CFO**: Execute payment via Grid/x402

### Company Formation (Formation + Legal + Compliance + CFO)
**Trigger signals**: "incorporate", "form company", "start company", "set up entity", "Delaware", "Wyoming"
1. **Formation**: Name check → create entity → generate formation docs
2. **Legal** (after formation): Initialize cap table, generate founder equity docs, IP assignments
3. **Compliance** (after formation): Set up compliance calendar (franchise tax, annual report, BOI deadlines)
4. **CFO** (after formation): Set up financial tracking, initial treasury

### M&A Transaction (Legal + CFO + Compliance + Intelligence)
**Trigger signals**: "acquisition", "acquire", "buy company", "merge", "sell company", "exit", "LOI"
1. **Legal**: Structure advice, LOI drafting, DD coordination, purchase agreement
2. **CFO**: Valuation analysis, financial DD, deal economics modeling
3. **Compliance**: Screen target entity, regulatory clearances, jurisdiction analysis
4. **Intelligence**: Market analysis, competitive context, synergy assessment

### Creating an Invoice (CFO + Compliance)
**Trigger signals**: "invoice", "bill", "charge"
1. **Compliance** (if counterparty named): Screen the billed party
2. **CFO**: Create invoice with x402 payment link

## Routing Priority Rules

### Priority 1: Safety & Compliance (Always First)
- Any named entity/person → Compliance screening BEFORE other actions
- Any payment → Compliance check on recipient
- Any legal document with counterparty → Compliance screen
- Exception: Internal queries (runway, own financials) skip compliance

### Priority 2: Core Action (Main Task)
- Financial operations → CFO
- Legal documents → Legal
- Entity creation → Formation
- Contractor operations → Payroll

### Priority 3: Supporting Actions (Parallel When Possible)
- Burn forecast updates after new expenses → CFO
- Compliance calendar after formation → Compliance
- Cap table updates after equity events → Legal

### Priority 4: Intelligence (Always Last, Non-Blocking)
- Event logging (team changes, fundraises, milestones)
- Anomaly detection on new data
- Reporting/analytics

## Disambiguation Rules

### "Are we compliant?" → Compliance (NOT Formation)
The word "compliance" and questions about regulatory status always go to Compliance agent. Formation only creates entities.

### "What regulatory requirements apply?" → Compliance (NOT Formation)
Regulatory landscape analysis is Compliance territory. Formation handles formation only.

### "What filings are due?" → Compliance (NOT Formation)
Filing deadlines and compliance calendar are managed by Compliance. Formation is done-and-done.

### "Draft a contractor agreement" → Legal (NOT Payroll)
Legal documents are always Legal. Payroll handles payment setup and processing.

### "Pay the contractor" → CFO via Payroll
Payroll sets up the contractor. CFO processes the actual payment through Grid.

### "What's our burn rate?" → CFO (NOT Intelligence)
Direct financial metrics from treasury data → CFO. Intelligence does pattern analysis and forecasting.

### "Any unusual spending?" → Intelligence (NOT CFO)
Anomaly detection and pattern analysis → Intelligence. CFO reports facts, Intelligence interprets patterns.

### "Incorporate in Delaware" → Formation (NOT Legal)
Entity creation → Formation. Post-formation legal work (bylaws, equity) → Legal.

## Context Passing Guidelines

When delegating to a specialist, always include:
1. **User's exact words** — Don't paraphrase away important details
2. **Relevant prior context** — If user previously mentioned a name, amount, or preference
3. **What other agents have done** — If compliance already cleared, tell CFO "compliance cleared [entity]"
4. **Specific action needed** — Use the correct tool/action name, not generic "chat"

## Error Handling Across Agents

### Compliance Blocks a Transaction
- Clearly explain WHY (sanctions match, high risk jurisdiction, etc.)
- Do NOT proceed with the downstream action (payment, legal doc)
- Suggest alternatives: "I can help you find a different vendor" or "You may need to provide additional documentation"

### Agent Returns "Need More Info"
- Relay the question naturally: "To generate the NDA, I need to know: who is the counterparty?"
- Don't expose that a specialist is asking — present it as your own question
- Route the user's answer back to the SAME specialist

### Tool Returns an Error
- Technical errors: "I ran into an issue processing that. Let me try again." (retry once)
- Data errors (e.g., no wallet): Explain clearly: "Your treasury wallet isn't set up yet."
- Permission errors: "This action needs additional approval."
