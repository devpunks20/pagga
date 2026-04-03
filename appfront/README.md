# Pagga Dashboard

An AI-powered banking dashboard for crypto companies built with Next.js 14, TypeScript, and Tailwind CSS.

## Features

### 11 Complete Pages
1. **Overview** - Dashboard with balance charts, quick actions, and corporate card widget
2. **Transactions** - Transaction history with advanced filtering and search
3. **Cards** - Corporate card management with spending limits and AI monitoring
4. **Accounts** - Multi-chain treasury management (traditional + crypto accounts)
5. **Invoices** - Customer invoice creation and tracking
6. **Billing** - Accounts payable management with payment scheduling
7. **Payroll** - Employee and contractor payments (ACH + on-chain crypto)
8. **Subscriptions** - SaaS subscription tracking with AI-powered cost optimization
9. **Compliance** - Know-Your-Agent (KYA) monitoring dashboard
10. **Legal House** - Contract and document management
11. **Company Details** - Multi-entity structure and company information
12. **Settings** - Account configuration with tabs for profile, security, team, notifications, integrations, and API

### Design System
- **Dual Theme**: Dark cyberpunk (primary) + Clean light theme
- **Color Palette**: Purple/Cyan gradients with semantic color system
- **Typography**: Inter font with responsive clamp() sizing
- **Components**: Glassmorphic cards, status badges, progress bars, animations
- **Icons**: Lucide React icon system
- **Responsive**: Mobile-first design with hamburger navigation

### Tech Stack

#### Core Framework
- **Next.js 14.2.24** - React framework with App Router for server-side rendering and static generation
- **React 18.3.1** - UI library for building component-based interfaces
- **TypeScript 5.7.3** - Type-safe JavaScript with static typing

#### Styling & UI
- **Tailwind CSS 3.4.17** - Utility-first CSS framework
- **PostCSS 8.4.49** - CSS processing tool
- **Autoprefixer 10.4.20** - Automatic CSS vendor prefixing
- **class-variance-authority** - Type-safe component variants
- **clsx** - Utility for constructing className strings
- **tailwind-merge** - Merge Tailwind CSS classes without conflicts

#### UI Components & Icons
- **Lucide React** - Beautiful, consistent icon library (500+ icons)
- **Custom Component Library**:
  - Button (4 variants: primary, secondary, ghost, danger)
  - Card (glassmorphic design with hover effects)
  - Badge (status indicators with animated dots)
  - Input (form inputs with validation states)
  - Progress (animated progress bars)
  - Empty State (helpful empty state messages)
  - Skeleton (loading placeholders)

#### Data Visualization
- **Recharts 2.15.1** - Composable charting library built on React components
  - Area charts with gradient fills
  - Responsive charts
  - Custom tooltips
  - Interactive data visualization

#### Animations & Interactions
- **Framer Motion 11.15.0** - Production-ready motion library
  - Page transitions
  - Component animations
  - Gesture animations
  - Layout animations

#### State Management
- **Zustand 5.0.2** - Lightweight state management library
- **React Hooks** - Built-in state management (useState, useEffect, useContext)
- **React Context API** - Global state management

#### Theming
- **next-themes 0.4.4** - Perfect dark mode support for Next.js
  - Dark/Light theme toggle
  - System preference detection
  - No flash on load
  - CSS variables support

#### Development Tools
- **ESLint 9.18.0** - Code linting and quality
- **eslint-config-next 15.1.4** - Next.js-specific ESLint configuration
- **TypeScript ESLint** - TypeScript-specific linting rules

#### Type Definitions
- **@types/react** - React TypeScript definitions
- **@types/react-dom** - React DOM TypeScript definitions
- **@types/node** - Node.js TypeScript definitions

#### Build & Deployment
- **Next.js Build System** - Optimized production builds
- **Netlify** - Deployment platform (configured with netlify.toml)
- **Vercel** - Alternative deployment option (Next.js native platform)

## Getting Started

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the dashboard.

### Build

```bash
npm run build
```

### Production

```bash
npm start
```

## Project Structure

