# Backend Tasks - Financial Analytics Dashboard

## Overview

This document outlines all backend development tasks required to support the Financial Analytics Dashboard. The frontend component is ready - backend integration is needed.

**Status**: ⚠️ FRONTEND READY - BACKEND NEEDED
**Priority**: HIGH (Customer acquisition feature)
**Estimated Timeline**: 8-10 weeks

---

## Database Schema

### 1. Accounts Table

```sql
CREATE TABLE accounts (
  id SERIAL PRIMARY KEY,
  external_id VARCHAR(255) UNIQUE NOT NULL,
  user_id VARCHAR(255) NOT NULL REFERENCES users(privy_linked_account_id),
  company_id INTEGER REFERENCES companies(id),

  -- Account Details
  name VARCHAR(255) NOT NULL,
  account_type VARCHAR(50) NOT NULL, -- 'CHECKING', 'SAVINGS', 'CRYPTO'
  currency VARCHAR(10) NOT NULL, -- 'USD', 'EUR', 'ETH', 'USDC'
  current_balance DECIMAL(20, 8) NOT NULL DEFAULT 0,
  available_balance DECIMAL(20, 8),

  -- For Traditional Accounts
  account_number VARCHAR(255), -- Encrypted
  routing_number VARCHAR(255), -- Encrypted
  institution_name VARCHAR(255),
  institution_id VARCHAR(255),
  plaid_access_token TEXT, -- Encrypted
  plaid_item_id VARCHAR(255),

  -- For Crypto Accounts
  blockchain VARCHAR(50), -- 'ethereum', 'polygon', 'arbitrum', 'base'
  wallet_address VARCHAR(255),
  token_symbol VARCHAR(20), -- 'ETH', 'USDC', 'USDT'
  token_contract_address VARCHAR(255), -- For ERC-20 tokens
  decimals INTEGER DEFAULT 18,

  -- Metadata
  is_active BOOLEAN DEFAULT true,
  is_primary BOOLEAN DEFAULT false,
  last_synced_at TIMESTAMP,
  sync_status VARCHAR(50), -- 'SYNCING', 'SYNCED', 'ERROR'
  sync_error TEXT,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_accounts_user_id (user_id),
  INDEX idx_accounts_company_id (company_id),
  INDEX idx_accounts_wallet_address (wallet_address),
  INDEX idx_accounts_plaid_item_id (plaid_item_id)
);
```

### 2. Balance Snapshots Table

```sql
CREATE TABLE balance_snapshots (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,

  balance DECIMAL(20, 8) NOT NULL,
  currency VARCHAR(10) NOT NULL,
  usd_value DECIMAL(20, 2), -- Converted to USD for comparison

  timestamp TIMESTAMP NOT NULL,
  source VARCHAR(50) NOT NULL, -- 'PLAID', 'BLOCKCHAIN', 'MANUAL', 'CALCULATED'

  created_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_snapshots_account_timestamp (account_id, timestamp DESC),
  INDEX idx_snapshots_timestamp (timestamp DESC)
);

-- Partition by month for performance
CREATE TABLE balance_snapshots_2024_02 PARTITION OF balance_snapshots
FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');
```

### 3. Transactions Table

```sql
CREATE TABLE transactions (
  id SERIAL PRIMARY KEY,
  external_id VARCHAR(255) UNIQUE NOT NULL,
  account_id INTEGER NOT NULL REFERENCES accounts(id),

  -- Transaction Details
  amount DECIMAL(20, 8) NOT NULL,
  currency VARCHAR(10) NOT NULL,
  usd_value DECIMAL(20, 2),
  transaction_type VARCHAR(20) NOT NULL, -- 'INFLOW', 'OUTFLOW'

  -- Categorization
  category VARCHAR(100), -- 'PAYROLL', 'INVOICE', 'GAS_FEE', 'TRADING', etc.
  subcategory VARCHAR(100),
  merchant_name VARCHAR(255),
  description TEXT,

  -- Status & Timing
  status VARCHAR(50) NOT NULL, -- 'PENDING', 'COMPLETED', 'FAILED', 'CANCELLED'
  transaction_date TIMESTAMP NOT NULL,
  posted_date TIMESTAMP,

  -- Traditional Bank Transaction Data (from Plaid)
  plaid_transaction_id VARCHAR(255),
  plaid_category_id VARCHAR(100),
  plaid_category JSONB, -- Full category hierarchy
  pending BOOLEAN DEFAULT false,

  -- Crypto Transaction Data
  blockchain VARCHAR(50),
  tx_hash VARCHAR(255) UNIQUE,
  from_address VARCHAR(255),
  to_address VARCHAR(255),
  block_number BIGINT,
  gas_used INTEGER,
  gas_price BIGINT,
  gas_fee_usd DECIMAL(20, 2),
  token_symbol VARCHAR(20),
  token_contract_address VARCHAR(255),

  -- Metadata
  metadata JSONB, -- Additional data (tags, notes, attachments)
  is_recurring BOOLEAN DEFAULT false,
  recurring_frequency VARCHAR(50), -- 'DAILY', 'WEEKLY', 'MONTHLY'

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_transactions_account_id (account_id),
  INDEX idx_transactions_date (transaction_date DESC),
  INDEX idx_transactions_category (category),
  INDEX idx_transactions_tx_hash (tx_hash),
  INDEX idx_transactions_type (transaction_type),
  INDEX idx_transactions_status (status)
);

-- Partition by month
CREATE TABLE transactions_2024_02 PARTITION OF transactions
FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');
```

### 4. Cash Flow Summaries Table (Aggregated Data)

