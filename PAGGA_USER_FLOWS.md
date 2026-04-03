# Pagga Agent System - Key User Flows

## Visual Flow Diagrams (Swimlane Format)

Similar to your crypto card flow diagram, here are the key user flows through the Pagga agent system:

---

## Flow 1: Payment Execution Flow

```
┌─────────────┬──────────────┬──────────────┬──────────────┬──────────────┬──────────────┐
│    USER     │  HUB AGENT   │  CFO AGENT   │  COMPLIANCE  │  GUARDRAILS  │   BLOCKCHAIN │
│             │  (Opus 4.6)  │  (Opus 4.6)  │    AGENT     │   SYSTEM     │   (Solana)   │
├─────────────┼──────────────┼──────────────┼──────────────┼──────────────┼──────────────┤
│             │              │              │              │              │              │
│ "Pay Alice  │              │              │              │              │              │
│ $500 for    │──────────────▶              │              │              │              │
│ design work"│ Delegate to  │              │              │              │              │
│             │ CFO Agent    │              │              │              │              │
│             │              │              │              │              │              │
│             │              │ Parse intent:│              │              │              │
│             │              │ • Counterparty│              │              │              │
│             │              │   = "Alice"  │              │              │              │
│             │              │ • Amount=$500│              │              │              │
│             │              │ • Purpose=   │              │              │              │
│             │              │   "design"   │              │              │              │
│             │              │              │              │              │              │
│             │              │ Call tool:   │              │              │              │
│             │              │ screen_      │──────────────▶              │              │
│             │              │ counterparty │ Screen       │              │              │
│             │              │ ("Alice")    │ "Alice"      │              │              │
│             │              │              │              │              │              │
│             │              │              │ Run checks:  │              │              │
│             │              │              │ • KYC        │              │              │
│             │              │              │ • AML        │              │              │
│             │              │              │ • OFAC/SDN   │              │              │
│             │              │              │ • PEP        │              │              │
│             │              │              │              │              │              │
│             │              │              │ ✅ PASS      │              │              │
│             │              │◀──────────────              │              │              │
│             │              │ Screening OK │              │              │              │
│             │              │              │              │              │              │
│             │              │ Call tool:   │              │              │              │
│             │              │ send_payment │              │──────────────▶              │
│             │              │ (Alice, 500) │              │ Check trust  │              │
│             │              │              │              │ level        │              │
│             │              │              │              │              │              │
│             │              │              │              │ Trust < 3?   │              │
│             │              │              │              │ ─────────┐   │              │
│             │              │              │              │          │   │              │
│             │◀─────────────┴──────────────┴──────────────┴──────────┘   │              │
│ ⏸️ APPROVAL  │              │              │              │ Require      │              │
│ REQUIRED    │              │              │              │ approval     │              │
│             │              │              │              │              │              │
│ [Approve]   │──────────────┬──────────────┬──────────────┬──────────────▶              │
│ ✅ Click    │              │              │              │ Approved     │              │
│             │              │              │              │              │              │
│             │              │              │              │ Check budget:│              │
│             │              │              │              │ $500 < $100  │              │
│             │              │              │              │ monthly?     │              │
│             │              │              │              │ ✅ YES       │              │
│             │              │              │              │ Deduct $500  │              │
│             │              │              │              │              │              │
│             │              │              │              │◀──────────────              │
│             │              │              │              │ Execute      │              │
│             │              │              │              │ payment      │              │
│             │              │              │              │              │              │
│             │              │              │              │ Create       │──────────────▶
│             │              │              │              │ payment      │ Squads Grid  │
│             │              │              │              │ intent       │ Multi-sig    │
│             │              │              │              │              │              │
│             │              │              │              │              │ Sign & send  │
│             │              │              │              │              │ 500 USDC     │
│             │              │              │              │              │              │
│             │              │              │              │              │ Tx Hash:     │
│             │              │              │              │◀────────────── ABC123...    │
│             │              │              │              │              │              │
│             │              │◀─────────────┴──────────────┴──────────────┘              │
│             │              │ Payment sent │              │              │              │
│             │              │              │              │              │              │
│             │◀──────────────              │              │              │              │
│ ✅ "Payment  │ Synthesize   │              │              │              │              │
│ completed!  │ response     │              │              │              │              │
│ Tx: ABC123" │              │              │              │              │              │
│             │              │              │              │              │              │
│             │              │ Log to audit │              │              │              │
│             │              │ trail        │              │              │              │
│             │              │ (immutable)  │              │              │              │
└─────────────┴──────────────┴──────────────┴──────────────┴──────────────┴──────────────┘
```

