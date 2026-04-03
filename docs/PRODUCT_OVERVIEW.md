# Pagga - Product Overview & Data Collection

## Product Description

**Pagga** is a comprehensive legal and banking platform designed specifically for crypto companies. It provides an all-in-one solution for managing legal agreements, company incorporation, e-signatures, invoicing, and team collaboration.

### Target Audience
- Crypto startups and companies
- Web3 businesses
- Blockchain-based organizations
- Companies requiring crypto-friendly legal and financial infrastructure

### Key Value Proposition
Pagga bridges the gap between traditional legal/financial services and crypto companies by offering:
- AI-powered contract generation
- Blockchain-compatible signatures and verification
- Multi-party contract management
- Crypto and fiat payment support
- Team collaboration with role-based permissions

---

## Core Features

### 1. Legal Agreement Management
- **Contract Templates**: Pre-built templates for common legal documents
  - SAFEs (Simple Agreement for Future Equity)
  - NDAs (Non-Disclosure Agreements)
  - Employment agreements
  - Consulting agreements
  - Advisor agreements
  - Service agreements
- **AI-Powered Contract Generation**: Intelligent contract creation using Claude AI
- **Multi-Party Contracts**: Support for multiple signatories with configurable signing order
- **E-Signatures**: Digital signature collection and verification
- **Contract Sharing**: Public and private contract sharing via secure tokens
- **Document Version Control**: Track contract changes and revisions

### 2. Company Management
- **Company Profiles**: Manage multiple companies/entities
- **Tax ID Management**: Store and manage EIN/tax identification
- **Company Information**: Contact details, addresses, legal information

### 3. Invoicing & Billing
- **Invoice Generation**: Create professional invoices
- **Multi-Currency Support**: USD, EUR, and other currencies
- **Crypto Payment Support**: Accept payments via blockchain
- **Invoice Tracking**: Monitor payment status (Draft, Sent, Paid, Overdue, Cancelled)
- **Line Item Management**: Detailed invoice breakdowns

### 4. Financial Analytics Dashboard 🆕
**Status**: Frontend ready, backend integration needed

- **Multi-Account Support**: Manage traditional bank accounts (checking, savings) and crypto wallets (Ethereum, USDC, etc.) in one unified dashboard
- **Balance History Tracking**: Visualize balance changes over time with interactive charts (7 days, 30 days, 3 months, 1 year)
- **Cash Flow Analysis**: Track inflows vs outflows with detailed breakdowns
- **Transaction Volume Metrics**: Monitor transaction frequency and patterns
- **AI-Powered Health Score**: 0-100 score based on cash flow, balance growth, consistency, and reserves
- **Smart Insights**: AI-generated recommendations and anomaly detection
- **Category Breakdown**: Automatic transaction categorization (payroll, invoices, gas fees, trading, etc.)
- **Crypto-Specific Features**:
  - Gas fee tracking and optimization tips
  - Token price conversion to USD
  - Multi-chain support (Ethereum, Polygon, Arbitrum, Base)
  - Trading gains/losses tracking
- **Export & Reporting**: CSV exports and PDF reports for accounting
- **Real-Time Sync**:
  - Traditional banks: Daily updates via Plaid
  - Crypto wallets: 15-minute sync via blockchain APIs

**Customer Acquisition Value**: This feature positions Pagga as the only platform offering unified crypto + fiat financial analytics, attracting CFOs and finance teams.

**Backend Tasks**: See `BACKEND_TASKS_FINANCIAL_ANALYTICS.md`

### 5. Employee Reimbursements
- **Expense Submission**: Employees can submit reimbursement requests
- **Receipt Upload**: Attach receipt images/documents
- **Approval Workflow**: Manager approval/rejection system
- **Category Tracking**: Organize expenses by category (Travel, Software, Food, Office Supplies)
- **Payment Processing**: Track reimbursement payments

### 6. Team Collaboration
- **Role-Based Access Control**:
  - Owner
  - Admin
  - Legal Counsel
  - Member
- **Granular Permissions**:
  - Contract signing
  - Contract creation/editing
  - Contract deletion
  - Team member invitation
  - Team management
