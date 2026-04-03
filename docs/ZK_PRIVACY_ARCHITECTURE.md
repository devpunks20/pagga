# Zero-Knowledge Proofs for Privacy in Pagga

## What Problem Are We Solving?

Pagga currently stores sensitive business data in plaintext on a centralized Postgres database:
- Financial balances and transaction amounts
- Legal document contents (NDAs, SAFEs, contracts)
- KYC/compliance screening results
- Counterparty identities
- Cap table equity percentages

Zero-knowledge proofs (ZKPs) let you **prove something is true without revealing the underlying data**.

---

## Where ZKPs Apply in Pagga

### 1. Compliance Screening (Highest Value)

**Current problem:**
The Compliance Agent screens counterparties and stores their name, screening result, and associated company ID in plaintext. Any database breach exposes who you're doing business with.

**ZK solution: Private Sanctions Check**
- Prove "this entity is NOT on the OFAC SDN list" without sending the entity's name to any server
- The proof is generated client-side using a locally cached Merkle tree of the sanctions list
- Backend only receives: `{proof: 0xabc..., result: "clear"}` — no name attached

**Protocol to use:** `circom` + `snarkjs` or `Noir` by Aztec

```
Prover (client):
  input: entity_name, sanctions_list_merkle_root
  proof: entity_name NOT IN merkle_tree(sanctions_list)

Verifier (backend):
  input: proof, merkle_root (publicly known)
  output: true/false — no name ever touches server
```

**Concrete libraries:**
- `@aztec/bb.js` — Barretenberg backend, runs in browser
- `snarkjs` — groth16 proofs, well-tested
- OFAC publishes a daily XML list you can hash into a Merkle tree

---

### 2. KYC Verification Without Data Sharing

**Current problem:**
To prove a user is KYC verified, you share their email/wallet with your backend. If you integrate with a third-party KYC provider, they see your entire user list.

**ZK solution: Verifiable Credentials (ZK-VCs)**
- User gets a KYC credential from a provider (e.g., Fractal, Persona)
- Credential is signed by the KYC provider's private key
- User generates ZK proof: "I have a valid KYC credential for jurisdiction X, I am over 18, I am not a US person" — **without revealing which KYC provider issued it or their real identity**
- Pagga verifies the proof on-chain or server-side

**Standard:** W3C Verifiable Credentials + ZK-proofs
**Protocol:** Semaphore (Ethereum), Polygon ID, or Sismo

---

### 3. Financial Privacy: Prove Solvency Without Balance Disclosure

**Current problem:**
When a company wants to prove it can pay an invoice, it either:
1. Shares exact treasury balance (privacy risk)
2. Relies on counterparty trust

**ZK solution: Range Proofs**
- Prove "my USDC balance is greater than $50,000" without revealing the exact amount
- Generated as a Bulletproof or PLONK range proof over the encrypted balance
- On-chain: Aztec Network's zk-USDC enables private USDC transfers with range proofs

**Existing implementation:**
- Zcash `zcashd` — shielded transactions
- Aztec Network — private ERC20 on Ethereum L1/L2
- Tornado Cash (compliance issues — do not use)
- **Recommended:** Aztec's `aztec.js` with private USDC notes

```
// Conceptual: prove balance >= threshold
const proof = await generateRangeProof({
  secret_balance: 75000,  // never sent to server
  public_threshold: 50000,
  commitment: pedersen_commit(75000, nonce)
})
// send only: { proof, commitment, threshold: 50000 }
```

---

### 4. Contract Signing: Prove You Signed Without Revealing Contents

**Current problem:**
To prove an NDA was signed by both parties, you either:
1. Use a centralized service (DocuSign) that holds the document
2. Store the document hash publicly (leaks metadata)

**ZK solution: Blind Signatures + Commitment Schemes**
- Document is hashed with a random salt: `H(NDA_content || salt)`
- Both parties sign the commitment, NOT the content
- ZK proof attests: "I signed a document with commitment X, and that document contains clause Y"
- Content stays private; only the commitment is on-chain

**Protocol:** PLONK-based circuits for document attestation
**Existing tool:** `zk-email.xyz` — proves email contents without revealing full email

---

### 5. Cap Table Privacy

**Current problem:**
Cap table events are stored in plaintext. Anyone with DB access sees exact ownership percentages.

**ZK solution: Confidential Cap Table**
- Store encrypted share counts using Pedersen commitments
- Prove "investor X owns between 5% and 20% of the company" for regulatory purposes
- Prove "total issued shares = authorized shares" (conservation check) without revealing individual holdings
- Use homomorphic encryption: `commit(shares_A) + commit(shares_B) = commit(total)` — verifiable without decryption

**Protocol:** Bulletproofs (confidential transactions style, from Monero)

---

### 6. Multi-Party Computation for Agent Decisions

**Current problem:**
The Router Agent sees all company context: financials, legal status, partner list, everything. The AI model (Claude API) also sees this.