```sql
CREATE TABLE cash_flow_summaries (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id),

  period_type VARCHAR(20) NOT NULL, -- 'DAY', 'WEEK', 'MONTH'
  period_start TIMESTAMP NOT NULL,
  period_end TIMESTAMP NOT NULL,

  total_inflows DECIMAL(20, 2) NOT NULL DEFAULT 0,
  total_outflows DECIMAL(20, 2) NOT NULL DEFAULT 0,
  net_change DECIMAL(20, 2) NOT NULL DEFAULT 0,

  inflow_count INTEGER DEFAULT 0,
  outflow_count INTEGER DEFAULT 0,

  avg_inflow DECIMAL(20, 2),
  avg_outflow DECIMAL(20, 2),

  largest_inflow DECIMAL(20, 2),
  largest_outflow DECIMAL(20, 2),

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  UNIQUE(account_id, period_type, period_start),
  INDEX idx_cash_flow_account_period (account_id, period_type, period_start DESC)
);
```

### 5. Financial Insights Table

```sql
CREATE TABLE financial_insights (
  id SERIAL PRIMARY KEY,
  external_id VARCHAR(255) UNIQUE NOT NULL,
  account_id INTEGER REFERENCES accounts(id),
  user_id VARCHAR(255) NOT NULL REFERENCES users(privy_linked_account_id),

  insight_type VARCHAR(50) NOT NULL, -- 'SUCCESS', 'WARNING', 'INFO', 'ANOMALY'
  category VARCHAR(100), -- 'CASH_FLOW', 'SPENDING', 'SAVINGS', 'RISK'

  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,

  severity VARCHAR(20), -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
  is_actionable BOOLEAN DEFAULT false,
  action_url VARCHAR(500),
  action_label VARCHAR(100),

  -- AI Generation Metadata
  generated_by VARCHAR(50), -- 'CLAUDE', 'RULE_ENGINE', 'MANUAL'
  confidence_score DECIMAL(3, 2), -- 0.00 to 1.00

  -- User Interaction
  is_read BOOLEAN DEFAULT false,
  is_dismissed BOOLEAN DEFAULT false,
  dismissed_at TIMESTAMP,

  -- Context Data
  context_data JSONB, -- Supporting data for the insight

  expires_at TIMESTAMP, -- Insights can expire (e.g., "today's spending is high")

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_insights_user_id (user_id),
  INDEX idx_insights_account_id (account_id),
  INDEX idx_insights_type (insight_type),
  INDEX idx_insights_created (created_at DESC)
);
```

### 6. Health Scores Table

```sql
CREATE TABLE health_scores (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id),

  score INTEGER NOT NULL, -- 0-100
  status VARCHAR(50) NOT NULL, -- 'EXCELLENT', 'GOOD', 'FAIR', 'NEEDS_ATTENTION'

  -- Score Components
  cash_flow_score INTEGER,
  balance_growth_score INTEGER,
  inflow_ratio_score INTEGER,
  consistency_score INTEGER,
  reserves_score INTEGER,

  -- Recommendations
  recommendations JSONB, -- Array of recommendation strings

  calculated_at TIMESTAMP NOT NULL,
  period_start TIMESTAMP NOT NULL,
  period_end TIMESTAMP NOT NULL,

  created_at TIMESTAMP DEFAULT NOW(),

  INDEX idx_health_scores_account (account_id, calculated_at DESC)
);
```

### 7. Transaction Categories Table (Reference Data)

```sql
CREATE TABLE transaction_categories (
  id SERIAL PRIMARY KEY,

  name VARCHAR(100) UNIQUE NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  parent_category_id INTEGER REFERENCES transaction_categories(id),

  category_type VARCHAR(50), -- 'INCOME', 'EXPENSE', 'TRANSFER'

  -- Matching Rules
  keywords JSONB, -- Array of keywords for auto-categorization
  merchant_patterns JSONB, -- Array of regex patterns

  -- UI
  icon VARCHAR(50),
  color VARCHAR(20),
  display_order INTEGER,

  is_crypto_specific BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Seed Data
INSERT INTO transaction_categories (name, display_name, category_type, color) VALUES
  ('PAYROLL', 'Payroll & Salaries', 'EXPENSE', '#ef4444'),
  ('INVOICE_PAYMENT', 'Invoice Payments', 'INCOME', '#10b981'),
  ('GAS_FEE', 'Gas Fees', 'EXPENSE', '#f59e0b'),
  ('TRADING_GAIN', 'Trading Gains', 'INCOME', '#10b981'),
  ('TRADING_LOSS', 'Trading Losses', 'EXPENSE', '#ef4444'),
  ('STAKING_REWARD', 'Staking Rewards', 'INCOME', '#8b5cf6'),
  ('NFT_PURCHASE', 'NFT Purchases', 'EXPENSE', '#ec4899'),
  ('TOKEN_PURCHASE', 'Token Purchases', 'EXPENSE', '#06b6d4'),
  ('TOKEN_SALE', 'Token Sales', 'INCOME', '#10b981');
```

---

## API Endpoints Required

### Account Management

#### 1. List Accounts
```http
GET /api/v1/accounts
Authorization: Bearer {token}

Response:
{
  "accounts": [
    {
      "id": 123,
      "externalId": "acc_abc123",
      "name": "Primary Checking",
      "accountType": "CHECKING",
      "currency": "USD",
      "currentBalance": 145230.00,
      "availableBalance": 144000.00,
      "accountNumber": "****4242",
      "institutionName": "Chase Bank",
      "isActive": true,
      "lastSyncedAt": "2024-02-12T10:30:00Z",
      "createdAt": "2024-01-15T08:00:00Z"
    },
    {
      "id": 124,
      "externalId": "acc_eth001",
      "name": "Ethereum Treasury",
      "accountType": "CRYPTO",
      "currency": "ETH",
      "blockchain": "ethereum",
      "currentBalance": 32.5,
      "walletAddress": "0x742d...3a4f",
      "tokenSymbol": "ETH",
      "isActive": true,
      "lastSyncedAt": "2024-02-12T10:35:00Z",
      "createdAt": "2024-01-20T14:00:00Z"
    }
  ],
  "total": 4
}
```

