# Pagga Appfront - Project Context & Development History

## Project Overview

Pagga is an AI-powered banking dashboard for crypto companies. This document provides complete context for the appfront (frontend application) within the Pagga monorepo.

## Repository Structure

```
/Users/eugene/Desktop/pagga/          # Monorepo root
├── appfront/                          # Frontend application (Next.js)
├── pagga_backend/                     # Backend application
├── frontend-test/                     # Test frontend
├── frontend-test-privy/              # Privy test frontend
├── nginx-app/                        # Nginx configuration
├── .envs/                            # Environment files for Docker
└── docker-compose.yml                # Docker orchestration
```

## Recent Development Work

### Session Summary (Feb 9, 2026)

1. **Started with standalone repository**: https://github.com/paggaapp/appfront
   - This repo had the latest features including authentication, legal management, and backend integration

2. **Pushed updates to standalone repo**:
   - Commit: `2a9e04c` - "Add authentication, legal document management, and backend integration"
   - 39 files changed, 20,700 insertions

3. **Synced to monorepo**: https://github.com/paggaapp/pagga
   - Cloned monorepo to `/Users/eugene/Desktop/pagga/`
   - The appfront in the monorepo was outdated
   - Successfully synced all latest features from standalone repo to monorepo

## Technology Stack

### Core Framework
- **Next.js 16.0.7** - React framework with App Router and Turbopack
- **React 19.2.1** - UI library
- **TypeScript 5.9.3** - Type-safe development

### Authentication & Backend Integration
- **@privy-io/react-auth 3.13.1** - Web3-native authentication
- **@privy-io/server-auth 1.32.5** - Server-side auth
- **Axios 1.13.4** - HTTP client for API calls
- **@anthropic-ai/sdk 0.73.0** - AI integration for chat features

### Styling & UI
- **Tailwind CSS 3.4.18** - Utility-first CSS
- **Framer Motion 12.23.25** - Animations
- **Lucide React 0.555.0** - Icon library
- **class-variance-authority** - Component variants
- **next-themes 0.4.6** - Dark/light theme support

### State Management
- **Zustand 5.0.9** - Lightweight state management

### Data Visualization
- **Recharts 3.5.1** - Charts and graphs

## Application Structure

### Pages (app/)
```
app/
├── layout.tsx                        # Root layout with Privy provider
├── page.tsx                          # Landing/redirect page
├── login/page.tsx                    # Login page
├── signup/page.tsx                   # Signup page
├── api/chat/route.ts                 # Chat API endpoint
└── dashboard/
    ├── layout.tsx                    # Dashboard layout with sidebar
    ├── page.tsx                      # Overview/home page
    ├── accounts/page.tsx             # Multi-chain treasury management
    ├── billing/page.tsx              # Accounts payable
    ├── cards/page.tsx                # Corporate card management
    ├── compliance/page.tsx           # KYA monitoring
    ├── invoices/page.tsx             # Customer invoices
    ├── payroll/page.tsx              # Employee payments
    ├── subscriptions/page.tsx        # SaaS tracking
    ├── transactions/page.tsx         # Transaction history
    ├── settings/page.tsx             # Account settings
    ├── company/
    │   ├── page.tsx                  # Company details
    │   └── register/page.tsx         # Company registration
    └── legal/
        ├── page.tsx                  # Legal dashboard
        ├── contracts/[id]/page.tsx   # Contract detail view
        ├── create/page.tsx           # Create legal document
        └── templates/page.tsx        # Legal templates
```

### Components (components/)
```
components/
├── auth/
│   ├── LoginButton.tsx              # Login button component
│   ├── LogoutModal.tsx              # Logout confirmation
│   └── UserMenu.tsx                 # User dropdown menu
├── chat/
│   └── ChatWidget.tsx               # AI chat interface
├── providers/
│   └── PrivyProvider.tsx            # Privy auth provider
├── layout/
│   ├── Sidebar.tsx                  # Navigation sidebar
│   └── Topbar.tsx                   # Top navigation bar
├── dashboard/
│   └── StatsCard.tsx                # Statistics card
├── cards/
│   └── CorporateCard.tsx            # Corporate card display
├── charts/
│   └── BalanceChart.tsx             # Balance visualization
└── ui/
    ├── AlertModal.tsx               # Alert modal
    ├── badge.tsx                    # Status badges
    ├── button.tsx                   # Button component
    ├── card.tsx                     # Card container
    ├── empty-state.tsx              # Empty state messages
    ├── input.tsx                    # Form inputs
    ├── progress.tsx                 # Progress bars
    └── skeleton.tsx                 # Loading skeletons
```