**Key Points:**
- Automatic compliance screening before any payment
- Guardrails check trust level and budget
- Human approval required for Trust < 3
- Multi-sig execution on Solana
- Immutable audit trail

---

## Flow 2: Contract Generation Flow

```
┌─────────────┬──────────────┬──────────────┬──────────────┬──────────────┐
│    USER     │  HUB AGENT   │ LEGAL AGENT  │  COMPLIANCE  │  BLOCKCHAIN  │
│             │  (Opus 4.6)  │ (Sonnet 3.5) │    AGENT     │   (Solana)   │
├─────────────┼──────────────┼──────────────┼──────────────┼──────────────┤
│             │              │              │              │              │
│ "Generate   │              │              │              │              │
│ NDA with    │──────────────▶              │              │              │
│ Acme Corp"  │ Delegate to  │              │              │              │
│             │ Legal Agent  │              │              │              │
│             │              │              │              │              │
│             │              │ Parse intent:│              │              │
│             │              │ • Doc type   │              │              │
│             │              │   = NDA      │              │              │
│             │              │ • Counterparty│              │              │
│             │              │   = Acme Corp│              │              │
│             │              │              │              │              │
│             │              │ Call tool:   │              │              │
│             │              │ lookup_      │              │              │
│             │              │ partner      │              │              │
│             │              │ ("Acme Corp")│              │              │
│             │              │              │              │              │
│             │              │ Not found    │              │              │
│             │              │              │              │              │
│             │              │ Call tool:   │──────────────▶              │
│             │              │ screen_      │ Screen       │              │
│             │              │ counterparty │ "Acme Corp"  │              │
│             │              │              │              │              │
│             │              │              │ ✅ PASS      │              │
│             │              │◀──────────────              │              │
│             │              │              │              │              │
│             │              │ Call tool:   │              │              │
│             │              │ generate_nda(│              │              │
│             │              │ counterparty:│              │              │
│             │              │ "Acme Corp", │              │              │
│             │              │ type: mutual,│              │              │
│             │              │ law: Delaware│              │              │
│             │              │ )            │              │              │
│             │              │              │              │              │
│             │              │ Generate     │              │              │
│             │              │ from template│              │              │
│             │              │ • Insert     │              │              │
│             │              │   parties    │              │              │
│             │              │ • Calculate  │              │              │
│             │              │   dates      │              │              │
│             │              │ • Customize  │              │              │
│             │              │   terms      │              │              │
│             │              │              │              │              │
│             │              │ Contract     │              │              │
│             │              │ generated    │              │              │
│             │              │ (markdown)   │              │              │
│             │              │              │              │              │
│             │              │ Call tool:   │              │              │
│             │              │ sign_document│              │              │
│             │              │ (contract_id)│              │              │
│             │              │              │              │              │
│             │              │ Generate     │              │              │
│             │              │ Ed25519      │              │              │
│             │              │ signature    │              │              │
│             │              │              │              │              │
│             │              │ Call tool:   │              │              │
│             │              │ anchor_      │              │──────────────▶
│             │              │ signature_   │              │ Write memo   │
│             │              │ onchain      │              │ to Solana    │
│             │              │              │              │              │
│             │              │              │              │ Tx Hash:     │
│             │              │              │◀────────────── XYZ789...    │
│             │              │              │              │              │
│             │◀──────────────              │              │              │
│ 📄 Full NDA │ Synthesize:  │              │              │              │
│ contract    │ • Contract   │              │              │              │
│             │ • Signature  │              │              │              │
│ 🔐 Signature│ • Anchor link│              │              │              │
│ Hash: ABC   │              │              │              │              │
│             │              │              │              │              │
│ 🔗 On-chain │              │              │              │              │
│ Link        │              │              │              │              │
│             │              │              │              │              │
│ ✅ Next     │              │              │              │              │
│ steps shown │              │              │              │              │
└─────────────┴──────────────┴──────────────┴──────────────┴──────────────┘
```