#### 2. Get Account Details
```http
GET /api/v1/accounts/{accountId}
Authorization: Bearer {token}

Response:
{
  "id": 123,
  "externalId": "acc_abc123",
  "name": "Primary Checking",
  "accountType": "CHECKING",
  "currency": "USD",
  "currentBalance": 145230.00,
  "availableBalance": 144000.00,
  "accountNumber": "****4242",
  "routingNumber": "****1234",
  "institutionName": "Chase Bank",
  "institutionId": "ins_56",
  "isActive": true,
  "isPrimary": true,
  "lastSyncedAt": "2024-02-12T10:30:00Z",
  "syncStatus": "SYNCED",
  "createdAt": "2024-01-15T08:00:00Z",
  "updatedAt": "2024-02-12T10:30:00Z"
}
```

#### 3. Connect Bank Account (Plaid)
```http
POST /api/v1/accounts/connect/plaid
Authorization: Bearer {token}

Request:
{
  "publicToken": "public-sandbox-xxx...",
  "metadata": {
    "institution": {
      "name": "Chase",
      "institution_id": "ins_56"
    },
    "accounts": [
      {
        "id": "xxx",
        "name": "Plaid Checking",
        "type": "depository",
        "subtype": "checking"
      }
    ]
  }
}

Response:
{
  "accounts": [
    {
      "id": 125,
      "externalId": "acc_new123",
      "name": "Plaid Checking",
      "accountType": "CHECKING",
      "currency": "USD",
      "institutionName": "Chase",
      "syncStatus": "SYNCING",
      "createdAt": "2024-02-12T11:00:00Z"
    }
  ]
}
```

#### 4. Connect Crypto Wallet
```http
POST /api/v1/accounts/connect/crypto
Authorization: Bearer {token}

Request:
{
  "name": "My Ethereum Wallet",
  "blockchain": "ethereum",
  "walletAddress": "0x742d35Cc6634C0532925a3b844Bc9e3a4f",
  "tokenSymbol": "ETH" // or "USDC", "USDT", etc.
}

Response:
{
  "id": 126,
  "externalId": "acc_crypto456",
  "name": "My Ethereum Wallet",
  "accountType": "CRYPTO",
  "blockchain": "ethereum",
  "walletAddress": "0x742d...3a4f",
  "tokenSymbol": "ETH",
  "currentBalance": 0, // Will be populated after sync
  "syncStatus": "SYNCING",
  "createdAt": "2024-02-12T11:05:00Z"
}
```

#### 5. Refresh Account Data
```http
POST /api/v1/accounts/{accountId}/sync
Authorization: Bearer {token}

Response:
{
  "accountId": 123,
  "syncStatus": "SYNCING",
  "message": "Sync initiated. This may take a few moments."
}
```

#### 6. Delete Account
```http
DELETE /api/v1/accounts/{accountId}
Authorization: Bearer {token}

Response:
{
  "message": "Account deleted successfully"
}
```

---

### Balance History

#### 7. Get Balance History
```http
GET /api/v1/accounts/{accountId}/balance-history
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date (optional, defaults to 30 days ago)
  - endDate: ISO date (optional, defaults to now)
  - granularity: 'hour' | 'day' | 'week' | 'month' (default: 'day')

Response:
{
  "accountId": 123,
  "currency": "USD",
  "granularity": "day",
  "data": [
    {
      "timestamp": "2024-02-01T00:00:00Z",
      "balance": 142000.00,
      "usdValue": 142000.00
    },
    {
      "timestamp": "2024-02-02T00:00:00Z",
      "balance": 143500.00,
      "usdValue": 143500.00
    },
    // ... more data points
  ],
  "summary": {
    "startBalance": 142000.00,
    "endBalance": 145230.00,
    "change": 3230.00,
    "changePercent": 2.28
  }
}
```

---

### Transactions

#### 8. List Transactions
```http
GET /api/v1/accounts/{accountId}/transactions
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date (optional)
  - endDate: ISO date (optional)
  - type: 'INFLOW' | 'OUTFLOW' (optional)
  - category: string (optional)
  - status: 'PENDING' | 'COMPLETED' | 'FAILED' (optional)
  - limit: number (default: 50, max: 100)
  - offset: number (default: 0)
  - sortBy: 'date' | 'amount' (default: 'date')
  - sortOrder: 'asc' | 'desc' (default: 'desc')

Response:
{
  "transactions": [
    {
      "id": 1001,
      "externalId": "tx_abc123",
      "accountId": 123,
      "amount": 5000.00,
      "currency": "USD",
      "transactionType": "INFLOW",
      "category": "INVOICE_PAYMENT",
      "merchantName": "Acme Corp",
      "description": "Invoice #12345 payment",
      "status": "COMPLETED",
      "transactionDate": "2024-02-10T14:30:00Z",
      "postedDate": "2024-02-10T14:30:00Z",
      "metadata": {
        "invoiceId": "inv_789"
      },
      "createdAt": "2024-02-10T14:31:00Z"
    },
    {
      "id": 1002,
      "externalId": "tx_eth456",
      "accountId": 124,
      "amount": 2.5,
      "currency": "ETH",
      "usdValue": 4250.00,
      "transactionType": "OUTFLOW",
      "category": "TOKEN_PURCHASE",
      "description": "Purchased USDC",
      "status": "COMPLETED",
      "transactionDate": "2024-02-09T10:15:00Z",
      "blockchain": "ethereum",
      "txHash": "0x123abc...",
      "fromAddress": "0x742d...",
      "toAddress": "0x456def...",
      "gasUsed": 21000,
      "gasFeeUsd": 12.50,
      "createdAt": "2024-02-09T10:16:00Z"
    }
  ],
  "pagination": {
    "total": 234,
    "limit": 50,
    "offset": 0,
    "hasMore": true
  }
}
```