### API Integration (lib/api/)
```
lib/api/
├── client.ts                        # Axios client configuration
├── auth.ts                          # Authentication endpoints
├── contracts.ts                     # Contract management endpoints
├── templates.ts                     # Template endpoints
└── index.ts                         # API exports
```

### Hooks (hooks/)
```
hooks/
├── useAuth.ts                       # Authentication hook
└── useChat.ts                       # Chat functionality hook
```

### Types (types/)
```
types/
├── index.ts                         # General type definitions
└── api.ts                           # API response types
```

## Key Features

### 1. Authentication System
- Privy-based Web3 authentication
- Login and signup flows
- User menu with profile management
- Session management
- Protected routes

### 2. Legal Document Management
- **Contracts**: View, create, and manage legal contracts
- **Templates**: Pre-built legal document templates
- **Document Creation**: AI-assisted document generation
- **Contract Details**: Individual contract viewing with metadata

### 3. Banking Dashboard (11 Complete Pages)
- Overview with balance charts and quick actions
- Transaction history with filtering
- Corporate card management with AI monitoring
- Multi-chain treasury management
- Invoice and billing management
- Payroll processing (ACH + crypto)
- SaaS subscription tracking
- KYA compliance monitoring
- Company details and multi-entity structure
- Settings with profile, security, team, notifications

### 4. AI Integration
- Chat widget powered by Anthropic Claude
- AI-powered insights for subscriptions
- AI monitoring for corporate cards
- Document generation assistance

### 5. Design System
- Dual theme: Dark cyberpunk (primary) + Clean light theme
- Purple/Cyan gradient color palette
- Glassmorphic cards and components
- Responsive mobile-first design
- Smooth animations with Framer Motion

## Environment Configuration

### Required Environment Variables (.env.local)

```bash
# App Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=Pagga Dashboard

# Privy Authentication
NEXT_PUBLIC_PRIVY_APP_ID=your-privy-app-id
PRIVY_APP_SECRET=your-privy-app-secret

# Backend API
NEXT_PUBLIC_API_URL=http://localhost:8000
API_SECRET_KEY=your-api-secret

# Anthropic AI
ANTHROPIC_API_KEY=your-anthropic-key
NEXT_PUBLIC_ANTHROPIC_API_KEY=your-anthropic-key

# Optional: Analytics
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX

# Feature Flags
NEXT_PUBLIC_ENABLE_CRYPTO_PAYMENTS=true
NEXT_PUBLIC_ENABLE_AI_INSIGHTS=true
```

## Backend Integration

### API Specification
- OpenAPI spec available in `api-spec/openapi.yaml`
- Backend URL: Configured in environment variables
- Authentication: Token-based with Privy integration

### API Client Structure
```typescript
// lib/api/client.ts
import axios from 'axios';

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request/response interceptors for auth tokens
```

### Key API Endpoints
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/contracts` - List contracts
- `POST /api/contracts` - Create contract
- `GET /api/contracts/:id` - Get contract details
- `GET /api/templates` - List templates
- `POST /api/chat` - Chat with AI

## Development Setup

### Running Locally

1. **Navigate to appfront directory**:
   ```bash
   cd /Users/eugene/Desktop/pagga/appfront
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment**:
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your API keys
   ```

4. **Start development server**:
   ```bash
   npm run dev
   ```
   - Local: http://localhost:3000
   - Network: http://192.168.2.227:3000

### Build for Production

```bash
npm run build
npm start
```

## Git Repositories

### Standalone Frontend
- **URL**: https://github.com/paggaapp/appfront
- **Purpose**: Dedicated frontend repository
- **Status**: Updated with latest features (as of Feb 9, 2026)
- **Latest commit**: `2a9e04c` - Authentication and legal management

### Monorepo
- **URL**: https://github.com/paggaapp/pagga
- **Purpose**: Full-stack monorepo with frontend and backend
- **Status**: Synced with standalone frontend (as of Feb 9, 2026)
- **Location**: `/Users/eugene/Desktop/pagga/`

## Docker Deployment

The monorepo includes Docker configuration:

```yaml
# docker-compose.yml
services:
  pagga_appfront:
    build:
      context: .
      dockerfile: appfront/Dockerfile
    container_name: pagga_appfront
    restart: always