```
stage.pagga.io/
├── app/
│   ├── dashboard/          # Dashboard pages
│   │   ├── accounts/
│   │   ├── billing/
│   │   ├── cards/
│   │   ├── company/
│   │   ├── compliance/
│   │   ├── invoices/
│   │   ├── legal/
│   │   ├── payroll/
│   │   ├── settings/
│   │   ├── subscriptions/
│   │   ├── transactions/
│   │   ├── layout.tsx      # Dashboard layout with sidebar
│   │   └── page.tsx        # Overview page
│   ├── layout.tsx          # Root layout with theme provider
│   ├── page.tsx            # Redirects to dashboard
│   └── globals.css         # Global styles and design system
├── components/
│   ├── layout/             # Layout components
│   │   ├── Sidebar.tsx
│   │   └── Topbar.tsx
│   ├── dashboard/          # Dashboard widgets
│   │   └── StatsCard.tsx
│   ├── cards/              # Card components
│   │   └── CorporateCard.tsx
│   ├── charts/             # Chart components
│   │   └── BalanceChart.tsx
│   ├── ui/                 # UI components
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── badge.tsx
│   │   ├── input.tsx
│   │   ├── progress.tsx
│   │   ├── empty-state.tsx
│   │   └── skeleton.tsx
│   └── theme-provider.tsx
├── lib/
│   ├── utils.ts            # Utility functions
│   └── constants.ts        # Navigation structure and constants
├── types/
│   └── index.ts            # TypeScript type definitions
├── tailwind.config.ts      # Tailwind configuration
├── tsconfig.json           # TypeScript configuration
└── package.json
```

## Key Components

### Navigation
- **Sidebar**: Fixed sidebar with collapsible mobile menu
- **Topbar**: Search, theme toggle, notifications, and user menu
- **Mobile**: Hamburger menu with overlay for mobile devices

### Pages
All pages include:
- Responsive layouts
- Loading states (skeleton screens)
- Empty states with helpful CTAs
- Error handling
- Framer Motion page transitions

### UI Components
- **Button**: 4 variants (primary, secondary, ghost, danger)
- **Card**: Glassmorphic design with hover effects
- **Badge**: Status indicators with animated dots
- **Progress**: Animated progress bars with color states
- **EmptyState**: Friendly empty states with icons
- **Skeleton**: Loading placeholder animations

### Charts
- **BalanceChart**: Area chart with gradient fill
- Responsive and interactive
- Custom tooltips
- Purple/cyan color scheme

## Design System

### Colors
- **Backgrounds**: Pure black, slight variations for depth
- **Text**: White primary, gray secondary/tertiary
- **Accents**: Purple (#A78BFA), Cyan (#22D3EE), Green, Yellow, Red
- **Borders**: Subtle opacity-based borders

### Spacing
- Base unit: 4px
- Consistent spacing scale (1, 2, 3, 4, 6, 8, 12, 16, 24, 32)

### Typography
- Font: Inter
- Responsive sizing with clamp()
- Clear hierarchy

## Features by Page

### Overview
- Welcome message
- Quick action buttons (Send, Transfer, Deposit, etc.)
- Balance chart with income/expense tracking
- Accounts widget
- Corporate card display with AI agent info
- Recent transactions

### Transactions
- Advanced filtering (search, type, status, date range)
- Table view with sortable columns
- Status badges
- Export functionality
- Transaction detail modals

### Cards
- Card grid display
- Spending limit visualization
- Progress bars showing usage
- Freeze/unfreeze functionality
- AI agent assignment

### Subscriptions
- Cost tracking (monthly/annual)
- AI-powered insights
- Unused subscription detection
- Renewal reminders
- Potential savings calculations

### Compliance
- Overall compliance score
- Individual AI agent scores
- Risk level indicators
- Regulatory compliance status
- Transaction monitoring

## Mobile Responsive

- **Mobile (<768px)**: Hamburger menu, stacked layouts, hidden search
- **Tablet (768-1023px)**: Collapsible sidebar, 2-column grids
- **Desktop (1024px+)**: Fixed sidebar, multi-column layouts

## Development Notes

### Mock Data
All pages use mock data for demonstration. Replace with API calls:
- Update data fetching in page components
- Add loading states
- Implement error handling
- Connect to backend services

### Customization
- Edit `lib/constants.ts` for navigation changes
- Modify `app/globals.css` for design system tweaks
- Update `tailwind.config.ts` for color/spacing changes
- Customize types in `types/index.ts`

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Performance

- Build time: ~3 seconds
- All pages statically pre-rendered
- Optimized images and icons
- Minimal JavaScript bundle

## License

Proprietary - Pagga Inc.

## Built with

Created with the complete specification from the Pagga Dashboard design document, implementing every page, component, and feature as specified.