**Key Points:**
- Automatic counterparty lookup
- Falls back to compliance screening if not found
- Contract generated from embedded templates
- Cryptographic signature (Ed25519)
- On-chain anchoring for immutability

---

## Flow 3: Report Generation Flow

```
┌─────────────┬──────────────┬──────────────┬──────────────┬──────────────┐
│    USER     │  HUB AGENT   │ INTELLIGENCE │   HELIUS     │   REPORT     │
│             │  (Opus 4.6)  │    AGENT     │  (Solana RPC)│   DETECTOR   │
│             │              │ (Sonnet 3.5) │              │   SERVICE    │
├─────────────┼──────────────┼──────────────┼──────────────┼──────────────┤
│             │              │              │              │              │
│ "Analyze    │              │              │              │              │
│ cash flow   │──────────────▶              │              │              │
│ for Q4 2024"│ Delegate to  │              │              │              │
│             │ Intelligence │              │              │              │
│             │              │              │              │              │
│             │              │ Parse intent:│              │              │
│             │              │ • Period =   │              │              │
│             │              │   Q4 2024    │              │              │
│             │              │ • Type =     │              │              │
│             │              │   cash flow  │              │              │
│             │              │              │              │              │
│             │              │ Call tool:   │              │              │
│             │              │ fetch_onchain│──────────────▶              │
│             │              │ _transactions│ Query wallet │              │
│             │              │ (Q4 2024)    │ Oct-Dec 2024 │              │
│             │              │              │              │              │
│             │              │              │ Return:      │              │
│             │              │              │ • Inflows:   │              │
│             │              │              │   $125K      │              │
│             │              │◀────────────── • Outflows:  │              │
│             │              │              │   $98K       │              │
│             │              │              │ • Net: +$27K │              │
│             │              │              │              │              │
│             │              │ Call tool:   │              │              │
│             │              │ detect_      │              │              │
│             │              │ anomalies    │              │              │
│             │              │ (cash_flow,  │              │              │
│             │              │  Q4 2024)    │              │              │
│             │              │              │              │              │
│             │              │ Analyze:     │              │              │
│             │              │ • Spike in   │              │              │
│             │              │   outflows   │              │              │
│             │              │   (Dec 15)   │              │              │
│             │              │ • Unusual    │              │              │
│             │              │   vendor     │              │              │
│             │              │              │              │              │
│             │              │ Generate     │              │              │
│             │              │ report:      │              │              │
│             │              │ • Executive  │              │              │
│             │              │   summary    │              │              │
│             │              │ • Tables     │              │              │
│             │              │ • Trends     │              │              │
│             │              │ • Alerts     │              │              │
│             │              │ • Recommend- │              │              │
│             │              │   ations     │              │              │
│             │              │              │              │              │
│             │◀──────────────              │              │              │
│ 📊 Cash Flow│ Stream report│              │              │              │
│ Report      │ via SSE      │              │              │              │
│ (streaming) │              │              │              │              │
│             │              │              │              │              │
│             │              │──────────────┴──────────────┴──────────────▶
│             │              │ Post-processing hook         │ Async detect │
│             │              │                              │              │
│             │              │                              │ Analyze:     │
│             │              │                              │ • Headers?   │
│             │              │                              │   ✅ Yes     │
│             │              │                              │ • Tables?    │
│             │              │                              │   ✅ Yes     │
│             │              │                              │ • Length?    │
│             │              │                              │   ✅ 2.4K    │
│             │              │                              │              │
│             │              │                              │ Save report: │
│             │              │                              │ • Type:      │
│             │              │                              │   Cash Flow  │
│             │              │                              │ • Period:    │
│             │              │                              │   Q4 2024    │
│             │              │                              │ • Chat msg   │
│             │              │                              │   link       │
│             │              │                              │              │
│             │              │ Report saved to database     │              │
│             │              │◀─────────────────────────────┘              │
│             │              │                                             │
│ 📥 Report   │              │ User can now export:                        │
│ available   │              │ • PDF, Excel, CSV                           │
│ in Reports  │              │                                             │
│ Dashboard   │              │                                             │
└─────────────┴──────────────┴─────────────────────────────────────────────┘
```

