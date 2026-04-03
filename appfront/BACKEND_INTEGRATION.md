# Pagga Backend Integration Guide

**Date**: February 6, 2026
**Status**: ✅ Integration Complete

---

## 📋 Overview

The Pagga frontend has been successfully integrated with the Go backend API. This document provides a complete guide to using the API, authentication, and available services.

**Backend API URL**: `https://pagga.stage.rpine.xyz/api/v1`
**Swagger Documentation**: `https://pagga.stage.rpine.xyz/api/v1/swagger/index.html`

---

## 🎯 What's Been Implemented

### ✅ Completed Tasks

1. **API Client Layer** - Base HTTP client with automatic token refresh
2. **TypeScript Types** - Complete type definitions matching backend schema
3. **Service Layer** - Auth, Templates, and Contracts services
4. **Privy Authentication** - Web3 auth integration (email, OAuth, wallet)
5. **Environment Configuration** - Backend API URL and Privy setup
6. **Next.js Configuration** - Disabled static export to enable API calls

---

## 🗂️ Project Structure

```
/Users/eugene/Desktop/stage.pagga.io/
├── api-spec/
│   └── openapi.yaml              # OpenAPI 3.0 spec for future endpoints
├── types/
│   └── api.ts                    # TypeScript types from backend Swagger
├── lib/api/
│   ├── client.ts                 # Base API client with auth
│   ├── auth.ts                   # Authentication service
│   ├── templates.ts              # Templates service
│   ├── contracts.ts              # Contracts service
│   └── index.ts                  # Main export
├── components/
│   ├── providers/
│   │   └── PrivyProvider.tsx     # Privy authentication provider
│   └── auth/
│       ├── LoginButton.tsx       # Login button component
│       └── UserMenu.tsx          # User menu with logout
├── hooks/
│   └── useAuth.ts                # Custom authentication hook
└── .env.local                    # Environment variables
```

---

## 🔐 Authentication Setup

### Step 1: Get Privy App ID

