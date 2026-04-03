import { NavSection } from '@/types';

export const navigationStructure: NavSection[] = [
  {
    items: [
      { icon: 'LayoutDashboard', label: 'Overview', href: '/dashboard' },
      { icon: 'ArrowLeftRight', label: 'Transactions', href: '/dashboard/transactions' },
      { icon: 'CreditCard', label: 'Cards', href: '/dashboard/cards' },
      { icon: 'Landmark', label: 'Bank', href: '/dashboard/bank', badge: 'new' },
      { icon: 'Building2', label: 'Accounts', href: '/dashboard/accounts' },
    ],
  },
  {
    label: 'CFO',
    items: [
      { icon: 'FileText', label: 'Invoices', href: '/dashboard/invoices', soon: true },
      { icon: 'Receipt', label: 'Billing', href: '/dashboard/billing', soon: true },
      { icon: 'DollarSign', label: 'Reimbursements', href: '/dashboard/billing/reimbursements', soon: true },
      { icon: 'Users', label: 'Payroll', href: '/dashboard/payroll', soon: true },
      { icon: 'Repeat', label: 'Subscriptions', href: '/dashboard/subscriptions', soon: true },
      { icon: 'BarChart3', label: 'Reports', href: '/dashboard/reports', badge: 'new' },
    ],
  },
  {
    label: 'COO',
    items: [
      { icon: 'Scale', label: 'Legal House', href: '/dashboard/legal' },
      { icon: 'ShieldCheck', label: 'Compliance', href: '/dashboard/compliance', soon: true },
      { icon: 'Handshake', label: 'Partners', href: '/dashboard/partners', badge: 'new' },
      { icon: 'CheckSquare', label: 'Tasks', href: '/dashboard/tasks', soon: true },
    ],
  },
  {
    label: 'AI',
    items: [
      { icon: 'Sparkles', label: 'AI Assistant', href: '/dashboard/chat', badge: 'new' },
      { icon: 'Bot', label: 'AI Agents', href: '/dashboard/agents', badge: 'new' },
      { icon: 'Activity', label: 'Agent Activity', href: '/dashboard/agent-activity', badge: 'new' },
      { icon: 'Brain', label: 'Agent Memory', href: '/dashboard/memories', badge: 'new' },
      { icon: 'BookOpen', label: 'Knowledge Base', href: '/dashboard/knowledge-base', badge: 'new' },
    ],
  },
  {
    label: 'Company',
    items: [
      { icon: 'Building', label: 'Company Details', href: '/dashboard/company' },
      { icon: 'Users', label: 'Team', href: '/dashboard/team', badge: 'new' },
      { icon: 'Settings', label: 'Settings', href: '/dashboard/settings' },
    ],
  },
];

export const SUPPORTED_BLOCKCHAINS = [
  'Ethereum',
  'Polygon',
  'Arbitrum',
  'Optimism',
  'Base',
  'Stellar',
  'Solana',
  'Avalanche',
];

export const CATEGORIES = [
  'Software',
  'Hardware',
  'Travel',
  'Food & Dining',
  'Office Supplies',
  'Marketing',
  'Legal',
  'Accounting',
  'Utilities',
  'Other',
];