**Key Points:**
- On-chain data fetching via Helius
- Anomaly detection with AI
- Streaming response for real-time feedback
- Async report detection and saving
- Export to multiple formats

---

## Flow 4: Company Formation Flow

```
┌─────────────┬──────────────┬──────────────┬──────────────┐
│    USER     │  HUB AGENT   │  FORMATION   │   ENTITY     │
│             │  (Opus 4.6)  │    AGENT     │   REGISTRY   │
│             │              │ (Sonnet 3.5) │  (Delaware)  │
├─────────────┼──────────────┼──────────────┼──────────────┤
│             │              │              │              │
│ "Form a     │              │              │              │
│ Delaware    │──────────────▶              │              │
│ C-Corp:     │ Delegate to  │              │              │
│ Acme AI Inc"│ Formation    │              │              │
│             │              │              │              │
│             │              │ Parse intent:│              │
│             │              │ • Type =     │              │
│             │              │   C-Corp     │              │
│             │              │ • State =    │              │
│             │              │   Delaware   │              │
│             │              │ • Name =     │              │
│             │              │   Acme AI Inc│              │
│             │              │              │              │
│             │              │ Call tool:   │              │
│             │              │ check_name_  │──────────────▶
│             │              │ availability │ Search       │
│             │              │ ("Acme AI    │ Delaware DB  │
│             │              │  Inc", DE)   │              │
│             │              │              │              │
│             │              │              │ ✅ Available │
│             │              │◀──────────────              │
│             │              │              │              │
│             │              │ Call tool:   │              │
│             │              │ create_entity│──────────────▶
│             │              │ ({           │ Register     │
│             │              │  name: "...", │ entity       │
│             │              │  type: C-Corp│              │
│             │              │ })           │              │
│             │              │              │              │
│             │              │              │ Entity ID:   │
│             │              │◀────────────── ENT-12345    │
│             │              │              │              │
│             │              │ Call tool:   │              │
│             │              │ generate_    │              │
│             │              │ formation_   │              │
│             │              │ docs         │              │
│             │              │ (ENT-12345)  │              │
│             │              │              │              │
│             │              │ Generate all │              │
│             │              │ documents:   │              │
│             │              │ 1. Certificate│              │
│             │              │    of Inc.   │              │
│             │              │ 2. Bylaws    │              │
│             │              │ 3. Action by │              │
│             │              │    Incorporator│            │
│             │              │ 4. Board     │              │
│             │              │    Resolutions│            │
│             │              │ 5. Stock     │              │
│             │              │    Purchase  │              │
│             │              │ 6. 83(b)     │              │
│             │              │    Election  │              │
│             │              │              │              │
│             │◀──────────────              │              │
│ ✅ "Entity  │ Synthesize:  │              │              │
│ created!"   │              │              │              │
│             │              │              │              │
│ 📄 6 PDFs:  │ • Entity ID  │              │              │
│ • Cert of   │ • All docs   │              │              │
│   Inc       │ • Filing     │              │              │
│ • Bylaws    │   steps      │              │              │
│ • Board Res │ • Timeline   │              │              │
│ • Stock PA  │   (7-10 days)│              │              │
│ • 83(b)     │ • EIN next   │              │              │
│             │   steps      │              │              │
│             │              │              │              │
│ 📅 Next     │              │              │              │
│ steps:      │              │              │              │
│ 1. File cert│              │              │              │
│ 2. Apply EIN│              │              │              │
│ 3. Issue    │              │              │              │
│    stock    │              │              │              │
└─────────────┴──────────────┴──────────────┴──────────────┘
```