#### 9. Get Transaction Details
```http
GET /api/v1/transactions/{transactionId}
Authorization: Bearer {token}

Response:
{
  "id": 1001,
  "externalId": "tx_abc123",
  "accountId": 123,
  "amount": 5000.00,
  "currency": "USD",
  "transactionType": "INFLOW",
  "category": "INVOICE_PAYMENT",
  "subcategory": null,
  "merchantName": "Acme Corp",
  "description": "Invoice #12345 payment",
  "status": "COMPLETED",
  "transactionDate": "2024-02-10T14:30:00Z",
  "postedDate": "2024-02-10T14:30:00Z",
  "pending": false,
  "metadata": {
    "invoiceId": "inv_789",
    "paymentMethod": "ACH",
    "notes": "Quarterly service fee"
  },
  "isRecurring": false,
  "createdAt": "2024-02-10T14:31:00Z",
  "updatedAt": "2024-02-10T14:31:00Z"
}
```

#### 10. Update Transaction Category
```http
PATCH /api/v1/transactions/{transactionId}
Authorization: Bearer {token}

Request:
{
  "category": "PAYROLL",
  "metadata": {
    "notes": "Employee John Doe salary"
  }
}

Response:
{
  "id": 1001,
  "category": "PAYROLL",
  "updatedAt": "2024-02-12T11:30:00Z"
}
```

---

### Cash Flow Analytics

#### 11. Get Cash Flow Summary
```http
GET /api/v1/accounts/{accountId}/cash-flow
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date (optional, defaults to 30 days ago)
  - endDate: ISO date (optional, defaults to now)
  - periodType: 'day' | 'week' | 'month' (default: 'week')

Response:
{
  "accountId": 123,
  "periodType": "week",
  "periods": [
    {
      "periodStart": "2024-01-29T00:00:00Z",
      "periodEnd": "2024-02-04T23:59:59Z",
      "totalInflows": 12000.00,
      "totalOutflows": 8500.00,
      "netChange": 3500.00,
      "inflowCount": 5,
      "outflowCount": 12,
      "avgInflow": 2400.00,
      "avgOutflow": 708.33,
      "largestInflow": 5000.00,
      "largestOutflow": 2000.00
    },
    // ... more periods
  ],
  "summary": {
    "totalInflows": 48000.00,
    "totalOutflows": 34000.00,
    "netChange": 14000.00,
    "avgWeeklyInflows": 12000.00,
    "avgWeeklyOutflows": 8500.00
  }
}
```

#### 12. Get Transaction Volume
```http
GET /api/v1/accounts/{accountId}/transaction-volume
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date (optional)
  - endDate: ISO date (optional)
  - granularity: 'day' | 'week' | 'month' (default: 'day')

Response:
{
  "accountId": 123,
  "granularity": "day",
  "data": [
    {
      "date": "2024-02-01",
      "incomingCount": 3,
      "outgoingCount": 8,
      "totalCount": 11,
      "incomingVolume": 4000.00,
      "outgoingVolume": 2500.00
    },
    // ... more data points
  ]
}
```

#### 13. Get Category Breakdown
```http
GET /api/v1/accounts/{accountId}/category-breakdown
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date (optional, defaults to 30 days ago)
  - endDate: ISO date (optional, defaults to now)
  - type: 'INFLOW' | 'OUTFLOW' | 'ALL' (default: 'ALL')

Response:
{
  "accountId": 123,
  "categories": [
    {
      "name": "INVOICE_PAYMENT",
      "displayName": "Invoice Payments",
      "type": "INFLOW",
      "totalAmount": 15000.00,
      "transactionCount": 6,
      "percentage": 31.25,
      "avgAmount": 2500.00,
      "color": "#10b981"
    },
    {
      "name": "PAYROLL",
      "displayName": "Payroll & Salaries",
      "type": "OUTFLOW",
      "totalAmount": 12000.00,
      "transactionCount": 2,
      "percentage": 25.00,
      "avgAmount": 6000.00,
      "color": "#ef4444"
    },
    // ... more categories
  ],
  "summary": {
    "totalAmount": 48000.00,
    "totalTransactions": 25
  }
}
```

---

### Financial Insights

#### 14. Get Insights
```http
GET /api/v1/accounts/{accountId}/insights
Authorization: Bearer {token}
Query Params:
  - type: 'SUCCESS' | 'WARNING' | 'INFO' (optional)
  - unreadOnly: boolean (default: false)

Response:
{
  "insights": [
    {
      "id": 501,
      "externalId": "ins_abc123",
      "accountId": 123,
      "insightType": "SUCCESS",
      "category": "CASH_FLOW",
      "title": "Strong Cash Flow",
      "message": "Your Primary Checking grew by $3,230 this period - the highest growth in 6 months!",
      "severity": "LOW",
      "isActionable": false,
      "generatedBy": "CLAUDE",
      "confidenceScore": 0.95,
      "isRead": false,
      "isDismissed": false,
      "expiresAt": "2024-02-15T00:00:00Z",
      "createdAt": "2024-02-12T10:00:00Z"
    },
    {
      "id": 502,
      "externalId": "ins_def456",
      "accountId": 124,
      "insightType": "WARNING",
      "category": "SPENDING",
      "title": "High Gas Fees",
      "message": "You spent $450 on gas fees this month, which is 25% higher than usual. Consider batching transactions.",
      "severity": "MEDIUM",
      "isActionable": true,
      "actionUrl": "/dashboard/analytics/gas-optimization",
      "actionLabel": "View Tips",
      "generatedBy": "RULE_ENGINE",
      "confidenceScore": 1.00,
      "isRead": false,
      "isDismissed": false,
      "createdAt": "2024-02-12T09:30:00Z"
    }
  ],
  "total": 5,
  "unreadCount": 3
}
```