- **Member Invitations**: Email-based team invitations
- **Activity Tracking**: Monitor team member activity

### 7. Notifications
- **Real-Time Alerts**:
  - Contract shared notifications
  - Signature requests
  - Contract fully signed
  - Contract status changes
  - Comments and mentions
- **Notification Center**: Centralized notification management
- **Unread Tracking**: Track unread notifications

### 8. AI Legal Assistant
- **Interactive Chat**: AI-powered legal guidance
- **Contract Questions**: Get help with contract-specific questions
- **Context-Aware Assistance**: AI understands your contract type and company context
- **Suggestion Engine**: Smart suggestions for next steps

---

## Data Collection & Storage

### Personal Data Collected

#### 1. **User Identity & Authentication**
- **Email Address**: Primary identifier and communication channel
- **Name**: First name and last name
- **Username**: User-chosen display name
- **Profile Photo**: User avatar/profile picture URL
- **Privy Authentication Data**:
  - Privy User ID (OAuth provider identifier)
  - Linked account type (email, wallet, Google, etc.)
  - Linked account ID
  - Wallet addresses (for crypto wallet authentication)

#### 2. **Account Information**
- Email verification status
- Account creation timestamp
- Last update timestamp
- Contracts remaining (usage quota)

#### 3. **Company/Business Data**
- **Company Name**: Legal entity name
- **Tax ID/EIN**: Tax identification numbers
- **Business Address**: Physical location
- **Contact Person**: Primary contact details
- **Phone Number**: Business contact number
- **Company Email**: Official company email

#### 4. **Contract & Legal Document Data**
- **Contract Content**: Full text of legal agreements
- **Contract Metadata**:
  - Contract type/category
  - Status (Draft, Pending Signature, Signed, etc.)
  - Creation and modification timestamps
  - Jurisdiction information
- **Party Information**:
  - Names of all contract parties
  - Email addresses of parties
  - Roles (Company, Investor, Employee, Contractor, etc.)
  - Physical addresses
  - Wallet addresses (for crypto signatures)
  - Entity names (for corporate parties)
- **Signatures**:
  - Digital signature data (base64 encoded images or typed names)
  - Signature timestamps
  - File hashes (SHA-256) for verification
  - Signer email addresses
- **Custom Parameters**: User-provided values for contract fields
- **Contract Files**: Generated PDF/HTML documents

#### 5. **Financial & Transaction Data** 🆕 Expanded
- **Bank Account Information** (New):
  - Account names and types (checking, savings, crypto)
  - Account numbers (encrypted)
  - Routing numbers (encrypted)
  - Institution names and IDs
  - Plaid access tokens (encrypted)
  - Current and available balances
  - Last sync timestamps
- **Crypto Wallet Information** (New):
  - Wallet addresses (Ethereum, Polygon, Arbitrum, etc.)
  - Token symbols (ETH, USDC, USDT, DAI)
  - Token contract addresses
  - Blockchain network
  - Token balances
- **Transaction History** (New):
  - Transaction amounts and currencies
  - Transaction types (inflow/outflow)
  - Categories (payroll, invoice, gas fees, trading, etc.)
  - Merchant names
  - Transaction dates and status
  - **For Bank Transactions**:
    - Plaid transaction IDs
    - Pending/posted status
  - **For Crypto Transactions**:
    - Transaction hashes
    - From/to addresses
    - Block numbers
    - Gas fees and gas prices
    - Token transfer details
- **Balance Snapshots** (New):
  - Historical balance data (daily snapshots)
  - USD conversion values
  - Timestamp of each snapshot
  - Data source (Plaid, blockchain, manual)
- **Cash Flow Analytics** (New):
  - Total inflows/outflows per period
  - Transaction counts
  - Average transaction sizes
  - Largest transactions
  - Net cash flow changes
- **Financial Health Scores** (New):
  - Overall health score (0-100)
  - Component scores (cash flow, growth, consistency, reserves)
  - Health status (excellent, good, fair, needs attention)
  - AI-generated recommendations