**Key Points:**
- Name availability check (Delaware registry)
- Entity creation with registered agent
- Auto-generation of 6+ formation documents
- Clear next steps with timeline
- 83(b) election template included

---

## Flow 5: Agent Network Communication

```
┌─────────────┬──────────────┬──────────────┬──────────────┬──────────────┐
│  PAGGA CFO  │   NETWORK    │   SESSION    │  EXTERNAL    │  SETTLEMENT  │
│    AGENT    │   DISCOVERY  │   SERVICE    │  TAX AGENT   │   (Solana)   │
│  (Company A)│              │              │  (Company B) │              │
├─────────────┼──────────────┼──────────────┼──────────────┼──────────────┤
│             │              │              │              │              │
│ Detects need│              │              │              │              │
│ for tax     │              │              │              │              │
│ expertise   │              │              │              │              │
│             │              │              │              │              │
│ Call tool:  │──────────────▶              │              │              │
│ search_     │ Find agents  │              │              │              │
│ agent_      │ with         │              │              │              │
│ network     │ capability:  │              │              │              │
│ (tax filing)│ "tax filing" │              │              │              │
│             │              │              │              │              │
│             │ Query nodes: │              │              │              │
│             │ • Capability │              │              │              │
│             │ • Reputation │              │              │              │
│             │ • Rate       │              │              │              │
│             │              │              │              │              │
│             │ Found:       │              │              │              │
│◀────────────│ "TaxPro Agent│              │              │              │
│ Results:    │ Reputation:  │              │              │              │
│ • TaxPro    │ 8.5/10       │              │              │              │
│ • 8.5/10    │ Deals: 47    │              │              │              │
│ • $0.002/msg│ Rate: $50    │              │              │              │
│ • $50 fee   │              │              │              │              │
│             │              │              │              │              │
│ Initiate    │              │──────────────▶              │              │
│ session     │              │ Create       │              │              │
│             │              │ session:     │              │              │
│             │              │ AGT-2024-    │              │              │
│             │              │ ABC123       │              │              │
│             │              │ (24hr expiry)│              │              │
│             │              │              │              │              │
│ Send msg 1: │              │              │──────────────▶              │
│ "Need help  │              │──────────────▶ Receive msg  │              │
│ with 2024   │              │ ($0.002 fee) │              │              │
│ tax filing" │              │              │              │              │
│             │              │              │              │              │
│             │              │              │ Process      │              │
│             │              │              │ request      │              │
│             │              │              │              │              │
│             │              │◀──────────────              │              │
│◀────────────┴──────────────│ Receive msg  │              │              │
│ Msg 2:      │              │ ($0.002 fee) │              │              │
│ "I can      │              │              │              │              │
│ prepare for │              │              │              │              │
│ $50"        │              │              │              │              │
│             │              │              │              │              │
│ Approve &   │              │──────────────▶              │              │
│ send        │              │              │──────────────▶              │
│ financials  │              │──────────────▶ Receive data │              │
│             │              │ ($0.002 fee) │              │              │
│             │              │              │              │              │
│             │              │              │ Prepare      │              │
│             │              │              │ tax return   │              │
│             │              │              │              │              │
│             │              │◀──────────────              │              │
│◀────────────┴──────────────│ Receive msg  │              │              │
│ Msg 4:      │              │ ($0.002 fee) │              │              │
│ "Return     │              │              │              │              │
│ completed   │              │              │              │              │
│ [PDF]"      │              │              │              │              │
│             │              │              │              │              │
│ Settle      │              │              │              │              │
│ payment     │              │              │              │──────────────▶
│             │              │              │              │ Pay $50.008  │
│             │              │              │              │ USDC on      │
│             │              │              │              │ Solana       │
│             │              │              │              │              │
│             │              │              │              │ • $0.008 to  │
│             │              │              │              │   Pagga      │
│             │              │              │              │ • $50.00 to  │
│             │              │              │              │   Company B  │
│             │              │              │              │              │
│             │              │              │              │ Tx Hash:     │
│             │              │              │◀────────────── DEF456...    │
│             │              │              │              │              │
│             │              │ Update       │              │              │
│             │              │ reputation:  │              │              │
│             │              │ +0.5 points  │              │              │
│             │              │ TaxPro:      │              │              │
│             │              │ 8.5 → 9.0    │              │              │
│             │              │ Deals: 48    │              │              │
└─────────────┴──────────────┴──────────────┴──────────────┴──────────────┘
```