#### 15. Mark Insight as Read
```http
POST /api/v1/insights/{insightId}/read
Authorization: Bearer {token}

Response:
{
  "id": 501,
  "isRead": true,
  "updatedAt": "2024-02-12T11:45:00Z"
}
```

#### 16. Dismiss Insight
```http
POST /api/v1/insights/{insightId}/dismiss
Authorization: Bearer {token}

Response:
{
  "id": 501,
  "isDismissed": true,
  "dismissedAt": "2024-02-12T11:46:00Z"
}
```

---

### Health Score

#### 17. Get Health Score
```http
GET /api/v1/accounts/{accountId}/health-score
Authorization: Bearer {token}
Query Params:
  - period: number of days (default: 30)

Response:
{
  "accountId": 123,
  "score": 85,
  "status": "EXCELLENT",
  "factors": {
    "cashFlowTrend": 25,
    "balanceGrowth": 15,
    "inflowRatio": 10,
    "consistency": 18,
    "reserves": 17
  },
  "recommendations": [
    "Continue maintaining positive cash flow",
    "Consider increasing your emergency fund to 6 months of expenses",
    "Your inflow/outflow ratio is excellent - you're saving 29% of income"
  ],
  "calculatedAt": "2024-02-12T10:00:00Z",
  "periodStart": "2024-01-13T00:00:00Z",
  "periodEnd": "2024-02-12T00:00:00Z"
}
```

---

### Export & Reporting

#### 18. Export Transactions (CSV)
```http
GET /api/v1/accounts/{accountId}/export/csv
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date (required)
  - endDate: ISO date (required)
  - includeCategories: boolean (default: true)

Response:
Content-Type: text/csv
Content-Disposition: attachment; filename="transactions_2024-02-12.csv"

Date,Description,Category,Amount,Type,Status
2024-02-10,"Invoice #12345 payment","INVOICE_PAYMENT",5000.00,"INFLOW","COMPLETED"
2024-02-09,"Payroll - John Doe","PAYROLL",-3000.00,"OUTFLOW","COMPLETED"
...
```

#### 19. Generate PDF Report
```http
POST /api/v1/accounts/{accountId}/reports/pdf
Authorization: Bearer {token}

Request:
{
  "startDate": "2024-01-01",
  "endDate": "2024-02-12",
  "sections": ["balance", "cashflow", "categories", "insights"]
}

Response:
{
  "reportId": "rep_abc123",
  "status": "GENERATING",
  "message": "Report is being generated. You'll receive an email when it's ready."
}

// Later, retrieve the report
GET /api/v1/reports/{reportId}
Response:
{
  "reportId": "rep_abc123",
  "status": "READY",
  "downloadUrl": "https://storage.pagga.io/reports/rep_abc123.pdf",
  "expiresAt": "2024-02-19T10:00:00Z"
}
```

---

## Third-Party Integrations

### 1. Plaid Integration

**Purpose**: Connect traditional bank accounts

**Implementation Steps**:

1. **Get Plaid Credentials**
   - Sign up at https://dashboard.plaid.com
   - Get `client_id` and `secret`
   - Store in environment variables

2. **Frontend Flow**
   ```javascript
   // User clicks "Connect Bank Account"
   // Open Plaid Link
   const linkToken = await fetch('/api/v1/plaid/create-link-token');
   const plaidHandler = Plaid.create({
     token: linkToken,
     onSuccess: (public_token, metadata) => {
       // Send public_token to backend
       await fetch('/api/v1/accounts/connect/plaid', {
         method: 'POST',
         body: JSON.stringify({ publicToken: public_token, metadata })
       });
     }
   });
   plaidHandler.open();
   ```

3. **Backend Endpoints**
   ```go
   // POST /api/v1/plaid/create-link-token
   func CreateLinkToken(c *gin.Context) {
     // Call Plaid API to create link token
     linkToken := plaid.CreateLinkToken(userID)
     c.JSON(200, gin.H{"link_token": linkToken})
   }

   // POST /api/v1/accounts/connect/plaid
   func ConnectPlaidAccount(c *gin.Context) {
     // 1. Exchange public_token for access_token
     accessToken := plaid.ExchangePublicToken(publicToken)

     // 2. Get account details
     accounts := plaid.GetAccounts(accessToken)

     // 3. Store in database
     for _, account := range accounts {
       db.CreateAccount(account, accessToken)
     }

     // 4. Fetch initial transactions
     transactions := plaid.GetTransactions(accessToken, 90) // Last 90 days
     db.BulkInsertTransactions(transactions)

     // 5. Create balance snapshot
     db.CreateBalanceSnapshot(account.balance)

     c.JSON(200, accounts)
   }
   ```

4. **Webhook Handling**
   ```go
   // POST /api/v1/plaid/webhook
   func PlaidWebhook(c *gin.Context) {
     var webhook PlaidWebhook
     c.BindJSON(&webhook)

     switch webhook.WebhookType {
     case "TRANSACTIONS":
       if webhook.WebhookCode == "DEFAULT_UPDATE" {
         // New transactions available
         item := db.GetItemByPlaidID(webhook.ItemID)
         transactions := plaid.GetTransactions(item.AccessToken, 1) // Last 1 day
         db.BulkInsertTransactions(transactions)
       }
     case "ITEM":
       if webhook.WebhookCode == "ERROR" {
         // Item needs re-authentication
         db.UpdateAccountSyncStatus(webhook.ItemID, "ERROR")
       }
     }
   }
   ```