- **AI Financial Insights** (New):
  - Insight type (success, warning, info, anomaly)
  - Insight messages and recommendations
  - Confidence scores
  - Read/dismissed status
- **Invoice Information**:
  - Invoice numbers
  - Customer names and emails
  - Line items and descriptions
  - Amounts and currency
  - Issue dates and due dates
  - Payment status
  - Payment methods (crypto, fiat, ACH, wire)
  - Blockchain addresses for crypto payments
- **Reimbursement Data**:
  - Employee expense details
  - Merchant information
  - Receipt images/documents
  - Expense categories
  - Approval/rejection history
  - Payment transaction IDs

#### 6. **Team & Collaboration Data**
- **Team Member Information**:
  - Member names and emails
  - Roles and permissions
  - Invitation timestamps
  - Join dates
  - Last active timestamps
  - Activity logs
- **Invitation Records**:
  - Inviter and invitee details
  - Invitation messages
  - Invitation status

#### 7. **Notifications & Communication**
- **Notification Records**:
  - Notification type and content
  - Read/unread status
  - Timestamps
  - Related contract/entity references
  - Actor information (who triggered the notification)

#### 8. **AI Interaction Data**
- **Chat History**:
  - User messages to AI assistant
  - AI responses
  - Conversation timestamps
  - Context information (contract type, template, company)
- **Generated Content**: AI-generated contract text and suggestions

#### 9. **Usage & Analytics Data**
- Template usage statistics
- Contract creation frequency
- Feature usage patterns
- System access logs
- Session data

#### 10. **Technical & Security Data**
- **File Hashes**: SHA-256 hashes for document integrity
- **Share Tokens**: Secure tokens for contract sharing
- **Access Tokens**: Authentication and authorization tokens
- **Refresh Tokens**: Session management
- **IP Addresses**: (Inferred from typical backend logging)
- **Browser/Device Information**: (Standard HTTP headers)

---

## Data Storage Details

### Database (PostgreSQL)
All data is stored in a PostgreSQL database with the following key tables:

1. **users**: User accounts and authentication
2. **contracts**: Contract records and metadata
3. **contract_parties**: Party information for each contract
4. **contract_share_tokens**: Sharing links and access control
5. **templates**: Contract template definitions
6. **companies**: Company/business entity information
7. **invoices**: Invoice records and line items
8. **notifications**: User notification queue
9. **team_members**: Team collaboration data
10. **accounts** 🆕: Bank accounts and crypto wallets
11. **transactions** 🆕: Financial transactions (bank + crypto)
12. **balance_snapshots** 🆕: Historical balance data
13. **cash_flow_summaries** 🆕: Aggregated cash flow analytics
14. **financial_insights** 🆕: AI-generated financial insights
15. **health_scores** 🆕: Financial health score history
16. **transaction_categories** 🆕: Transaction categorization rules

### JSONB Fields
Complex data structures stored as JSONB in PostgreSQL:
- Contract parameters (template-specific values)
- Contract file data (generated documents)
- Contract metadata (custom fields)
- Template definitions, questions, and tips
- Party parameters (detailed party information)

### File Storage
- **Contract PDFs**: Generated legal documents
- **Receipt Images**: Employee reimbursement receipts
- **Signature Images**: Digital signature graphics

### External Services 🆕 Expanded

#### Plaid (Bank Account Integration) - New
- Bank account linking and authentication
- Transaction history sync
- Real-time balance updates
- 12,000+ supported financial institutions
- Webhook notifications for new transactions

#### Alchemy / Moralis (Blockchain Data) - New
- Crypto wallet balance queries
- Transaction history on Ethereum, Polygon, Arbitrum, Base
- Real-time transaction monitoring via WebSocket
- Token balance tracking (ERC-20)
- Gas fee data

#### CoinGecko / CoinMarketCap (Price Data) - New
- Crypto token price feeds
- USD conversion for analytics
- Historical price data

#### Privy (Authentication)
- User authentication and wallet connection
- OAuth integration
- Email verification
- Wallet address management

#### AI Service (Contract Generation)
- Chat conversation history
- Contract generation prompts
- AI-generated content

