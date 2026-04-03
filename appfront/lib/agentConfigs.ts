export type AgentType = 'legal' | 'formation' | 'cfo' | 'compliance' | 'payroll' | 'intelligence' | 'internal_cfo';

// ─── Context passed to agent backend ────────────────────────────────────────

export interface WalletContext {
  address: string;
  network: string;
  label?: string;
  balances?: Array<{ token: string; balance: number; usd: number }>;
}

export interface PartnerContext {
  legalName: string;
  dba?: string;
  email?: string;
  walletAddresses?: Record<string, string>;
  status?: string;
}

export interface CompanyContext {
  name: string;
  legalName?: string;
  email?: string;
  address?: string;
  country?: string;
  state?: string;
  industry?: string;
  companyType?: string;
}

export interface AgentRuntimeContext {
  agent_type: AgentType | 'default';
  company?: CompanyContext;
  wallets?: WalletContext[];
  total_balance_usd?: number;
  partners?: PartnerContext[];
  recent_transactions?: Array<{
    type: string;
    amount: number;
    token: string;
    description: string;
    created_at: string;
  }>;
  conversation_history?: Array<{ role: string; content: string }>;
}

// ─── Multistep flow ───────────────────────────────────────────────────────────

export interface FlowOption {
  label: string;  // shown as button
  value: string;  // sent as user answer / used to build final prompt
  emoji?: string;
}

export interface FlowStep {
  id: string;
  /** Question the agent asks */
  question: string;
  /** Quick-reply buttons (optional – user can always type freely) */
  options?: FlowOption[];
  /** Field key stored in flowAnswers */
  field: string;
  /** Placeholder text for the text input on this step */
  placeholder?: string;
}

/** Builds the final prompt sent to the backend from collected flow answers */
export type FlowComposer = (answers: Record<string, string>) => string;

// ─── Agent config ─────────────────────────────────────────────────────────────

export interface AgentChatConfig {
  id: AgentType | 'default';
  name: string;
  title: string;
  subtitle: string;
  icon: string;
  gradient: string;
  /** Which executive agent this specialist belongs to */
  category?: 'cfo' | 'coo';
  welcomeMessage: string;
  quickActions: Array<{
    q: string;
    icon: string;
    action: string;
  }>;
  suggestionChips: Array<{
    label: string;
    prompt: string;
  }>;
  footerText: string;
  /** Guided Q&A steps. First step replaces the welcome chips. */
  flow: FlowStep[];
  /** Turns collected answers into the final message sent to the backend */
  composePrompt: FlowComposer;
}

// ─── Configs ──────────────────────────────────────────────────────────────────