5. **Daily Balance Snapshots**
   ```go
   // Cron job: Run daily at 2 AM
   func CaptureDailyBalances() {
     accounts := db.GetAllPlaidAccounts()
     for _, account := range accounts {
       balance := plaid.GetBalance(account.AccessToken, account.PlaidAccountID)
       db.CreateBalanceSnapshot(account.ID, balance, "PLAID")
     }
   }
   ```

### 2. Blockchain Integration (Alchemy)

**Purpose**: Sync crypto wallet balances and transactions

**Implementation Steps**:

1. **Get Alchemy API Key**
   - Sign up at https://dashboard.alchemy.com
   - Create app for Ethereum Mainnet
   - Get API key

2. **Sync Wallet Balance**
   ```go
   func SyncCryptoBalance(accountID int) error {
     account := db.GetAccount(accountID)

     // Get ETH balance
     if account.TokenSymbol == "ETH" {
       balance := alchemy.GetETHBalance(account.WalletAddress)
       db.UpdateAccountBalance(accountID, balance)
       db.CreateBalanceSnapshot(accountID, balance, "BLOCKCHAIN")
     } else {
       // Get ERC-20 token balance
       balance := alchemy.GetTokenBalance(
         account.WalletAddress,
         account.TokenContractAddress,
         account.Decimals,
       )
       db.UpdateAccountBalance(accountID, balance)
       db.CreateBalanceSnapshot(accountID, balance, "BLOCKCHAIN")
     }

     return nil
   }
   ```

3. **Sync Transactions**
   ```go
   func SyncCryptoTransactions(accountID int, fromBlock int64) error {
     account := db.GetAccount(accountID)

     if account.TokenSymbol == "ETH" {
       // Get ETH transactions
       txs := alchemy.GetETHTransactions(account.WalletAddress, fromBlock)
       for _, tx := range txs {
         db.InsertTransaction(Transaction{
           AccountID: accountID,
           Amount: tx.Value,
           TransactionType: determineType(tx, account.WalletAddress),
           TxHash: tx.Hash,
           FromAddress: tx.From,
           ToAddress: tx.To,
           BlockNumber: tx.BlockNumber,
           GasUsed: tx.GasUsed,
           GasPrice: tx.GasPrice,
           TransactionDate: tx.Timestamp,
           Status: "COMPLETED",
         })
       }
     } else {
       // Get ERC-20 token transfers
       transfers := alchemy.GetTokenTransfers(
         account.WalletAddress,
         account.TokenContractAddress,
         fromBlock,
       )
       for _, transfer := range transfers {
         db.InsertTransaction(...)
       }
     }

     return nil
   }

   func determineType(tx Transaction, walletAddress string) string {
     if strings.EqualFold(tx.To, walletAddress) {
       return "INFLOW"
     }
     return "OUTFLOW"
   }
   ```

4. **Real-Time Monitoring (WebSocket)**
   ```go
   func WatchWalletTransactions(accountID int) {
     account := db.GetAccount(accountID)

     // Subscribe to address activity
     alchemy.SubscribeToAddress(account.WalletAddress, func(tx AlchemyTransaction) {
       // New transaction detected
       db.InsertTransaction(parseTransaction(tx, accountID))

       // Update balance
       SyncCryptoBalance(accountID)

       // Generate insight if large transaction
       if tx.Value > 10000 {
         generateInsight(accountID, "Large transaction detected", "WARNING")
       }
     })
   }
   ```

5. **Price Conversion (CoinGecko API)**
   ```go
   func ConvertToUSD(amount float64, currency string) float64 {
     if currency == "USD" {
       return amount
     }

     // Get current price from CoinGecko
     price := coinGecko.GetPrice(currency) // e.g., "ethereum" -> $1700
     return amount * price
   }
   ```

### 3. AI Insights Generation (Claude API)

**Purpose**: Generate personalized financial insights

**Implementation**:

```go
func GenerateInsights(accountID int) {
  account := db.GetAccount(accountID)
  cashFlow := db.GetCashFlowSummary(accountID, 30) // Last 30 days
  transactions := db.GetRecentTransactions(accountID, 30)
  healthScore := calculateHealthScore(accountID)

  // Prepare context for Claude
  prompt := fmt.Sprintf(`
You are a financial advisor analyzing this account:

Account: %s
Current Balance: $%.2f
30-Day Cash Flow:
  - Total Inflows: $%.2f
  - Total Outflows: $%.2f
  - Net Change: $%.2f
Health Score: %d/100

Recent patterns:
%s

Generate 3-5 actionable insights about this account's financial health.
Focus on:
1. Cash flow trends
2. Spending patterns
3. Savings opportunities
4. Risk factors

Format each insight as:
{
  "type": "SUCCESS" | "WARNING" | "INFO",
  "title": "Short title",
  "message": "Detailed message with specific numbers",
  "severity": "LOW" | "MEDIUM" | "HIGH"
}
`, account.Name, account.Balance, cashFlow.TotalInflows, cashFlow.TotalOutflows, cashFlow.NetChange, healthScore, formatTransactionPatterns(transactions))

  // Call Claude API
  response := claude.GenerateInsights(prompt)

  // Parse and store insights
  for _, insight := range response.Insights {
    db.InsertInsight(Insight{
      AccountID: accountID,
      InsightType: insight.Type,
      Title: insight.Title,
      Message: insight.Message,
      Severity: insight.Severity,
      GeneratedBy: "CLAUDE",
      ConfidenceScore: 0.85,
    })
  }
}
```

---

## Background Jobs

### Job Scheduler Setup

Use a cron job scheduler or worker queue (e.g., Asynq, Faktory)