---

## Data Retention

### Active Data
- User accounts and profiles
- Active contracts and templates
- Current company information
- Pending and recent invoices
- Unread notifications

### Historical Data
- Signed contracts (permanent retention recommended for legal compliance)
- Completed invoices
- Payment history
- Audit logs
- Deleted/cancelled contracts (soft delete recommended)

---

## Security & Privacy Measures

### Data Protection
1. **Authentication**: Privy-based secure authentication
2. **Authorization**: Role-based access control (RBAC)
3. **Encryption**:
   - HTTPS/TLS for data in transit
   - Database encryption at rest (recommended)
4. **File Hashing**: SHA-256 hashing for document integrity verification
5. **Secure Tokens**: Cryptographically secure share tokens
6. **Access Logs**: Audit trail for data access

### Privacy Features
1. **Granular Permissions**: Fine-grained control over who can access what
2. **Private Contracts**: Contracts only visible to involved parties
3. **Secure Sharing**: Time-limited, revocable share links
4. **Email Privacy**: Email addresses only shared with relevant parties
5. **Data Isolation**: Multi-tenant architecture with data separation

---

## Compliance Considerations

### Legal Requirements
- **E-SIGN Act Compliance**: Electronic signature validity
- **GDPR**: If serving EU users
- **CCPA**: If serving California residents
- **SOC 2**: For enterprise customers (recommended)
- **Data Breach Notification**: State and federal requirements

### Best Practices
1. **Privacy Policy**: Clear disclosure of data collection
2. **Terms of Service**: User agreement for platform use
3. **Cookie Policy**: If using cookies for analytics
4. **Data Processing Agreement**: For enterprise/B2B customers
5. **Regular Security Audits**: Penetration testing and vulnerability scans
6. **Data Backup**: Regular backups with encryption
7. **Incident Response Plan**: Procedure for data breaches

---

## Data Sharing

### Third-Party Services
1. **Privy**: Authentication provider (receives email, wallet addresses)
2. **AI Provider**: Claude/Anthropic (receives contract prompts, chat messages)
3. **Email Service**: Transactional emails (SendGrid, AWS SES, or similar)
4. **Cloud Infrastructure**: AWS/GCP/Azure for hosting
5. **Payment Processors**: For handling crypto/fiat payments (future)

### User-Initiated Sharing
- Contract sharing with specific email addresses
- Public contract sharing via share links
- Team collaboration (adding members)
- Sending invoices to customers

---

## User Rights

### Data Access
- Users can view all their contracts, companies, and invoices
- Export functionality (recommended to add)
- API access for data portability

### Data Control
- Users can delete their own contracts (draft status)
- Users can update their profile information
- Users can revoke contract shares
- Team owners can remove team members

### Recommendations to Add
1. **Data Export**: Full account data download (GDPR compliance)
2. **Account Deletion**: Complete account and data removal
3. **Data Portability**: Export to standard formats (PDF, JSON)
4. **Privacy Dashboard**: User-facing privacy controls
5. **Consent Management**: Granular consent for data processing

---

## Future Data Collection (Planned Features)

Based on the type definitions, these features are planned:

1. **Cap Table Management**:
   - Shareholder information
   - Equity holdings
   - Investment amounts
   - Vesting schedules

2. **Company Incorporation**:
   - Jurisdiction selection
   - Entity type
   - Filing documents
   - State registration numbers

3. **Banking Integration**:
   - Bank account information
   - Transaction history
   - Payment processing data

4. **Advanced Analytics**:
   - Usage metrics
   - Contract performance
   - Financial reporting

---

## Summary

Pagga collects comprehensive legal, financial, and collaboration data to provide a full-featured platform for crypto companies. The data collected includes:

- **Identity**: Names, emails, wallet addresses
- **Business**: Company details, tax information
- **Legal**: Contracts, signatures, party information
- **Financial**: Invoices, payments, reimbursements
- **Collaboration**: Team members, permissions, notifications
- **AI Interactions**: Chat history, generated content

All data collection serves specific product functionality and should be disclosed in privacy documentation with appropriate security measures in place.