export const AGENT_CONFIGS: Record<string, AgentChatConfig> = {
  default: {
    id: 'default',
    name: 'Pagga Agent Hub',
    title: 'Pagga Agent Hub',
    subtitle: 'Your AI CFO + COO, reporting directly to you',
    icon: '✨',
    gradient: 'from-purple-600 to-pink-600',
    welcomeMessage: "Hi! What would you like to do today?",
    quickActions: [
      { q: 'Generate an NDA with [company name]', icon: '📜', action: 'Generate NDA' },
      { q: 'Invite [company name] to Pagga', icon: '🤝', action: 'Invite Partner' },
      { q: 'What is our current runway?', icon: '💰', action: 'Check Runway' },
      { q: 'Create an invoice for $[amount] to [customer]', icon: '💼', action: 'Create Invoice' },
      { q: 'Help me incorporate a Delaware C-Corp', icon: '🏛️', action: 'Incorporate' },
      { q: 'Show me our treasury overview', icon: '📊', action: 'Treasury' },
    ],
    suggestionChips: [],
    footerText: 'Powered by CFO + COO Agents • Payments via USDC on Base (x402)',
    flow: [
      {
        id: 'task',
        question: "Hi! What would you like to do today?",
        field: 'task',
        placeholder: 'Or type your own request…',
        options: [
          { emoji: '📜', label: 'Generate NDA', value: 'Generate an NDA' },
          { emoji: '🏛️', label: 'Incorporate company', value: 'Incorporate a company' },
          { emoji: '💰', label: 'Check runway', value: 'What is our current runway?' },
          { emoji: '💼', label: 'Create invoice', value: 'Create an invoice' },
          { emoji: '🤝', label: 'Invite a partner', value: 'Invite a partner to Pagga' },
          { emoji: '📊', label: 'Treasury overview', value: 'Show me our treasury overview' },
        ],
      },
      {
        id: 'details',
        question: "Got it! Any specific details to include? (counterparty, amount, company name…)",
        field: 'details',
        placeholder: 'e.g. "with Acme Corp" or "for $5,000"',
      },
    ],
    composePrompt: (a) => `${a.task}${a.details ? ` — ${a.details}` : ''}`,
  },

  legal: {
    id: 'legal',
    name: 'Legal Agent',
    title: 'Legal Agent',
    subtitle: 'Contracts, NDAs & Equity Agreements',
    icon: '📜',
    gradient: 'from-purple-600 to-indigo-600',
    category: 'coo',
    welcomeMessage: "Hi! What legal document would you like to create?",
    quickActions: [
      { q: 'Generate an NDA with [company name]', icon: '📜', action: 'Generate NDA' },
      { q: 'Draft an employment agreement for [employee name]', icon: '👔', action: 'Employment Agreement' },
      { q: 'Generate a contractor agreement for [name]', icon: '✍️', action: 'Contractor Agreement' },
      { q: 'Draft an equity agreement for [investor/employee]', icon: '📈', action: 'Equity Agreement' },
    ],
    suggestionChips: [],
    footerText: 'Powered by Legal Agent • Contracts, NDAs & Equity',
    flow: [
      {
        id: 'docType',
        question: "What type of document do you need?",
        field: 'docType',
        placeholder: 'Or describe what you need…',
        options: [
          { emoji: '🤝', label: 'NDA', value: 'NDA (Non-Disclosure Agreement)' },
          { emoji: '👔', label: 'Employment agreement', value: 'Employment agreement' },
          { emoji: '✍️', label: 'Contractor agreement', value: 'Contractor / freelancer agreement' },
          { emoji: '📈', label: 'SAFE / equity', value: 'SAFE or equity agreement' },
          { emoji: '🏢', label: 'Service agreement', value: 'Service agreement' },
          { emoji: '📋', label: 'Other', value: 'Other legal document' },
        ],
      },
      {
        id: 'counterparty',
        question: "Who is the other party? (name or company)",
        field: 'counterparty',
        placeholder: 'e.g. Acme Corp or Jane Smith',
      },
      {
        id: 'details',
        question: "Any specific terms or details to include?",
        field: 'details',
        placeholder: 'e.g. "6-month term, $5k/month, California law" — or press Enter to skip',
      },
    ],
    composePrompt: (a) =>
      `Draft a ${a.docType} with ${a.counterparty || 'the counterparty'}${a.details ? `. Key terms: ${a.details}` : ''}`,
  },

  formation: {
    id: 'formation',
    name: 'Formation Agent',
    title: 'Formation Agent',
    subtitle: 'Company Incorporation & Setup',
    icon: '🏛️',
    gradient: 'from-blue-600 to-cyan-600',
    category: 'coo',
    welcomeMessage: "Let's get your company incorporated. What type of entity do you want to form?",
    quickActions: [
      { q: 'Help me incorporate a Delaware C-Corp', icon: '🏛️', action: 'Delaware C-Corp' },
      { q: 'Help me form an LLC in Wyoming', icon: '📋', action: 'Form LLC' },
      { q: 'What are the requirements for incorporating in [state]?', icon: '📖', action: 'State Requirements' },
      { q: 'Check the status of my formation', icon: '🔄', action: 'Check Status' },
    ],
    suggestionChips: [],
    footerText: 'Powered by Formation Agent • Company Incorporation & Setup',
    flow: [
      {
        id: 'entityType',
        question: "What type of entity do you want to form?",
        field: 'entityType',
        placeholder: 'Or type your preference…',
        options: [
          { emoji: '🏛️', label: 'Delaware C-Corp', value: 'Delaware C-Corp' },
          { emoji: '📋', label: 'Wyoming LLC', value: 'Wyoming LLC' },
          { emoji: '📋', label: 'Delaware LLC', value: 'Delaware LLC' },
          { emoji: '🌴', label: 'Other state / type', value: 'Other' },
        ],
      },
      {
        id: 'companyName',
        question: "What's your desired company name?",
        field: 'companyName',
        placeholder: 'e.g. Acme Corp',
      },
      {
        id: 'founders',
        question: "How many founders / members?",
        field: 'founders',
        placeholder: 'e.g. 2',
        options: [
          { label: 'Just me', value: '1' },
          { label: '2', value: '2' },
          { label: '3', value: '3' },
          { label: '4+', value: '4 or more' },
        ],
      },
    ],
    composePrompt: (a) =>
      `Help me incorporate ${a.companyName ? `"${a.companyName}"` : 'my company'} as a ${a.entityType}. Founders: ${a.founders || 'not specified'}.`,
  },

  cfo: {
    id: 'cfo',
    name: 'CFO Agent',
    title: 'CFO Agent',
    subtitle: 'Finance, Treasury & Analytics',
    icon: '💰',
    gradient: 'from-green-600 to-emerald-600',
    category: 'cfo',
    welcomeMessage: "What financial insight do you need? I can generate reports, analyze treasury, process payments, or answer financial questions.",
    quickActions: [
      // Financial Reports
      { q: 'Generate a P&L (Income Statement) for this month', icon: '📊', action: 'Generate P&L' },
      { q: 'Show me our runway projection', icon: '📈', action: 'Runway Model' },
      { q: 'Create a treasury dashboard', icon: '💎', action: 'Treasury Dashboard' },
      { q: 'Generate an investor update', icon: '📧', action: 'Investor Update' },
      // Operations
      { q: 'What is our current runway?', icon: '💰', action: 'Check Runway' },
      { q: 'Show me our treasury overview', icon: '🏦', action: 'Treasury Overview' },
      { q: 'Create an invoice for $[amount] to [customer]', icon: '💼', action: 'Create Invoice' },
      { q: 'Give me a financial summary for this month', icon: '📋', action: 'Financial Summary' },
    ],
    suggestionChips: [],
    footerText: 'Powered by CFO Agent • Finance, Treasury & Analytics • 40+ Report Types',
    flow: [
      {
        id: 'task',
        question: "What would you like to do?",
        field: 'task',
        placeholder: 'Or describe your financial question…',
        options: [
          // Financial Reports Section
          { emoji: '📊', label: 'P&L (Income Statement)', value: 'Generate a P&L statement' },
          { emoji: '📈', label: 'Runway projection', value: 'Generate a runway projection' },
          { emoji: '💎', label: 'Treasury dashboard', value: 'Create a treasury dashboard' },
          { emoji: '📧', label: 'Investor update', value: 'Generate an investor update' },
          { emoji: '💰', label: 'Balance sheet', value: 'Generate a balance sheet' },
          { emoji: '💸', label: 'Cash flow statement', value: 'Generate a cash flow statement' },
          { emoji: '📉', label: 'Burn rate analysis', value: 'Analyze our burn rate' },
          { emoji: '🎯', label: 'Unit economics', value: 'Generate unit economics report' },
          { emoji: '📊', label: 'KPI dashboard', value: 'Create a KPI dashboard' },
          { emoji: '💼', label: 'Cap table', value: 'Generate cap table' },
          // Operations Section
          { emoji: '🏦', label: 'Check runway', value: 'What is our current runway?' },
          { emoji: '💵', label: 'Treasury overview', value: 'Show me our treasury overview' },
          { emoji: '📄', label: 'Create invoice', value: 'Create an invoice' },
          { emoji: '💳', label: 'Send payment', value: 'Send a payment' },
          { emoji: '📋', label: 'Financial summary', value: 'Give me a financial summary' },
        ],
      },
      {
        id: 'details',
        question: "Any specifics? (time period, recipient, amount…)",
        field: 'details',
        placeholder: 'e.g. "January 2026", "$5,000 to Acme Corp", or "Q1 2025" — press Enter to skip',
      },
    ],
    composePrompt: (a) => `${a.task}${a.details ? `. Details: ${a.details}` : ''}`,
  },

  compliance: {
    id: 'compliance',
    name: 'Compliance Agent',
    title: 'Compliance Agent',
    subtitle: 'KYC/AML & Regulatory Compliance',
    icon: '🛡️',
    gradient: 'from-yellow-600 to-orange-600',
    category: 'coo',
    welcomeMessage: "What compliance task can I help with?",
    quickActions: [
      { q: 'Run a KYC check on [company/person name]', icon: '🔍', action: 'KYC Check' },
      { q: 'What are our current compliance requirements?', icon: '📋', action: 'Requirements' },
      { q: 'Generate a compliance report', icon: '📊', action: 'Compliance Report' },
      { q: 'Check AML status for [entity]', icon: '🛡️', action: 'AML Check' },
    ],
    suggestionChips: [],
    footerText: 'Powered by Compliance Agent • KYC/AML & Regulatory',
    flow: [
      {
        id: 'task',
        question: "What compliance task do you need?",
        field: 'task',
        placeholder: 'Or describe your request…',
        options: [
          { emoji: '🔍', label: 'KYC check', value: 'Run a KYC check' },
          { emoji: '🛡️', label: 'AML check', value: 'Run an AML check' },
          { emoji: '📋', label: 'Compliance requirements', value: 'What are our current compliance requirements?' },
          { emoji: '📊', label: 'Compliance report', value: 'Generate a compliance report' },
        ],
      },
      {
        id: 'entity',
        question: "Which company or person should I check?",
        field: 'entity',
        placeholder: 'e.g. Acme Corp or John Smith — press Enter to skip',
      },
    ],
    composePrompt: (a) =>
      `${a.task}${a.entity ? ` for ${a.entity}` : ''}`,
  },

  payroll: {
    id: 'payroll',
    name: 'Payroll Agent',
    title: 'Payroll Agent',
    subtitle: 'Payments & Payroll (USDC)',
    icon: '💸',
    gradient: 'from-pink-600 to-rose-600',
    category: 'cfo',
    welcomeMessage: "What payment task can I help with?",
    quickActions: [
      { q: 'Process payroll for this month', icon: '💸', action: 'Run Payroll' },
      { q: 'Send $[amount] USDC to [recipient]', icon: '💳', action: 'Send Payment' },
      { q: 'Show payroll summary', icon: '📊', action: 'Payroll Summary' },
      { q: 'Set up recurring payment for [employee/contractor]', icon: '🔄', action: 'Recurring Payment' },
    ],
    suggestionChips: [],
    footerText: 'Powered by Payroll Agent • Payments via USDC on Base (x402)',
    flow: [
      {
        id: 'task',
        question: "What would you like to do?",
        field: 'task',
        placeholder: 'Or describe your payment task…',
        options: [
          { emoji: '💸', label: 'Run payroll', value: 'Process payroll for this month' },
          { emoji: '💳', label: 'Send payment', value: 'Send a USDC payment' },
          { emoji: '📊', label: 'Payroll summary', value: 'Show payroll summary' },
          { emoji: '🔄', label: 'Recurring payment', value: 'Set up a recurring payment' },
        ],
      },
      {
        id: 'details',
        question: "Who are you paying and how much?",
        field: 'details',
        placeholder: 'e.g. "Jane Smith $3,500" or "all contractors"',
      },
    ],
    composePrompt: (a) => `${a.task}${a.details ? ` — ${a.details}` : ''}`,
  },

  intelligence: {
    id: 'intelligence',
    name: 'Analytics Agent',
    title: 'Analytics Agent',
    subtitle: 'Data Insights & Reporting',
    icon: '📊',
    gradient: 'from-orange-600 to-amber-600',
    category: 'cfo',
    welcomeMessage: "What data would you like to analyze?",
    quickActions: [
      { q: 'Show me revenue trends for the past quarter', icon: '📈', action: 'Revenue Trends' },
      { q: 'Generate a monthly financial report', icon: '📊', action: 'Monthly Report' },
      { q: 'What are our top spending categories?', icon: '💳', action: 'Spending Analysis' },
      { q: 'Compare this month vs last month', icon: '🔄', action: 'Month Comparison' },
    ],
    suggestionChips: [],
    footerText: 'Powered by Analytics Agent • Data Insights & Reporting',
    flow: [
      {
        id: 'task',
        question: "What would you like to analyze?",
        field: 'task',
        placeholder: 'Or describe what you want to know…',
        options: [
          { emoji: '📈', label: 'Revenue trends', value: 'Show me revenue trends for the past quarter' },
          { emoji: '📊', label: 'Monthly report', value: 'Generate a monthly financial report' },
          { emoji: '💳', label: 'Top spending', value: 'What are our top spending categories?' },
          { emoji: '🔄', label: 'Month vs month', value: 'Compare this month vs last month' },
          { emoji: '🏦', label: 'Cash flow', value: 'Show me our cash flow analysis' },
        ],
      },
    ],
    composePrompt: (a) => a.task,
  },

  internal_cfo: {
    id: 'internal_cfo',
    name: 'Internal CFO',
    title: 'Internal CFO',
    subtitle: 'Platform Cost & Profitability Analysis',
    icon: '📊',
    gradient: 'from-red-600 to-orange-600',
    category: 'cfo',
    welcomeMessage: "I'm your internal cost analyst. I can break down Pagga's operational costs, wholesale spend, AI API usage, and per-service profitability. What would you like to analyze?",
    quickActions: [
      { q: 'Show me our full platform cost breakdown for this month', icon: '📊', action: 'Cost Breakdown' },
      { q: 'What are our gross margins per service?', icon: '💰', action: 'Profitability' },
      { q: 'How much are we spending on AI API calls?', icon: '🤖', action: 'AI Costs' },
      { q: 'What are our infrastructure costs?', icon: '🏗️', action: 'Infrastructure' },
    ],
    suggestionChips: [],
    footerText: 'Internal Tool · Platform Cost & Profitability Analysis',
    flow: [
      {
        id: 'task',
        question: "What would you like to analyze?",
        field: 'task',
        placeholder: 'Or describe your question about platform costs...',
        options: [
          { emoji: '📊', label: 'Full cost summary', value: 'Show me a complete platform cost summary for this month' },
          { emoji: '💰', label: 'Profitability report', value: 'Generate a profitability report per service' },
          { emoji: '🤖', label: 'AI API costs', value: 'Break down our AI API costs by agent' },
          { emoji: '📦', label: 'Wholesale order costs', value: 'Show wholesale order economics by type and jurisdiction' },
          { emoji: '🏗️', label: 'Infrastructure costs', value: 'What are our monthly infrastructure costs?' },
        ],
      },
      {
        id: 'period',
        question: "What time period?",
        field: 'period',
        placeholder: 'Default: this month',
        options: [
          { label: 'This month', value: 'this month' },
          { label: 'This quarter', value: 'this quarter' },
          { label: 'This year', value: 'this year' },
          { label: 'All time', value: 'all time' },
        ],
      },
    ],
    composePrompt: (a) => `${a.task}${a.period ? ` for ${a.period}` : ''}`,
  },
};

export function getAgentConfig(agentType: string | null): AgentChatConfig {
  if (agentType && agentType in AGENT_CONFIGS) {
    return AGENT_CONFIGS[agentType];
  }
  return AGENT_CONFIGS.default;
}