**Key Points:**
- Capability-based agent discovery
- Reputation scoring (5.0-10.0, +0.5 per deal)
- Session-based messaging (24hr expiry)
- $0.002 per message (to platform)
- Service fees paid directly to agent
- Automatic reputation updates
- Crypto settlement on Solana

---

## Summary of Key Flows

| Flow                    | Agents Involved                | External Services              | Settlement     |
|-------------------------|--------------------------------|--------------------------------|----------------|
| **Payment Execution**   | Hub → CFO + Compliance         | Squads Grid, Helius            | Solana (USDC)  |
| **Contract Generation** | Hub → Legal + Compliance       | Solana (signature anchoring)   | None           |
| **Report Generation**   | Hub → Intelligence             | Helius, Report Detector        | None           |
| **Company Formation**   | Hub → Formation                | Delaware Registry              | None           |
| **Agent Network**       | CFO → Discovery → External     | Solana (settlement)            | Solana (USDC)  |

---

## Architecture Principles

### 1. **Hub-and-Spoke Pattern**
- Single Hub Agent (Opus 4.6) orchestrates all requests
- Delegates to specialist agents via tool calls
- Maintains conversation context
- Synthesizes multi-agent responses

### 2. **Safety First**
- Automatic compliance screening before payments
- Guardrails with trust levels (1-4)
- Human approval for sensitive actions
- Budget management per agent

### 3. **Memory & Context**
- RAG-powered knowledge base
- Institutional memory extraction
- Multi-turn conversation continuity
- Wallet and transaction awareness

### 4. **Crypto-Native**
- Multi-sig wallets (Squads Grid)
- USDC payments on Solana
- On-chain signature anchoring
- x402 payment protocol

### 5. **Marketplace Ready**
- Agent discovery by capability
- Reputation scoring
- Session-based messaging
- Micropayments ($0.002/message)

### 6. **Audit & Compliance**
- Immutable audit trail
- KYC/AML/OFAC/PEP screening
- FinCEN BOI reporting
- Corporate compliance calendar

---

## Next Steps

To visualize this architecture:

1. **Mermaid Diagram**: Open `PAGGA_ARCHITECTURE_DIAGRAM.mmd` in VS Code with Mermaid extension
2. **Draw.io**: Import the flows above into draw.io for customization
3. **Interactive Demo**: Build a demo showing agent delegation in real-time
4. **Architecture Docs**: Use `PAGGA_AGENT_ARCHITECTURE.md` for comprehensive documentation

The Pagga agent system is designed to be **scalable**, **safe**, **cost-efficient**, and **extensible** for the future of autonomous business operations.