```go
// jobs/scheduler.go
func InitScheduler() {
  scheduler := gocron.NewScheduler(time.UTC)

  // Every 15 minutes: Sync crypto balances
  scheduler.Every(15).Minutes().Do(syncAllCryptoAccounts)

  // Daily at 2 AM: Capture balance snapshots
  scheduler.Every(1).Day().At("02:00").Do(captureDailyBalances)

  // Daily at 3 AM: Update Plaid transactions
  scheduler.Every(1).Day().At("03:00").Do(syncPlaidTransactions)

  // Daily at 4 AM: Calculate cash flow summaries
  scheduler.Every(1).Day().At("04:00").Do(calculateCashFlowSummaries)

  // Daily at 5 AM: Generate AI insights
  scheduler.Every(1).Day().At("05:00").Do(generateDailyInsights)

  // Weekly on Monday at 6 AM: Calculate health scores
  scheduler.Every(1).Week().Monday().At("06:00").Do(calculateWeeklyHealthScores)

  scheduler.StartAsync()
}

func syncAllCryptoAccounts() {
  accounts := db.GetActiveCryptoAccounts()
  for _, account := range accounts {
    SyncCryptoBalance(account.ID)
    SyncCryptoTransactions(account.ID, account.LastSyncedBlock)
  }
}

func captureDailyBalances() {
  accounts := db.GetAllActiveAccounts()
  for _, account := range accounts {
    if account.AccountType == "CRYPTO" {
      SyncCryptoBalance(account.ID)
    } else {
      balance := plaid.GetBalance(account.PlaidAccessToken)
      db.CreateBalanceSnapshot(account.ID, balance, "PLAID")
    }
  }
}

func calculateCashFlowSummaries() {
  accounts := db.GetAllActiveAccounts()
  for _, account := range accounts {
    // Calculate yesterday's summary
    yesterday := time.Now().AddDate(0, 0, -1)
    summary := db.CalculateCashFlow(account.ID, yesterday, yesterday, "DAY")
    db.UpsertCashFlowSummary(summary)

    // Calculate last week's summary
    lastWeek := time.Now().AddDate(0, 0, -7)
    weekSummary := db.CalculateCashFlow(account.ID, lastWeek, yesterday, "WEEK")
    db.UpsertCashFlowSummary(weekSummary)
  }
}

func generateDailyInsights() {
  accounts := db.GetAllActiveAccounts()
  for _, account := range accounts {
    GenerateInsights(account.ID)
  }
}

func calculateWeeklyHealthScores() {
  accounts := db.GetAllActiveAccounts()
  for _, account := range accounts {
    score := CalculateHealthScore(account.ID, 30) // 30-day period
    db.InsertHealthScore(score)
  }
}
```

---

## Health Score Calculation Logic

```go
func CalculateHealthScore(accountID int, periodDays int) HealthScore {
  endDate := time.Now()
  startDate := endDate.AddDate(0, 0, -periodDays)

  account := db.GetAccount(accountID)
  cashFlow := db.GetCashFlowSummary(accountID, periodDays)
  balanceHistory := db.GetBalanceHistory(accountID, startDate, endDate)

  // 1. Cash Flow Trend (-25 to +25)
  cashFlowScore := 0
  if cashFlow.NetChange > 0 {
    cashFlowScore = 25
  } else if cashFlow.NetChange > -1000 {
    cashFlowScore = 10
  } else {
    cashFlowScore = -10
  }

  // 2. Balance Growth (-15 to +15)
  balanceGrowth := balanceHistory[len(balanceHistory)-1].Balance - balanceHistory[0].Balance
  balanceGrowthPercent := (balanceGrowth / balanceHistory[0].Balance) * 100
  balanceScore := 0
  if balanceGrowthPercent > 10 {
    balanceScore = 15
  } else if balanceGrowthPercent > 5 {
    balanceScore = 10
  } else if balanceGrowthPercent > 0 {
    balanceScore = 5
  } else if balanceGrowthPercent > -5 {
    balanceScore = -5
  } else {
    balanceScore = -15
  }

  // 3. Inflow Ratio (-10 to +10)
  inflowRatio := cashFlow.TotalInflows / cashFlow.TotalOutflows
  inflowScore := 0
  if inflowRatio >= 1.5 {
    inflowScore = 10
  } else if inflowRatio >= 1.2 {
    inflowScore = 5
  } else if inflowRatio >= 1.0 {
    inflowScore = 0
  } else {
    inflowScore = -10
  }

  // 4. Consistency (0 to +20)
  volatility := calculateVolatility(balanceHistory)
  consistencyScore := 20 - int(volatility * 2) // Lower volatility = higher score
  if consistencyScore < 0 {
    consistencyScore = 0
  }

  // 5. Reserves (0 to +30)
  avgMonthlyOutflows := (cashFlow.TotalOutflows / float64(periodDays)) * 30
  monthsOfReserves := account.Balance / avgMonthlyOutflows
  reserveScore := 0
  if monthsOfReserves >= 6 {
    reserveScore = 30
  } else if monthsOfReserves >= 3 {
    reserveScore = 20
  } else if monthsOfReserves >= 1 {
    reserveScore = 10
  }

  // Total Score (0-100)
  totalScore := 50 + cashFlowScore + balanceScore + inflowScore + consistencyScore + reserveScore
  if totalScore > 100 {
    totalScore = 100
  }
  if totalScore < 0 {
    totalScore = 0
  }

  // Determine status
  status := "NEEDS_ATTENTION"
  if totalScore >= 80 {
    status = "EXCELLENT"
  } else if totalScore >= 60 {
    status = "GOOD"
  } else if totalScore >= 40 {
    status = "FAIR"
  }

  // Generate recommendations
  recommendations := generateRecommendations(totalScore, cashFlowScore, balanceScore, reserveScore)

  return HealthScore{
    AccountID: accountID,
    Score: totalScore,
    Status: status,
    Factors: HealthScoreFactors{
      CashFlowScore: cashFlowScore,
      BalanceGrowth: balanceScore,
      InflowRatio: inflowScore,
      Consistency: consistencyScore,
      Reserves: reserveScore,
    },
    Recommendations: recommendations,
    CalculatedAt: time.Now(),
    PeriodStart: startDate,
    PeriodEnd: endDate,
  }
}

func calculateVolatility(balances []BalanceSnapshot) float64 {
  if len(balances) < 2 {
    return 0
  }

  // Calculate daily changes
  changes := []float64{}
  for i := 1; i < len(balances); i++ {
    changePercent := math.Abs((balances[i].Balance - balances[i-1].Balance) / balances[i-1].Balance * 100)
    changes = append(changes, changePercent)
  }

  // Calculate standard deviation
  mean := 0.0
  for _, change := range changes {
    mean += change
  }
  mean /= float64(len(changes))

  variance := 0.0
  for _, change := range changes {
    variance += math.Pow(change - mean, 2)
  }
  variance /= float64(len(changes))

  return math.Sqrt(variance)
}

func generateRecommendations(score int, cashFlow int, balance int, reserves int) []string {
  recs := []string{}

  if cashFlow <= 0 {
    recs = append(recs, "Focus on increasing income or reducing expenses to achieve positive cash flow")
  } else {
    recs = append(recs, "Continue maintaining positive cash flow")
  }

  if reserves < 20 {
    recs = append(recs, "Consider building an emergency fund equal to 6 months of expenses")
  }

  if balance < 0 {
    recs = append(recs, "Try to stabilize your account balance by reducing large withdrawals")
  }

  if score >= 80 {
    recs = append(recs, "Your financial health is excellent. Consider investing excess funds for growth")
  }

  return recs
}
```