1. Go to [https://dashboard.privy.io](https://dashboard.privy.io)
2. Create a new app or use existing app
3. Copy your **App ID** from the dashboard
4. Update `.env.local`:

```bash
NEXT_PUBLIC_PRIVY_APP_ID=your-actual-privy-app-id
```

### Step 2: Authentication Flow

The authentication system uses **Privy** for frontend auth and communicates with your Go backend:

```
User → Privy Login (email/wallet/OAuth)
     → Frontend gets Privy token
     → POST /privy/authenticate with Privy token
     → Backend returns JWT tokens
     → Frontend stores tokens and makes authenticated requests
```

### Step 3: Using Authentication in Components

```tsx
import { useAuth } from '@/hooks/useAuth';
import { LoginButton } from '@/components/auth/LoginButton';
import { UserMenu } from '@/components/auth/UserMenu';

export default function MyPage() {
  const { isAuthenticated, user, backendUser, logout } = useAuth();

  if (!isAuthenticated) {
    return <LoginButton />;
  }

  return (
    <div>
      <UserMenu />
      <h1>Welcome, {backendUser?.email}</h1>
    </div>
  );
}
```

---

## 🚀 Using the API Services

### Authentication Service

```tsx
import { authService } from '@/lib/api';

// Authenticate with Privy token
const response = await authService.authenticateWithPrivy({
  privy_token: 'token_from_privy',
  provider_type: 'email',
  email: 'user@example.com',
});

// Refresh token
await authService.refreshToken({ refresh_token: 'refresh_token' });

// Logout
authService.logout();

// Check if authenticated
const isAuth = authService.isAuthenticated();
```

### Templates Service

```tsx
import { templatesService } from '@/lib/api';

// Get all templates
const { templates, total } = await templatesService.getTemplates();

// Get template by ID
const template = await templatesService.getTemplateById('template_id');

// Create template
const newTemplate = await templatesService.createTemplate({
  name: 'SAFE Agreement',
  description: 'Simple Agreement for Future Equity',
  category: 'SAFE',
  content: '<p>Template content...</p>',
  fields: [
    {
      name: 'purchase_amount',
      label: 'Purchase Amount',
      type: 'number',
      required: true,
    },
  ],
});

// Update template
await templatesService.updateTemplate('template_id', {
  name: 'Updated SAFE Agreement',
});

// Delete template
await templatesService.deleteTemplate('template_id');

// Get templates by category
const safeTemplates = await templatesService.getTemplatesByCategory('SAFE');

// Search templates
const results = await templatesService.searchTemplates('employment');
```

### Contracts Service

```tsx
import { contractsService } from '@/lib/api';

// Get all contracts
const contracts = await contractsService.getContracts();

// Get contract by ID
const contract = await contractsService.getContractById('contract_id');

// Create contract
const newContract = await contractsService.createContract({
  template_id: 'template_id',
  title: 'Employment Agreement - John Doe',
  contract_type: 'EMPLOYMENT',
  parties: [
    {
      role: 'COMPANY',
      name: 'Acme Inc.',
      email: 'legal@acme.com',
    },
    {
      role: 'EMPLOYEE',
      name: 'John Doe',
      email: 'john@example.com',
      signature_order: 1,
    },
  ],
  jurisdiction: 'Delaware',
  metadata: {
    salary: 150000,
    start_date: '2026-03-01',
  },
});

// Sign contract
await contractsService.signContract('contract_id', {
  signature_type: 'TYPED',
  signature_data: 'John Doe',
  signer_email: 'john@example.com',
  consent: true,
});

// Get contract signatures
const signatures = await contractsService.getContractSignatures('contract_id');

// Share contract
const shareResponse = await contractsService.shareContract('contract_id', {
  emails: ['recipient@example.com'],
  message: 'Please review and sign this contract',
  role: 'COUNTERPARTY',
});

// Create public share link
const publicShare = await contractsService.createPublicShare('contract_id');

// Search contracts
const results = await contractsService.searchContracts({
  q: 'employment',
  status: 'PENDING_SIGNATURE',
  dateFrom: '2026-01-01',
  dateTo: '2026-12-31',
});

// Get contracts by status
const pendingContracts = await contractsService.getContractsByStatus('PENDING_SIGNATURE');

// Get pending contracts
const pending = await contractsService.getPendingContracts();

// Get contract statistics
const stats = await contractsService.getContractStatistics();
// Returns: { total, byStatus, byType }

// Get contracts expiring soon
const expiring = await contractsService.getContractsExpiringSoon(7); // 7 days

// Get signing progress
const progress = await contractsService.getSigningProgress('contract_id');
// Returns: { signed: 2, total: 3, percentage: 66.67 }
```

---

## 🔧 Error Handling

The API client automatically handles common errors:

```tsx
import { contractsService } from '@/lib/api';

try {
  const contract = await contractsService.getContractById('invalid_id');
} catch (error: any) {
  console.error('API Error:', {
    message: error.message,
    status: error.status,
    code: error.code,
    details: error.details,
  });

  // Handle specific errors
  if (error.status === 401) {
    // Redirect to login or refresh token
  } else if (error.status === 404) {
    // Show not found message
  } else {
    // Show generic error
  }
}
```

---

## 📊 Available API Endpoints

### Auth Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/privy/authenticate` | Authenticate with Privy token |
| POST | `/auth/refresh` | Refresh access token |

### Templates Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/templates` | List all templates |
| POST | `/templates` | Create new template |
| GET | `/templates/{id}` | Get template by ID |
| PUT | `/templates/{id}` | Update template |
| DELETE | `/templates/{id}` | Delete template |

### Contracts Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/contracts` | List all contracts |
| POST | `/contracts` | Create new contract |
| GET | `/contracts/{id}` | Get contract by ID |
| PUT | `/contracts/{id}` | Update contract |
| DELETE | `/contracts/{id}` | Delete contract |
| POST | `/contracts/{id}/sign` | Sign contract |
| GET | `/contracts/{id}/signatures` | Get signatures |
| PUT | `/contracts/{id}/status` | Update status |
| POST | `/contracts/{id}/share` | Share contract |
| POST | `/contracts/{id}/public-share` | Create public link |
| GET | `/contracts/public/{token}` | View public contract |
| GET | `/contracts/search` | Search contracts |
| GET | `/contracts/by-status` | Filter by status |
| GET | `/contracts/by-category` | Filter by category |
| GET | `/contracts/pending` | Get pending contracts |
| GET | `/contracts/template/{id}` | Get contracts by template |

---

## 🎨 UI Components

### LoginButton

```tsx
import { LoginButton } from '@/components/auth/LoginButton';

<LoginButton variant="primary" size="md" showIcon={true} />
```

**Props:**
- `variant`: 'primary' | 'secondary' | 'ghost'
- `size`: 'sm' | 'md' | 'lg'
- `showIcon`: boolean
- `className`: string

### UserMenu

```tsx
import { UserMenu } from '@/components/auth/UserMenu';

<UserMenu />
```

Shows user avatar, email/wallet, and logout button.

---

## 🔐 Token Management

The API client automatically handles token refresh:

1. **Access token expires** → Client intercepts 401 error
2. **Refresh token sent** → POST `/auth/refresh`
3. **New tokens received** → Stored in localStorage
4. **Original request retried** → With new access token

If refresh fails, user is redirected to login.

---

## 🧪 Testing the Integration

### 1. Start the development server

```bash
npm run dev
```

### 2. Test authentication

1. Click the "Sign In" button
2. Choose email, wallet, or OAuth provider
3. Complete authentication
4. Check browser console for backend authentication logs

### 3. Test API calls

```tsx
// In any page/component
import { templatesService, contractsService } from '@/lib/api';

useEffect(() => {
  async function loadData() {
    try {
      const templates = await templatesService.getTemplates();
      console.log('Templates:', templates);

      const contracts = await contractsService.getContracts();
      console.log('Contracts:', contracts);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }

  loadData();
}, []);
```

---

## 📝 TypeScript Types

All API types are available:

```tsx
import type {
  Template,
  Contract,
  Party,
  SignatureData,
  User,
  ContractStatus,
  TemplateCategory,
} from '@/lib/api';

// Use in components
const handleCreateContract = async (parties: Party[]) => {
  const contract: Contract = await contractsService.createContract({
    title: 'New Agreement',
    contract_type: 'NDA',
    parties,
  });
};
```

---

## 🚧 Still Needed (Per Roadmap)

These endpoints are not yet implemented in the backend:

- ❌ **Company Registration** (Delaware & Wyoming incorporation)
- ❌ **Cap Table Management** (ownership tracking, SAFEs, dilution)
- ❌ **Invoicing** (crypto + fiat payments)

OpenAPI spec for these endpoints is available in `/api-spec/openapi.yaml` for future implementation.

---

## 🐛 Troubleshooting

### Authentication not working

1. Check that `NEXT_PUBLIC_PRIVY_APP_ID` is set in `.env.local`
2. Verify Privy dashboard configuration
3. Check browser console for errors
4. Ensure backend API is accessible

### API calls failing

1. Check network tab in browser DevTools
2. Verify backend URL: `https://pagga.stage.rpine.xyz/api/v1`
3. Check if access token is present in request headers
4. Try refreshing the page to get new tokens

### CORS errors

1. Ensure backend has CORS enabled for frontend domain
2. Check backend CORS configuration
3. Verify `Access-Control-Allow-Origin` headers

---

## 📚 Resources

- **Swagger API Docs**: https://pagga.stage.rpine.xyz/api/v1/swagger/index.html
- **Privy Documentation**: https://docs.privy.io
- **Next.js Documentation**: https://nextjs.org/docs

---

## 🎉 Next Steps

1. **Get Privy App ID** from https://dashboard.privy.io
2. **Update `.env.local`** with your Privy App ID
3. **Test authentication** by clicking "Sign In"
4. **Start building features** using the API services
5. **Implement registration/cap table/invoicing** when backend endpoints are ready

---

**Questions?** Check the Swagger docs or review the service implementations in `/lib/api/`.

Happy coding! 🚀