**ZK/MPC solution:**
- Use **Secure Multi-Party Computation (MPC)** so no single party sees full company context
- Split company context across threshold: `context = share_A XOR share_B XOR share_C`
- Router Agent only reconstructs what it needs for each specific request
- Legal documents are encrypted with threshold keys; only disclosed when ZK proof shows authorization

**Practical library:** `mp-spdz`, `SCALE-MAMBA`
**Simpler option:** Lit Protocol (decentralized key management + access control)

---

## Implementation Roadmap

### Phase 1: Low Effort, High Impact (1-2 weeks)

| Feature | Tech | Effort |
|---------|------|--------|
| Contract commitment scheme (hash NDA before storing) | SHA-256 + salt | Low |
| Compliance result stored as hash, not name | HMAC | Low |
| Document signing via Merkle commitments | `ethers.js` + keccak256 | Low |

**This alone prevents: "who did you sign NDAs with?" data leaks**

### Phase 2: On-Chain Privacy (1-2 months)

| Feature | Tech | Effort |
|---------|------|--------|
| Private USDC transfers | Aztec Network / `aztec.js` | Medium |
| Range proofs for solvency attestation | `snarkjs` + Bulletproofs | Medium |
| ZK-KYC credentials from Polygon ID | Polygon ID SDK | Medium |

### Phase 3: Full Private Compute (3-6 months)

| Feature | Tech | Effort |
|---------|------|--------|
| Confidential cap table | Pedersen commitments + Bulletproofs | High |
| Private sanctions screening | Custom circom circuits | High |
| ZK agent execution (prove agent ran correctly) | zkVM (SP1, RISC Zero) | Very High |

---

## Integration Points in Pagga's Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    PAGGA SYSTEM                          │
│                                                          │
│  ┌─────────────┐      ┌──────────────────────────────┐  │
│  │  Frontend   │      │       Backend (Go)            │  │
│  │             │      │                               │  │
│  │  ZK Proof   │─────▶│  Verifier (verify.go)        │  │
│  │  Generation │      │  - groth16.Verify()           │  │
│  │  (browser)  │      │  - Never sees private inputs  │  │
│  └─────────────┘      └──────────────────────────────┘  │
│                                    │                      │
│                                    ▼                      │
│                        ┌──────────────────────┐          │
│                        │  Postgres DB         │          │
│                        │  - proof hash        │          │
│                        │  - commitment        │          │
│                        │  (NO plaintext PII)  │          │
│                        └──────────────────────┘          │
│                                    │                      │
│                                    ▼                      │
│                         ┌─────────────────┐              │
│                         │  Base / Ethereum │              │
│                         │  - proof on-chain│              │
│                         │  - USDC private  │              │
│                         │    via Aztec     │              │
│                         └─────────────────┘              │
└─────────────────────────────────────────────────────────┘
```

---

## Key Libraries and Tools

### Proof Systems
| Library | Language | Best For |
|---------|----------|----------|
| `snarkjs` | JS/TS | groth16 proofs in browser |
| `circom` | DSL | Writing ZK circuits |
| `Noir` (Aztec) | Rust-like DSL | Simpler ZK circuit writing |
| `sp1` (Succinct) | Rust | Proving arbitrary Rust programs |
| `risc0` | Rust | zkVM, prove any computation |
| `go-gnark` | Go | ZK proofs natively in Go backend |

### Privacy Infrastructure
| Service | What It Does |
|---------|-------------|
| Aztec Network | Private USDC/ETH on Ethereum |
| Polygon ID | ZK-based identity/KYC credentials |
| Semaphore | Anonymous group membership proofs |
| Lit Protocol | Threshold encryption + access control |
| zkEmail | Prove email contents without revealing |

---

## Concrete First Step for Pagga

The single highest-value, lowest-effort change:

**Store NDA/contract contents as encrypted commitments, not plaintext.**

```go
// In GenerateNDATool.Execute() — current code:
parameters := fmt.Sprintf(`{"counterparty":"%s",...}`, counterpartyName)

// With ZK commitment:
import "golang.org/x/crypto/sha3"

nonce := generateRandomNonce()
contentHash := sha3.New256()
contentHash.Write([]byte(ndaContent + nonce))
commitment := hex.EncodeToString(contentHash.Sum(nil))

// Store only: commitment + encrypted content (AES-256-GCM with company key)
// Never store: counterparty name, contract terms in plaintext
```

This means even if your Postgres DB is breached:
- Attacker sees: `commitment: 0xabc123...`, `encrypted_content: <ciphertext>`
- They learn NOTHING about who signed what, what the terms were

The company holds the decryption key. Zero-knowledge to everyone else.

---

## References

- [ZKProof Community Standards](https://zkproof.org/docs/)
- [Aztec Network docs](https://docs.aztec.network)
- [Polygon ID docs](https://docs.polygon.technology/docs/develop/polygon-id/)
- [snarkjs tutorial](https://github.com/iden3/snarkjs)
- [Noir by Aztec](https://noir-lang.org/)
- [RISC Zero zkVM](https://www.risczero.com/)
- [Semaphore](https://semaphore.appliedzkp.org/)
- [go-gnark](https://github.com/consensys/gnark)
