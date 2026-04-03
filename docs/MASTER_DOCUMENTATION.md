# Pagga Platform - Master Documentation

**Last Updated:** February 13, 2026
**Status:** ✅ Frontend Polish Complete | Backend Integration Ready

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Current Status](#current-status)
4. [Frontend Implementation](#frontend-implementation)
5. [Backend API Endpoints](#backend-api-endpoints)
6. [LocalStorage System](#localstorage-system)
7. [UI Components](#ui-components)
8. [Deployment](#deployment)
9. [Next Steps](#next-steps)

---

## Project Overview

Pagga is an AI-powered legal-tech and financial management platform designed for Web3-native companies. The platform combines smart contract generation, invoice management, company management, and financial analytics in a single unified interface.

### Key Features

- **AI-Powered Contracts**: Generate legal agreements using Claude AI with intelligent templates
- **Invoice Management**: Create, track, and manage invoices with automatic calculations
- **Company & Partners Management**: Comprehensive CRM with Web3 support
- **Financial Analytics**: Track revenue, expenses, and cash flow
- **Multi-Signature Workflows**: Support for complex approval processes
- **LocalStorage Data Management**: Import/export company and partner data via JSON

### Tech Stack

**Frontend:**
- Next.js 16.0.7 (App Router)
- TypeScript
- Tailwind CSS
- Framer Motion
- React 19

**Backend:**
- Go (Golang) with Gin framework
- PostgreSQL + GORM
- Docker Compose
- Claude API integration

**Deployment:**
- Staging: pagga.stage.rpine.xyz
- Frontend Port: 3000
- Backend Port: 8006
- Database Port: 5436

---

## Architecture

### Project Structure

```
/pagga
├── appfront/                    # Next.js Frontend
│   ├── app/                     # App Router pages
│   │   ├── dashboard/           # Main dashboard area
│   │   │   ├── page.tsx        # Overview with stats & data visualization
│   │   │   ├── company/        # Company profile management
│   │   │   ├── partners/       # Partners CRM
│   │   │   ├── legal/          # Contract management
│   │   │   ├── billing/        # Invoices & reimbursements
│   │   │   ├── team/           # Team management
│   │   │   ├── notifications/  # Notification center
│   │   │   └── chat/           # AI assistant
│   │   ├── login/              # Authentication
│   │   └── signup/             # User registration
│   ├── components/             # Reusable components
│   │   ├── ui/                 # Base UI components
│   │   ├── dashboard/          # Dashboard-specific components
│   │   ├── company/            # Company components
│   │   └── ...
│   └── lib/                    # Utilities
│       ├── api/                # API client functions
│       ├── storage.ts          # LocalStorage management
│       └── utils.ts            # Helper functions
│
└── pagga_backend/              # Go Backend
    ├── app/
    │   ├── cmd/main/           # Entry point
    │   ├── internal/
    │   │   ├── controller/     # HTTP handlers
    │   │   ├── services/       # Business logic
    │   │   ├── models/         # Data models
    │   │   └── storage/        # Database repositories
    │   └── pkg/                # Shared packages
    └── docker-compose.yml      # Container orchestration
```

### Design System

**Colors:**
- Primary Background: `#0A0B1A` (Navy)
- Elevated Background: `#14152E`
- Tertiary Background: `#1A1B3A`
- Accent Purple: `#8B5CF6`
- Accent Cyan: `#06B6D4`
- Success: `#10B981`
- Warning: `#F59E0B`
- Error: `#EF4444`

**Typography:**
- Font Family: Inter (system fallback)
- Heading Scale: 4xl → 3xl → 2xl → xl → lg
- Body: base (16px)
- Small: sm (14px), xs (12px)

**Spacing:**
- Base unit: 4px (0.25rem)
- Common gaps: 3 (12px), 4 (16px), 6 (24px), 8 (32px)

---

## Current Status

### ✅ Completed (February 13, 2026)

#### UI Polish & Enhancement
- **Loading States**: Added spinners and loading feedback across all pages
- **Smooth Animations**: Implemented fade-in, scale, and slide transitions
- **Hover Effects**: Enhanced all clickable elements with hover states
- **Empty States**: Polished empty state messaging with actionable CTAs
- **Responsive Design**: Optimized for mobile, tablet, and desktop
- **Consistent Spacing**: Standardized padding, margins, and gaps
- **Typography**: Improved hierarchy and readability

#### Dashboard Features
- Real-time data visualization with charts
- Stats cards with trend indicators
- Company profile display with badges
- Partners widget with status indicators
- DataManager for JSON import/export
- Quick action buttons

#### Pages Implemented
1. Dashboard Overview (`/dashboard`)
2. Company Profile (`/dashboard/company`)
3. Partners List & Detail (`/dashboard/partners`)
4. Partner Creation (`/dashboard/partners/create`)
5. Legal Contracts (`/dashboard/legal`)
6. Contract Creation (`/dashboard/legal/create`)
7. Contract Detail (`/dashboard/legal/contracts/[id]`)
8. Billing & Reimbursements (`/dashboard/billing/reimbursements`)
9. Team Management (`/dashboard/team`)
10. Notifications (`/dashboard/notifications`)
11. AI Chat Assistant (`/dashboard/chat`)

#### localStorage System
- Complete CRUD operations for Company Profile
- Complete CRUD operations for Partners
- JSON import/export functionality
- Auto-ID generation with timestamps
- Type-safe interfaces

### 🔄 In Progress

- Backend API integration preparation
- Error boundary implementation
- Form validation enhancements

---

## Frontend Implementation

### Key Features

#### 1. Dashboard Overview
**File:** `/app/dashboard/page.tsx`

Features:
- Welcome section with user greeting
- Quick action buttons (Send Money, Transfer, Deposit, Request, New Invoice)
- Stats cards showing Total Balance, Revenue, Expenses, Outstanding Invoices
- Balance chart (line graph) showing last 30 days
- Accounts widget with account balances
- Corporate card display with spending limits
- Recent transactions
- Company Profile card with localStorage integration
- Partners widget showing top 3 partners
- DataManager floating panel for JSON import/export

Enhancements:
- Loading state with spinner
- Smooth fade-in animations
- Hover effects on all buttons and cards
- Scale transitions on interactive elements
- Staggered animations for list items

#### 2. Company Profile
**File:** `/app/dashboard/company/page.tsx`

Features:
- Company overview with logo, legal name, industry, business type
- Multi-entity structure display
- Leadership team section
- Licenses & certifications
- ProfileBuilder for guided setup or file upload
- localStorage persistence

Enhancements:
- Progress bar showing profile completion percentage
- Import/Update Profile functionality
- Edit profile with validation

#### 3. Partners Management
**File:** `/app/dashboard/partners/page.tsx`

Features:
- Partners list with search and filter
- Stats cards (Total, Active, Pending, Web3 Native)
- Partner cards with company info, blockchain badges, status
- Edit/Delete actions
- Import partners functionality
- Web3-native indicators

Enhancements:
- Real-time search
- Status filtering
- Hover effects with border highlights
- Smooth transitions
- Empty state with CTA

**Create Partner:**
**File:** `/app/dashboard/partners/create/page.tsx`

Features:
- Multi-step questionnaire
- JSON paste functionality
- File upload (JSON/CSV)
- Field mapping for different JSON formats
- Auto-populate from companies
- localStorage integration

#### 4. DataManager Component
**File:** `/components/dashboard/DataManager.tsx`

Features:
- Floating panel in bottom-right corner
- Import JSON data (company + partners)
- Export all data to JSON
- Clear all data functionality
- Example JSON format display
- Real-time success/error feedback
- Auto-refresh dashboard after import

Usage:
```json
{
  "company": {
    "legalName": "Acme Corporation",
    "businessType": "LLC",
    "industry": "Technology",
    "country": "United States"
  },
  "partners": [
    {
      "legalName": "Partner Company A",
      "industry": "Finance",
      "isWeb3Native": true,
      "acceptsCrypto": true,
      "blockchains": ["Ethereum", "Polygon"]
    }
  ]
}
```

---

## Backend API Endpoints

### Base URL
```
Production: https://pagga.io/api/v1
Staging: https://pagga.stage.rpine.xyz/api/v1
Local: http://localhost:8006/api/v1
```

### Authentication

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
  "user": {
    "id": "user_123",
    "email": "user@example.com"
  }
}
```

### Core Endpoints (Total: 64 endpoints)

#### Templates (3 endpoints)
- `GET /api/v1/templates` - List all templates
- `GET /api/v1/templates/:id` - Get template details
- `POST /api/v1/templates` - Create custom template

#### Contracts (8 endpoints)
- `GET /api/v1/contracts` - List contracts
- `POST /api/v1/contracts` - Create contract
- `GET /api/v1/contracts/:id` - Get contract details
- `PUT /api/v1/contracts/:id` - Update contract
- `DELETE /api/v1/contracts/:id` - Delete contract
- `POST /api/v1/contracts/:id/sign` - Sign contract
- `POST /api/v1/contracts/:id/share` - Share contract
- `GET /api/v1/contracts/share/:token` - View shared contract

#### Companies (6 endpoints)
- `GET /api/v1/companies` - List companies
- `POST /api/v1/companies` - Create company
- `GET /api/v1/companies/:id` - Get company details
- `PUT /api/v1/companies/:id` - Update company
- `DELETE /api/v1/companies/:id` - Delete company
- `GET /api/v1/companies/:id/contracts` - Get company contracts

#### Invoices (8 endpoints)
- `GET /api/v1/invoices` - List invoices
- `POST /api/v1/invoices` - Create invoice
- `GET /api/v1/invoices/:id` - Get invoice details
- `PUT /api/v1/invoices/:id` - Update invoice
- `DELETE /api/v1/invoices/:id` - Delete invoice
- `POST /api/v1/invoices/:id/send` - Send invoice email
- `GET /api/v1/invoices/:id/download` - Download invoice PDF
- `POST /api/v1/invoices/:id/pay` - Mark as paid

#### Notifications (4 endpoints)
- `GET /api/v1/notifications` - List notifications
- `GET /api/v1/notifications/summary` - Get unread count
- `PUT /api/v1/notifications/:id/read` - Mark as read
- `POST /api/v1/notifications/mark-all-read` - Mark all as read

#### Team Management (4 endpoints)
- `GET /api/v1/team` - List team members
- `POST /api/v1/team/invite` - Invite team member
- `PUT /api/v1/team/:id` - Update member role
- `DELETE /api/v1/team/:id` - Remove member

#### Chat/AI Assistant (2 endpoints)
- `POST /api/v1/chat` - Send message to AI
- `GET /api/v1/chat/history` - Get chat history

#### 🆕 Financial Analytics (19 endpoints)
- Dashboard metrics, transaction analytics, cash flow, revenue tracking
- See BACKEND_ENDPOINTS_COMPLETE.md for full details

#### 🆕 Partners & AI Agents (13 endpoints)
- Partner management, AI agent configuration, pipeline automation
- See BACKEND_ENDPOINTS_COMPLETE.md for full details

### Complete API Documentation

For the complete list of all 64 endpoints with request/response schemas, see:
- **BACKEND_ENDPOINTS_COMPLETE.md**

---

## LocalStorage System

### Overview

The localStorage system provides client-side data persistence for development and demo purposes. It enables users to import/export company and partner data via JSON without requiring backend connectivity.

### Implementation

**File:** `/lib/storage.ts`

### Interfaces

```typescript
interface CompanyProfile {
  legalName: string;
  dba?: string;
  industry: string;
  businessType: string;
  website?: string;
  country: string;
  state?: string;
  city?: string;
  address?: string;
  foundedYear?: number;
  employeeCount?: number;
  revenue?: string;
  description?: string;
  ein?: string;
  registrationNumber?: string;
  primaryContactName?: string;
  primaryContactEmail?: string;
  logoUrl?: string;
  updatedAt?: string;
}

interface Partner {
  id: string;
  externalId?: string;
  legalName: string;
  dba?: string;
  industry: string;
  businessType: string;
  website?: string;
  country: string;
  state?: string;
  city?: string;
  isWeb3Native: boolean;
  blockchains?: string[];
  acceptsCrypto: boolean;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactRole: string;
  companySize?: string;
  revenue?: string;
  status: 'active' | 'pending' | 'inactive';
  createdAt: string;
  updatedAt?: string;
}
```

### Functions

**Company Profile:**
- `saveCompanyProfile(profile: CompanyProfile): boolean`
- `getCompanyProfile(): CompanyProfile | null`
- `clearCompanyProfile(): boolean`

**Partners:**
- `savePartner(partner: Omit<Partner, 'id' | 'createdAt'>): Partner`
- `getPartners(): Partner[]`
- `getPartnerById(id: string): Partner | null`
- `updatePartner(id: string, updates: Partial<Partner>): Partner | null`
- `deletePartner(id: string): boolean`

**User Profile:**
- `saveUserProfile(profile: UserProfile): boolean`
- `getUserProfile(): UserProfile | null`

**Utilities:**
- `clearAllData(): boolean`
- `generateId(): string` - Generates unique timestamp-based IDs

### Storage Keys

```typescript
const STORAGE_KEYS = {
  COMPANY_PROFILE: 'pagga_company_profile',
  PARTNERS: 'pagga_partners',
  USER_PROFILE: 'pagga_user_profile',
};
```

---

## UI Components

### Base Components (`/components/ui/`)

- **Button**: Primary, secondary, ghost, danger variants
- **Card**: Container with header, content, footer sections
- **Badge**: Status indicators (success, warning, error, info)
- **Input**: Text, email, password, number inputs
- **Select**: Dropdown selections
- **Textarea**: Multi-line text input
- **Dialog/Modal**: Overlay modals
- **Progress**: Loading and progress bars
- **Toast**: Notification popups

### Dashboard Components (`/components/dashboard/`)

- **StatsCard**: Displays metrics with trend indicators
- **BalanceChart**: Line chart for financial data
- **DataManager**: Floating JSON import/export panel

### Company Components (`/components/company/`)

- **ProfileBuilder**: Multi-step company profile creation
  - Questionnaire mode
  - File upload mode (JSON/CSV)
  - JSON paste functionality
  - Field mapping and validation

### UI Patterns

**Loading States:**
```tsx
{isLoading ? (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent-purple"></div>
  </div>
) : (
  // Content
)}
```

**Empty States:**
```tsx
<div className="text-center py-8">
  <Icon className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-3 animate-pulse" />
  <p className="text-sm text-[var(--text-secondary)] mb-4">No items yet</p>
  <Button onClick={() => router.push('/create')}>
    <Plus className="w-4 h-4" />
    Create New
  </Button>
</div>
```

**Hover Effects:**
```tsx
className="transition-all hover:scale-105 hover:shadow-lg hover:border-accent-purple/30"
```

---

## Deployment

### Current Setup

**Staging Environment:**
- URL: https://pagga.stage.rpine.xyz
- Frontend: Next.js app on port 3000
- Backend: Go API on port 8006
- Database: PostgreSQL on port 5436

### Docker Compose

```yaml
services:
  pagga_frontend:
    build: ./appfront
    ports:
      - "3000:3000"
    environment:
      - NEXT_PUBLIC_API_URL=http://pagga_backend:8006

  pagga_backend:
    build: ./pagga_backend
    ports:
      - "8006:8006"
    environment:
      - DB_HOST=pagga_postgres
      - DB_PORT=5432
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}

  pagga_postgres:
    image: postgres:15
    ports:
      - "5436:5432"
    environment:
      - POSTGRES_DB=pagga
      - POSTGRES_USER=pagga
      - POSTGRES_PASSWORD=${DB_PASSWORD}
```

### Local Development

**Frontend:**
```bash
cd appfront
npm install
npm run dev
# Runs on http://localhost:3000
```

**Backend:**
```bash
cd pagga_backend
docker-compose up -d pagga_postgres
go run app/cmd/main/main.go
# Runs on http://localhost:8006
```

---

## Next Steps

### Phase 1: Backend Integration (Priority 1)
1. Connect frontend to backend API endpoints
2. Replace localStorage with API calls
3. Implement authentication flow with Privy
4. Add error handling and loading states for API calls
5. Set up API client with retry logic

### Phase 2: Enhanced Features (Priority 2)
1. Real-time notifications with WebSocket
2. File upload for documents and images
3. PDF generation for contracts and invoices
4. Email integration for notifications
5. Multi-signature workflow for contracts

### Phase 3: Advanced Analytics (Priority 3)
1. Financial dashboard with charts
2. Revenue tracking and forecasting
3. Expense categorization
4. Cash flow projections
5. Custom reports

### Phase 4: AI Enhancements (Priority 4)
1. Contract generation with Claude AI
2. Smart field extraction from documents
3. Intelligent contract recommendations
4. Automated compliance checks
5. Natural language queries

### Phase 5: Testing & Optimization (Ongoing)
1. Unit tests for components
2. Integration tests for API
3. E2E tests with Playwright
4. Performance optimization
5. Accessibility improvements (WCAG 2.1 AA)

---

## Development Guidelines

### Code Style

**TypeScript:**
- Use strict mode
- Explicit return types for functions
- Interfaces over types
- Descriptive variable names

**React:**
- Functional components with hooks
- Props interfaces above components
- Extract reusable logic into custom hooks
- Keep components under 300 lines

**Styling:**
- Tailwind CSS utility classes
- CSS variables for colors
- Consistent spacing using Tailwind scale
- Mobile-first responsive design

### Git Workflow

**Branch Strategy:**
- `main`: Production-ready code
- `test`: Staging/testing branch (current)
- Feature branches: `feature/name`
- Bug fixes: `fix/name`

**Commit Messages:**
```
feat: Add partner JSON import functionality
fix: Resolve dashboard loading state issue
docs: Update API documentation
style: Polish button hover effects
refactor: Extract localStorage logic to utility
test: Add unit tests for storage functions
```

### Testing Strategy

**Unit Tests:**
- All utility functions
- Custom hooks
- Complex components

**Integration Tests:**
- API client functions
- Form submissions
- Data persistence

**E2E Tests:**
- Critical user flows
- Authentication
- Contract creation
- Invoice generation

---

## Support & Resources

### Documentation
- [Next.js Documentation](https://nextjs.org/docs)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Claude API Docs](https://docs.anthropic.com/)

### Related Files
- `PROJECT_STATUS.md` - Detailed implementation history
- `BACKEND_ENDPOINTS_COMPLETE.md` - Complete API reference (64 endpoints)
- `UI_POLISH_CHECKLIST.md` - UI enhancement tracking
- `IMPLEMENTATION_REPORT.md` - Feature implementation details

### Contact
- Project Repository: [GitHub Link]
- Staging URL: https://pagga.stage.rpine.xyz
- Documentation: This file

---

**Document Version:** 1.0
**Last Updated:** February 13, 2026
**Maintained By:** Development Team