```

### Running with Docker

```bash
cd /Users/eugene/Desktop/pagga
docker-compose up -d pagga_appfront
```

## Documentation Files

- `README.md` - Main project documentation
- `BACKEND_INTEGRATION.md` - Backend integration guide
- `DEPLOY_TO_STAGE.md` - Staging deployment instructions
- `DEPLOYMENT.md` - General deployment guide
- `FINAL_SUMMARY.md` - Project completion summary
- `LEGAL_TECH_GUIDE.md` - Legal features documentation
- `SIGNUP_AND_PROFILE_COMPLETE.md` - Auth flow documentation
- `NETLIFY_DEPLOY.md` - Netlify deployment guide
- `DEPLOY_CHECKLIST.md` - Pre-deployment checklist

## Current State (Feb 9, 2026)

### ✅ Completed
- Full authentication system with Privy
- Legal document management (contracts, templates, creation)
- Backend API integration layer
- Company registration workflow
- AI chat widget with Anthropic
- All 11 dashboard pages
- Responsive design system
- Theme switching (dark/light)
- Type definitions for API
- Environment configuration

### 🔄 In Progress
- Testing functionality in monorepo environment
- Backend connection (backend may need to be started separately)

### 📋 Next Steps
1. Start backend server (`pagga_backend`)
2. Test full integration between frontend and backend
3. Configure production environment variables
4. Deploy to staging/production
5. Add end-to-end tests
6. Performance optimization

## Development Notes

### Mock Data
- Most pages currently use mock data for demonstration
- Replace with real API calls as backend endpoints are completed
- Mock data is defined within page components

### API Integration Pattern
```typescript
// Example: Fetching contracts
import { getContracts } from '@/lib/api/contracts';

const contracts = await getContracts();
```

### Authentication Flow
1. User clicks login/signup
2. Privy modal appears for Web3 authentication
3. On success, user is redirected to dashboard
4. Auth token is stored and sent with API requests

### Styling Conventions
- Use Tailwind utility classes
- Component variants with `class-variance-authority`
- Dark theme as primary
- Consistent spacing scale (4px base unit)
- Glassmorphic cards with `backdrop-blur`

## Troubleshooting

### Common Issues

1. **Port 3000 already in use**:
   ```bash
   # Kill existing process
   lsof -ti:3000 | xargs kill -9
   ```

2. **Module not found errors**:
   ```bash
   # Reinstall dependencies
   rm -rf node_modules package-lock.json
   npm install
   ```

3. **Environment variables not loading**:
   - Ensure `.env.local` exists in appfront root
   - Restart dev server after changing env vars
   - Client-side vars must start with `NEXT_PUBLIC_`

4. **Build errors**:
   ```bash
   # Clear Next.js cache
   rm -rf .next
   npm run build
   ```

## Team Context

### Previous Development Sessions
- Initial Next.js setup with dashboard pages
- Design system implementation
- Privy authentication integration
- Legal document management features
- Backend API integration layer
- Anthropic AI chat integration
- Monorepo synchronization

### Code Review Notes
- All TypeScript with strict mode enabled
- ESLint configuration for code quality
- Component-based architecture
- Server and client components properly separated
- API routes for backend proxy

## Contact & Resources

### Documentation
- Next.js: https://nextjs.org/docs
- Privy: https://docs.privy.io
- Anthropic: https://docs.anthropic.com
- Tailwind: https://tailwindcss.com/docs

### Project URLs (Development)
- Frontend: http://localhost:3000
- Backend: http://localhost:8000 (when running)

### Project URLs (Production)
- Staging: TBD
- Production: https://stage.pagga.io (TBD)

---

**Last Updated**: February 9, 2026
**Status**: Active Development
**Current Sprint**: Backend Integration & Testing