---

## Testing Strategy

### Unit Tests
- Test each calculation function (health score, cash flow, etc.)
- Test Plaid webhook handling
- Test blockchain transaction parsing

### Integration Tests
- Test full account connection flow (Plaid + DB)
- Test crypto sync (Alchemy + DB)
- Test insight generation (Claude API + DB)

### E2E Tests
- Test complete user journey: Connect account → View dashboard → Export report

### Performance Tests
- Load test: 1000 users, 100K transactions
- Latency test: Dashboard should load in < 2s

---

## Deployment Checklist

### Environment Variables
```bash
# Plaid
PLAID_CLIENT_ID=xxx
PLAID_SECRET=xxx
PLAID_ENVIRONMENT=sandbox # or production

# Alchemy
ALCHEMY_API_KEY=xxx
ALCHEMY_WEBHOOK_SECRET=xxx

# Claude AI
ANTHROPIC_API_KEY=xxx

# Database
DATABASE_URL=postgresql://...

# CoinGecko (for price feeds)
COINGECKO_API_KEY=xxx # Pro plan recommended
```

### Database Migrations
- Run all table creation scripts
- Seed transaction_categories table
- Create database indexes
- Set up partitioning for transactions and balance_snapshots

### Background Jobs
- Deploy scheduler service
- Configure cron jobs
- Set up monitoring/alerting

### API Rate Limits
- Plaid: 30 requests/minute (sandbox), higher in production
- Alchemy: 330 CU/second (Growth plan)
- Claude: 4000 tokens/minute
- CoinGecko: 50 calls/minute (Pro plan)

### Monitoring
- Track API error rates (Plaid, Alchemy failures)
- Monitor sync job success rates
- Alert on > 5% transaction sync failures
- Track dashboard load times

---

## Timeline Estimate

**Total: 8-10 weeks**

| Phase | Duration | Tasks |
|-------|----------|-------|
| Phase 1: Foundation | 2 weeks | Accounts table, Plaid integration, basic API endpoints |
| Phase 2: Transactions | 2 weeks | Transactions table, Plaid webhooks, categorization |
| Phase 3: Crypto Support | 2 weeks | Alchemy integration, blockchain sync, token support |
| Phase 4: Analytics Engine | 2 weeks | Balance snapshots, cash flow, health score, AI insights |
| Phase 5: Export & Polish | 1 week | PDF/CSV export, email reports, bug fixes |
| Testing & Deployment | 1 week | E2E tests, staging deployment, documentation |

---

## Priority Levels

### P0 (Must Have - MVP)
- ✅ Accounts table and CRUD API
- ✅ Plaid integration (connect bank account)
- ✅ Balance history endpoint
- ✅ Transactions list endpoint
- ✅ Basic cash flow summary

### P1 (Should Have - Launch)
- ✅ Crypto wallet connection (Alchemy)
- ✅ Transaction categorization
- ✅ Health score calculation
- ✅ Category breakdown endpoint

### P2 (Nice to Have - Post-Launch)
- AI insights generation
- PDF report export
- Email notifications
- Advanced charts (transaction volume)

### P3 (Future)
- Multi-chain support (Solana, Bitcoin)
- DeFi protocol integration
- Tax reporting
- Forecasting & budgeting

---

## Success Criteria

**Backend is considered "done" when:**

1. ✅ All P0 endpoints are implemented and tested
2. ✅ At least one bank account can be connected via Plaid
3. ✅ At least one crypto wallet (ETH) can be synced
4. ✅ Dashboard loads balance history in < 500ms
5. ✅ Transactions sync successfully within 24 hours (bank) or 15 min (crypto)
6. ✅ Health score calculation returns accurate results
7. ✅ All API endpoints have proper error handling
8. ✅ Database has proper indexes for fast queries
9. ✅ Background jobs run without failures
10. ✅ Frontend can successfully integrate with all endpoints

---

**Document Version**: 1.0
**Last Updated**: 2026-02-12
**Status**: ⚠️ READY FOR BACKEND TEAM
