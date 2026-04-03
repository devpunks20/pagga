# Complete Backend API Endpoints - Pagga Platform

## Overview

This document contains **ALL backend endpoints** needed for the Pagga platform, including:
1. ✅ Existing features (Contracts, Invoices, Notifications, Team)
2. 🆕 Financial Analytics Dashboard (NEW - 19 endpoints)
3. 🆕 Partners & AI Agents Pipeline (NEW - 13 endpoints)

**Total Endpoints**: 64 endpoints across all features

---

## Table of Contents

- [Authentication](#authentication)
- [Templates](#templates)
- [Contracts](#contracts)
- [Companies](#companies)
- [Invoices](#invoices)
- [Notifications](#notifications)
- [Team Management](#team-management)
- [Chat (AI Assistant)](#chat-ai-assistant)
- [🆕 Financial Analytics](#financial-analytics-new)
- [🆕 Partners](#partners-new)
- [🆕 AI Agents](#ai-agents-new)

---

## Base URL

```
Production: https://pagga.io/api/v1
Staging: https://pagga.stage.rpine.xyz/api/v1
Local: http://localhost:8006/api/v1
```

## Authentication

All endpoints require authentication unless otherwise specified.

```http
Authorization: Bearer {access_token}
```

### Get Access Token

```http
POST /api/v1/privy/authenticate

Request:
{
  "linked_account_id": "user@example.com",
  "linked_account_type": "email",
  "privy_user_id": "privy_xxx",
  "privy_wallet_address": "0x..."
}

Response:
{
  "access_token": "eyJhbGc...",
  "refresh_token": "eyJhbGc...",
  "expires_in": 3600,
  "token_type": "Bearer",
  "user": {
    "id": "user_123",
    "email": "user@example.com",
    "privy_user_id": "privy_xxx"
  }
}
```

---

## Templates

### 1. List Templates

```http
GET /api/v1/templates
Authorization: Bearer {token}

Response:
{
  "templates": [
    {
      "id": 1,
      "externalId": "template-nda-001",
      "name": "Non-Disclosure Agreement",
      "title": "Standard NDA",
      "description": "Mutual non-disclosure agreement",
      "category": "NDA",
      "emoji": "🤫",
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 10
}
```

### 2. Get Template Details

```http
GET /api/v1/templates/{templateId}
Authorization: Bearer {token}

Response:
{
  "id": 1,
  "externalId": "template-nda-001",
  "name": "Non-Disclosure Agreement",
  "content": "This agreement...",
  "fields": [
    {
      "name": "company_name",
      "label": "Company Name",
      "type": "text",
      "required": true
    }
  ]
}
```

---

## Contracts

### 3. List Contracts

```http
GET /api/v1/contracts
Authorization: Bearer {token}
Query Params:
  - status: ContractStatus (optional)
  - category: TemplateCategory (optional)

Response:
{
  "contracts": [
    {
      "id": 1,
      "externalId": "contract_abc123",
      "templateId": "template-nda-001",
      "status": "PENDING_SIGNATURE",
      "parties": [...],
      "createdAt": "2024-02-01T10:00:00Z"
    }
  ]
}
```

### 4. Create Contract

```http
POST /api/v1/contracts
Authorization: Bearer {token}

Request:
{
  "templateId": "template-nda-001",
  "parameters": {
    "company_name": "Acme Corp",
    "effective_date": "2024-02-15"
  },
  "parties": [
    {
      "partyId": "user@example.com",
      "roleName": "COMPANY",
      "parameters": {
        "name": "Acme Corp",
        "email": "legal@acme.com"
      }
    }
  ],
  "signatoriesIds": ["user@example.com", "party2@example.com"]
}

Response:
{
  "id": 123,
  "externalId": "contract_xyz789",
  "status": "DRAFT",
  "createdAt": "2024-02-12T12:00:00Z"
}
```

### 5. Get Contract Details

```http
GET /api/v1/contracts/{contractId}
Authorization: Bearer {token}

Response:
{
  "id": 123,
  "externalId": "contract_xyz789",
  "templateId": "template-nda-001",
  "status": "PENDING_SIGNATURE",
  "parties": [...],
  "fileData": {...},
  "fileHash": "sha256:...",
  "createdAt": "2024-02-12T12:00:00Z"
}
```

### 6. Update Contract Status

```http
PATCH /api/v1/contracts/{contractId}/status
Authorization: Bearer {token}

Request:
{
  "status": "SIGNED"
}

Response:
{
  "id": 123,
  "status": "SIGNED",
  "updatedAt": "2024-02-12T13:00:00Z"
}
```

### 7. Sign Contract

```http
POST /api/v1/contracts/{contractId}/sign
Authorization: Bearer {token}

Request:
{
  "fileHash": "sha256:abc123...",
  "signatureData": "data:image/png;base64,..."
}

Response:
{
  "contractId": 123,
  "signatures": {
    "fileHash": "sha256:abc123...",
    "signatures": [
      {
        "userId": "user@example.com",
        "signatureData": "data:image/png;base64,...",
        "signedAt": "2024-02-12T13:30:00Z"
      }
    ]
  }
}
```

### 8. Get Contract Signatures

```http
GET /api/v1/contracts/{contractId}/signatures
Authorization: Bearer {token}

Response:
{
  "contractId": 123,
  "signatures": {
    "fileHash": "sha256:abc123...",
    "signatures": [...]
  }
}
```

### 9. Share Contract (Email)

```http
POST /api/v1/contracts/{contractId}/share
Authorization: Bearer {token}

Request:
{
  "emails": ["user1@example.com", "user2@example.com"],
  "message": "Please review and sign this contract"
}

Response:
{
  "share_token": "share_abc123",
  "share_url": "https://pagga.io/view/share_abc123",
  "expires_at": "2024-03-12T13:00:00Z"
}
```

### 10. Create Public Share Link

```http
POST /api/v1/contracts/{contractId}/share/public
Authorization: Bearer {token}

Response:
{
  "public_share_token": "public_xyz789",
  "public_url": "https://pagga.io/view/public_xyz789"
}
```

---

## Companies

### 11. List Companies

```http
GET /api/v1/companies
Authorization: Bearer {token}

Response:
{
  "companies": [
    {
      "id": 1,
      "externalId": "comp_abc123",
      "name": "Acme Corp",
      "email": "legal@acme.com",
      "createdAt": "2024-01-15T10:00:00Z"
    }
  ],
  "total": 5
}
```

### 12. Create Company

```http
POST /api/v1/companies
Authorization: Bearer {token}

Request:
{
  "name": "Acme Corp",
  "email": "legal@acme.com",
  "address": "123 Main St, San Francisco, CA",
  "taxId": "12-3456789",
  "contactPerson": "John Doe",
  "phone": "+1-555-0100"
}

Response:
{
  "id": 10,
  "externalId": "comp_xyz789",
  "name": "Acme Corp",
  "createdAt": "2024-02-12T14:00:00Z"
}
```

### 13. Update Company

```http
PATCH /api/v1/companies/{companyId}
Authorization: Bearer {token}

Request:
{
  "name": "Acme Corporation",
  "phone": "+1-555-0200"
}

Response:
{
  "id": 10,
  "name": "Acme Corporation",
  "updatedAt": "2024-02-12T14:30:00Z"
}
```

### 14. Delete Company

```http
DELETE /api/v1/companies/{companyId}
Authorization: Bearer {token}

Response:
{
  "message": "Company deleted successfully"
}
```

---

## Invoices

### 15. List Invoices

```http
GET /api/v1/invoices
Authorization: Bearer {token}

Response:
{
  "invoices": [
    {
      "id": 1,
      "externalId": "inv_abc123",
      "invoiceNumber": "INV-2024-001",
      "customerName": "Client Corp",
      "amount": 5000.00,
      "currency": "USD",
      "status": "SENT",
      "dueDate": "2024-03-01",
      "createdAt": "2024-02-01T10:00:00Z"
    }
  ],
  "total": 15
}
```

### 16. Create Invoice

```http
POST /api/v1/invoices
Authorization: Bearer {token}

Request:
{
  "companyId": 1,
  "customerName": "Client Corp",
  "customerEmail": "billing@client.com",
  "amount": 5000.00,
  "currency": "USD",
  "dueDate": "2024-03-01",
  "issueDate": "2024-02-01",
  "items": [
    {
      "description": "Consulting Services",
      "quantity": 10,
      "unit_price": 500.00,
      "amount": 5000.00
    }
  ],
  "notes": "Payment due within 30 days"
}

Response:
{
  "id": 20,
  "externalId": "inv_xyz789",
  "invoiceNumber": "INV-2024-020",
  "status": "DRAFT",
  "createdAt": "2024-02-12T15:00:00Z"
}
```

### 17. Update Invoice Status

```http
PATCH /api/v1/invoices/{invoiceId}/status
Authorization: Bearer {token}

Request:
{
  "status": "PAID"
}

Response:
{
  "id": 20,
  "status": "PAID",
  "paidAt": "2024-02-12T15:30:00Z"
}
```

---

## Notifications

### 18. Get Notifications

```http
GET /api/v1/notifications
Authorization: Bearer {token}

Response:
{
  "notifications": [
    {
      "id": 1,
      "userId": "user@example.com",
      "type": "CONTRACT_SIGNED",
      "title": "Contract Signed",
      "message": "John Doe signed the NDA contract",
      "isRead": false,
      "contractId": "contract_abc123",
      "actionUrl": "/dashboard/legal/contracts/contract_abc123",
      "createdAt": "2024-02-12T10:00:00Z"
    }
  ]
}
```

### 19. Get Notification Summary

```http
GET /api/v1/notifications/summary
Authorization: Bearer {token}

Response:
{
  "total": 25,
  "unread": 8,
  "unreadToday": 3
}
```

### 20. Mark Notification as Read

```http
PATCH /api/v1/notifications/{notificationId}/read
Authorization: Bearer {token}

Response:
{
  "id": 1,
  "isRead": true,
  "updatedAt": "2024-02-12T16:00:00Z"
}
```

---

## Team Management

### 21. List Team Members

```http
GET /api/v1/team
Authorization: Bearer {token}

Response:
{
  "members": [
    {
      "id": 1,
      "externalId": "team_abc123",
      "name": "John Doe",
      "email": "john@company.com",
      "role": "ADMIN",
      "status": "ACTIVE",
      "permissions": {
        "canSignContracts": true,
        "canCreateContracts": true,
        "canInviteMembers": true
      },
      "joinedAt": "2024-01-15T10:00:00Z"
    }
  ],
  "total": 5
}
```

### 22. Invite Team Member

```http
POST /api/v1/team/invite
Authorization: Bearer {token}

Request:
{
  "name": "Jane Smith",
  "email": "jane@company.com",
  "role": "MEMBER",
  "message": "Join our team on Pagga!"
}

Response:
{
  "id": 10,
  "externalId": "team_xyz789",
  "email": "jane@company.com",
  "status": "PENDING",
  "invitedAt": "2024-02-12T16:30:00Z"
}
```

### 23. Update Member Role

```http
PATCH /api/v1/team/{memberId}/role
Authorization: Bearer {token}

Request:
{
  "role": "ADMIN"
}

Response:
{
  "id": 10,
  "role": "ADMIN",
  "updatedAt": "2024-02-12T17:00:00Z"
}
```

### 24. Remove Team Member

```http
DELETE /api/v1/team/{memberId}
Authorization: Bearer {token}

Response:
{
  "message": "Team member removed successfully"
}
```

---

## Chat (AI Assistant)

### 25. Send Message

```http
POST /api/v1/chat/send
Authorization: Bearer {token}

Request:
{
  "message": "Help me create an NDA",
  "conversationHistory": [
    {
      "role": "user",
      "content": "I need to create a contract"
    },
    {
      "role": "assistant",
      "content": "I can help with that. What type of contract?"
    }
  ],
  "context": {
    "contractType": "NDA",
    "companyId": "comp_123"
  }
}

Response:
{
  "content": "I'll help you create an NDA. Let me ask you a few questions...",
  "stopReason": "end_turn",
  "suggestions": [
    "Who are the parties?",
    "What's the confidentiality period?"
  ]
}
```

### 26. Generate Contract Questions

```http
POST /api/v1/chat/questions
Authorization: Bearer {token}

Request:
{
  "contractType": "NDA"
}

Response:
{
  "questions": [
    "Who are the disclosing and receiving parties?",
    "What is the purpose of the agreement?",
    "How long should the confidentiality period last?"
  ]
}
```

---

## Financial Analytics (NEW)

### Account Management

### 27. List Accounts

```http
GET /api/v1/accounts
Authorization: Bearer {token}

Response:
{
  "accounts": [
    {
      "id": 1,
      "externalId": "acc_abc123",
      "name": "Primary Checking",
      "accountType": "CHECKING",
      "currency": "USD",
      "currentBalance": 145230.00,
      "accountNumber": "****4242",
      "institutionName": "Chase Bank",
      "isActive": true,
      "lastSyncedAt": "2024-02-12T10:30:00Z"
    },
    {
      "id": 2,
      "externalId": "acc_eth001",
      "name": "Ethereum Treasury",
      "accountType": "CRYPTO",
      "currency": "ETH",
      "blockchain": "ethereum",
      "currentBalance": 32.5,
      "walletAddress": "0x742d...3a4f",
      "isActive": true
    }
  ],
  "total": 4
}
```

### 28. Get Account Details

```http
GET /api/v1/accounts/{accountId}
Authorization: Bearer {token}

Response:
{
  "id": 1,
  "externalId": "acc_abc123",
  "name": "Primary Checking",
  "accountType": "CHECKING",
  "currency": "USD",
  "currentBalance": 145230.00,
  "availableBalance": 144000.00,
  "accountNumber": "****4242",
  "institutionName": "Chase Bank",
  "lastSyncedAt": "2024-02-12T10:30:00Z",
  "syncStatus": "SYNCED"
}
```

### 29. Connect Bank Account (Plaid)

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
      "id": 10,
      "externalId": "acc_new123",
      "name": "Plaid Checking",
      "accountType": "CHECKING",
      "syncStatus": "SYNCING"
    }
  ]
}
```

### 30. Connect Crypto Wallet

```http
POST /api/v1/accounts/connect/crypto
Authorization: Bearer {token}

Request:
{
  "name": "My Ethereum Wallet",
  "blockchain": "ethereum",
  "walletAddress": "0x742d35Cc6634C0532925a3b844Bc9e3a4f",
  "tokenSymbol": "ETH"
}

Response:
{
  "id": 11,
  "externalId": "acc_crypto456",
  "name": "My Ethereum Wallet",
  "accountType": "CRYPTO",
  "syncStatus": "SYNCING"
}
```

### 31. Refresh Account Data

```http
POST /api/v1/accounts/{accountId}/sync
Authorization: Bearer {token}

Response:
{
  "accountId": 1,
  "syncStatus": "SYNCING",
  "message": "Sync initiated"
}
```

### Balance & Transactions

### 32. Get Balance History

```http
GET /api/v1/accounts/{accountId}/balance-history
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date (optional)
  - endDate: ISO date (optional)
  - granularity: 'hour' | 'day' | 'week' | 'month'

Response:
{
  "accountId": 1,
  "data": [
    {
      "timestamp": "2024-02-01T00:00:00Z",
      "balance": 142000.00,
      "usdValue": 142000.00
    }
  ],
  "summary": {
    "startBalance": 142000.00,
    "endBalance": 145230.00,
    "change": 3230.00,
    "changePercent": 2.28
  }
}
```

### 33. List Transactions

```http
GET /api/v1/accounts/{accountId}/transactions
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date
  - endDate: ISO date
  - type: 'INFLOW' | 'OUTFLOW'
  - category: string
  - limit: number (default: 50)
  - offset: number

Response:
{
  "transactions": [
    {
      "id": 1001,
      "externalId": "tx_abc123",
      "amount": 5000.00,
      "currency": "USD",
      "transactionType": "INFLOW",
      "category": "INVOICE_PAYMENT",
      "merchantName": "Acme Corp",
      "description": "Invoice #12345 payment",
      "status": "COMPLETED",
      "transactionDate": "2024-02-10T14:30:00Z"
    }
  ],
  "pagination": {
    "total": 234,
    "limit": 50,
    "offset": 0
  }
}
```

### 34. Update Transaction Category

```http
PATCH /api/v1/transactions/{transactionId}
Authorization: Bearer {token}

Request:
{
  "category": "PAYROLL",
  "metadata": {
    "notes": "Employee salary"
  }
}

Response:
{
  "id": 1001,
  "category": "PAYROLL",
  "updatedAt": "2024-02-12T11:30:00Z"
}
```

### Analytics

### 35. Get Cash Flow Summary

```http
GET /api/v1/accounts/{accountId}/cash-flow
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date
  - endDate: ISO date
  - periodType: 'day' | 'week' | 'month'

Response:
{
  "accountId": 1,
  "periods": [
    {
      "periodStart": "2024-01-29T00:00:00Z",
      "periodEnd": "2024-02-04T23:59:59Z",
      "totalInflows": 12000.00,
      "totalOutflows": 8500.00,
      "netChange": 3500.00,
      "inflowCount": 5,
      "outflowCount": 12
    }
  ],
  "summary": {
    "totalInflows": 48000.00,
    "totalOutflows": 34000.00,
    "netChange": 14000.00
  }
}
```

### 36. Get Transaction Volume

```http
GET /api/v1/accounts/{accountId}/transaction-volume
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date
  - endDate: ISO date
  - granularity: 'day' | 'week' | 'month'

Response:
{
  "accountId": 1,
  "data": [
    {
      "date": "2024-02-01",
      "incomingCount": 3,
      "outgoingCount": 8,
      "totalCount": 11,
      "incomingVolume": 4000.00,
      "outgoingVolume": 2500.00
    }
  ]
}
```

### 37. Get Category Breakdown

```http
GET /api/v1/accounts/{accountId}/category-breakdown
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date
  - endDate: ISO date
  - type: 'INFLOW' | 'OUTFLOW' | 'ALL'

Response:
{
  "categories": [
    {
      "name": "INVOICE_PAYMENT",
      "displayName": "Invoice Payments",
      "type": "INFLOW",
      "totalAmount": 15000.00,
      "transactionCount": 6,
      "percentage": 31.25,
      "color": "#10b981"
    }
  ]
}
```

### Insights & Health

### 38. Get Insights

```http
GET /api/v1/accounts/{accountId}/insights
Authorization: Bearer {token}
Query Params:
  - type: 'SUCCESS' | 'WARNING' | 'INFO'
  - unreadOnly: boolean

Response:
{
  "insights": [
    {
      "id": 501,
      "externalId": "ins_abc123",
      "insightType": "SUCCESS",
      "category": "CASH_FLOW",
      "title": "Strong Cash Flow",
      "message": "Your balance grew by $3,230 this period",
      "severity": "LOW",
      "isRead": false,
      "createdAt": "2024-02-12T10:00:00Z"
    }
  ],
  "total": 5,
  "unreadCount": 3
}
```

### 39. Mark Insight as Read

```http
POST /api/v1/insights/{insightId}/read
Authorization: Bearer {token}

Response:
{
  "id": 501,
  "isRead": true
}
```

### 40. Get Health Score

```http
GET /api/v1/accounts/{accountId}/health-score
Authorization: Bearer {token}
Query Params:
  - period: number (days, default: 30)

Response:
{
  "accountId": 1,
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
    "Consider increasing emergency fund"
  ],
  "calculatedAt": "2024-02-12T10:00:00Z"
}
```

### Export

### 41. Export Transactions (CSV)

```http
GET /api/v1/accounts/{accountId}/export/csv
Authorization: Bearer {token}
Query Params:
  - startDate: ISO date (required)
  - endDate: ISO date (required)
  - includeCategories: boolean

Response:
Content-Type: text/csv
Content-Disposition: attachment; filename="transactions.csv"

Date,Description,Category,Amount,Type,Status
2024-02-10,"Invoice payment","INVOICE_PAYMENT",5000.00,"INFLOW","COMPLETED"
```

### 42. Generate PDF Report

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
  "message": "Report is being generated"
}
```

### 43. Get Report Status

```http
GET /api/v1/reports/{reportId}
Authorization: Bearer {token}

Response:
{
  "reportId": "rep_abc123",
  "status": "READY",
  "downloadUrl": "https://storage.pagga.io/reports/rep_abc123.pdf",
  "expiresAt": "2024-02-19T10:00:00Z"
}
```

### Plaid Integration

### 44. Create Plaid Link Token

```http
POST /api/v1/plaid/create-link-token
Authorization: Bearer {token}

Response:
{
  "link_token": "link-sandbox-xxx...",
  "expiration": "2024-02-12T12:00:00Z"
}
```

### 45. Plaid Webhook Handler

```http
POST /api/v1/plaid/webhook
Content-Type: application/json

Request:
{
  "webhook_type": "TRANSACTIONS",
  "webhook_code": "DEFAULT_UPDATE",
  "item_id": "item_xxx",
  "new_transactions": 5
}

Response:
{
  "received": true
}
```

---

## Partners (NEW)

### 46. Create Partner (from Questionnaire)

```http
POST /api/v1/partners
Authorization: Bearer {token}

Request:
{
  "legalName": "Acme Corporation",
  "dba": "Acme Labs",
  "industry": "Technology",
  "businessType": "LLC",
  "website": "https://acme.com",
  "country": "United States",
  "isWeb3Native": true,
  "blockchains": ["Ethereum", "Polygon"],
  "acceptsCrypto": true,
  "primaryWallet": "0x742d35Cc6634C0532925a3b844Bc9e...",
  "companySize": "11-50",
  "primaryGoal": "Automate legal operations",
  "challenges": ["Contract management", "Invoice processing"],
  "desiredAgents": ["Contract Generator", "Invoice Automation"],
  "primaryContactName": "John Smith",
  "primaryContactEmail": "john@acme.com",
  "primaryContactRole": "CEO/Founder",
  "profileCompletionMethod": "questionnaire",
  "profileData": {}
}

Response:
{
  "id": 1,
  "externalId": "ptr_abc123",
  "legalName": "Acme Corporation",
  "status": "active",
  "createdAt": "2024-02-12T12:00:00Z"
}
```

### 47. Create Partner (from File Upload)

```http
POST /api/v1/partners/import
Authorization: Bearer {token}
Content-Type: multipart/form-data

Request:
{
  "file": [binary .json or .csv file]
}

Response:
{
  "id": 2,
  "externalId": "ptr_def456",
  "legalName": "Beta Inc",
  "status": "active",
  "profileCompletionMethod": "upload",
  "warnings": [
    "Missing field: industry",
    "Missing field: primaryContactRole"
  ]
}
```

### 48. List Partners

```http
GET /api/v1/partners
Authorization: Bearer {token}
Query Params:
  - industry: string
  - businessType: string
  - isWeb3Native: boolean
  - status: 'active' | 'inactive'
  - limit: number
  - offset: number

Response:
{
  "partners": [
    {
      "id": 1,
      "externalId": "ptr_abc123",
      "legalName": "Acme Corporation",
      "industry": "Technology",
      "status": "active",
      "connectedAgentsCount": 3,
      "createdAt": "2024-02-12T12:00:00Z"
    }
  ],
  "pagination": {
    "total": 25,
    "limit": 50,
    "offset": 0
  }
}
```

### 49. Get Partner Details

```http
GET /api/v1/partners/{partnerId}
Authorization: Bearer {token}

Response:
{
  "id": 1,
  "externalId": "ptr_abc123",
  "legalName": "Acme Corporation",
  "dba": "Acme Labs",
  "industry": "Technology",
  "businessType": "LLC",
  "isWeb3Native": true,
  "blockchains": ["Ethereum", "Polygon"],
  "primaryGoal": "Automate legal operations",
  "primaryContactName": "John Smith",
  "primaryContactEmail": "john@acme.com",
  "connectedAgents": [
    {
      "agentId": 1,
      "agentName": "Contract Generator",
      "status": "active",
      "tasksCompleted": 45,
      "connectedAt": "2024-02-12T12:30:00Z"
    }
  ]
}
```

### 50. Update Partner

```http
PATCH /api/v1/partners/{partnerId}
Authorization: Bearer {token}

Request:
{
  "industry": "FinTech",
  "companySize": "51-200"
}

Response:
{
  "id": 1,
  "industry": "FinTech",
  "updatedAt": "2024-02-12T13:00:00Z"
}
```

---

## AI Agents (NEW)

### 51. List Available Agents

```http
GET /api/v1/agents
Authorization: Bearer {token}
Query Params:
  - category: 'Legal' | 'Financial' | 'Operations'
  - status: 'active' | 'beta' | 'coming-soon'
  - pricingModel: 'free' | 'usage' | 'subscription'

Response:
{
  "agents": [
    {
      "id": 1,
      "externalId": "agt_contract_gen",
      "name": "Contract Generator",
      "slug": "contract-generator",
      "description": "Automatically generates legal contracts...",
      "category": "Legal",
      "icon": "FileText",
      "capabilities": [
        "Generate contracts from templates",
        "Custom clause suggestions"
      ],
      "pricing": {
        "model": "usage",
        "amount": 5.00,
        "currency": "USD",
        "unit": "per contract"
      },
      "stats": {
        "partners": 1243,
        "tasksCompleted": 15678,
        "avgSavings": "8 hours/week",
        "uptime": "99.9%"
      },
      "status": "active"
    }
  ],
  "total": 9
}
```

### 52. Get Agent Details

```http
GET /api/v1/agents/{agentId}
Authorization: Bearer {token}

Response:
{
  "id": 1,
  "externalId": "agt_contract_gen",
  "name": "Contract Generator",
  "description": "...",
  "capabilities": [...],
  "pricing": {...},
  "stats": {...},
  "configSchema": {
    "type": "object",
    "properties": {
      "autoGenerate": {
        "type": "boolean",
        "description": "Auto-generate contracts"
      }
    }
  },
  "defaultConfig": {
    "autoGenerate": false
  }
}
```

### 53. Connect Agent to Partner

```http
POST /api/v1/partners/{partnerId}/agents
Authorization: Bearer {token}

Request:
{
  "agentId": 1,
  "config": {
    "autoGenerate": true,
    "defaultTemplate": "template-nda-001"
  },
  "triggers": [
    {
      "event": "invoice.created",
      "condition": "amount > 1000"
    }
  ],
  "constraints": {
    "maxCostPerDay": 100,
    "maxTasksPerHour": 10
  }
}

Response:
{
  "id": 501,
  "externalId": "pag_abc123",
  "partnerId": 1,
  "agentId": 1,
  "status": "active",
  "connectedAt": "2024-02-12T14:00:00Z"
}
```

### 54. Disconnect Agent

```http
DELETE /api/v1/partners/{partnerId}/agents/{agentId}
Authorization: Bearer {token}

Response:
{
  "message": "Agent disconnected successfully",
  "disconnectedAt": "2024-02-12T15:00:00Z"
}
```

### 55. Update Agent Configuration

```http
PATCH /api/v1/partners/{partnerId}/agents/{agentId}
Authorization: Bearer {token}

Request:
{
  "config": {
    "autoGenerate": false
  },
  "status": "paused"
}

Response:
{
  "id": 501,
  "config": {...},
  "status": "paused",
  "updatedAt": "2024-02-12T15:30:00Z"
}
```

### 56. List Partner's Connected Agents

```http
GET /api/v1/partners/{partnerId}/agents
Authorization: Bearer {token}

Response:
{
  "agents": [
    {
      "id": 501,
      "agentId": 1,
      "agentName": "Contract Generator",
      "agentCategory": "Legal",
      "status": "active",
      "tasksCompleted": 45,
      "tasksFailed": 2,
      "totalSavings": "$720",
      "totalCost": "$225",
      "lastRunAt": "2024-02-12T14:30:00Z",
      "connectedAt": "2024-02-12T14:00:00Z"
    }
  ],
  "total": 3
}
```

### 57. Get Agent Tasks History

```http
GET /api/v1/partners/{partnerId}/agents/{agentId}/tasks
Authorization: Bearer {token}
Query Params:
  - status: 'completed' | 'failed' | 'pending'
  - startDate: ISO date
  - endDate: ISO date
  - limit: number

Response:
{
  "tasks": [
    {
      "id": 1001,
      "externalId": "tsk_abc123",
      "taskType": "generate_contract",
      "status": "completed",
      "taskInput": {
        "templateId": "template-nda-001",
        "parties": [...]
      },
      "taskOutput": {
        "contractId": 456,
        "contractUrl": "https://..."
      },
      "startedAt": "2024-02-12T14:35:00Z",
      "completedAt": "2024-02-12T14:35:05Z",
      "durationMs": 5000,
      "costAmount": 5.00
    }
  ],
  "pagination": {
    "total": 45,
    "limit": 50,
    "offset": 0
  }
}
```

### 58. Trigger Agent Manually

```http
POST /api/v1/partners/{partnerId}/agents/{agentId}/trigger
Authorization: Bearer {token}

Request:
{
  "taskType": "generate_contract",
  "input": {
    "templateId": "template-nda-001",
    "parties": [
      {
        "name": "Acme Corp",
        "email": "legal@acme.com",
        "role": "COMPANY"
      }
    ],
    "parameters": {
      "effectiveDate": "2024-02-15",
      "duration": "2 years"
    }
  }
}

Response:
{
  "taskId": 1002,
  "externalId": "tsk_def456",
  "status": "pending",
  "message": "Task queued",
  "estimatedCompletionAt": "2024-02-12T15:05:00Z"
}
```

---

## Summary

### Endpoint Count by Category

| Category | Endpoints | Status |
|----------|-----------|--------|
| Authentication | 1 | ✅ Existing |
| Templates | 2 | ✅ Existing |
| Contracts | 8 | ✅ Existing |
| Companies | 4 | ✅ Existing |
| Invoices | 3 | ✅ Existing |
| Notifications | 3 | ✅ Existing |
| Team | 4 | ✅ Existing |
| Chat | 2 | ✅ Existing |
| **Financial Analytics** | **19** | **🆕 NEW** |
| **Partners** | **5** | **🆕 NEW** |
| **AI Agents** | **8** | **🆕 NEW** |
| **TOTAL** | **59** | |

### Priority Implementation Order

**Phase 1: Partners (1-2 weeks)**
- Endpoints 46-50: Partners CRUD + file upload

**Phase 2: AI Agents (1-2 weeks)**
- Endpoints 51-58: Agents marketplace + connections

**Phase 3: Financial Analytics (3-4 weeks)**
- Endpoints 27-45: Accounts, transactions, analytics

**Total Timeline**: 5-8 weeks for all new features

---

## Notes for Backend Team

### File Upload Handling (Endpoint 47)

**Supported formats**: `.json`, `.csv`

**Field mapping logic**:
```go
// Map common variations
legalName := getString(data, "legalName", "companyName", "name")
taxId := getString(data, "taxId", "ein", "taxNumber")
email := getString(data, "contactEmail", "email", "primaryEmail")
```

**Return warnings** for missing required fields.

### Agent Execution

**Background jobs needed**:
- Process pending agent tasks (every 5 min)
- Update agent statistics (hourly)
- Generate reports (daily)

**Agent providers**:
- Internal agents (Contract Generator, etc.) call existing Pagga APIs
- External agents call third-party APIs with auth tokens

### Plaid Integration

**Webhook URL**: `https://pagga.io/api/v1/plaid/webhook`

**Required for**: Bank account syncing, real-time transaction updates

### Security Considerations

1. **Encrypt sensitive data**: Account numbers, routing numbers, tax IDs
2. **Rate limiting**: Apply to all endpoints (100 req/min per user)
3. **Webhook signatures**: Verify Plaid webhook signatures
4. **File upload limits**: Max 10 MB for partner imports
5. **CORS**: Allow only `https://pagga.io` and `http://localhost:3000` (dev)

---

**Document Version**: 1.0
**Last Updated**: 2026-02-12
**Status**: ✅ READY FOR IMPLEMENTATION
