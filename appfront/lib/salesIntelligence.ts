/**
 * Sales Intelligence Cycle
 *
 * Bi-weekly questionnaires for agents and humans to drive growth optimization.
 * Based on the CFO Reports skill specification.
 */

// ============================================================================
// TYPES
// ============================================================================

export interface AgentQuestionnaire {
  id: string;
  agentType: 'cfo' | 'legal' | 'compliance' | 'payroll' | 'analytics';
  cycle: number; // Bi-weekly cycle number
  createdAt: Date;
  completedAt?: Date;
  questions: AgentQuestion[];
  responses: AgentQuestionResponse[];
}

export interface AgentQuestion {
  id: string;
  question: string;
  category: 'performance' | 'blockers' | 'opportunities' | 'requests';
  required: boolean;
}

export interface AgentQuestionResponse {
  questionId: string;
  answer: string;
  confidence?: number; // 1-10 scale
  metadata?: Record<string, any>;
}

export interface HumanQuestionnaire {
  id: string;
  userId: string;
  cycle: number;
  createdAt: Date;
  completedAt?: Date;
  questions: HumanQuestion[];
  responses: HumanQuestionResponse[];
}

export interface HumanQuestion {
  id: string;
  question: string;
  category: 'growth' | 'product' | 'sales' | 'fundraising' | 'hiring';
  required: boolean;
  inputType: 'text' | 'number' | 'select' | 'multiselect';
  options?: string[];
}

export interface HumanQuestionResponse {
  questionId: string;
  answer: string | string[] | number;
  notes?: string;
}

export interface SalesIntelligenceCycle {
  cycleNumber: number;
  startDate: Date;
  endDate: Date;
  agentQuestionnaires: AgentQuestionnaire[];
  humanQuestionnaires: HumanQuestionnaire[];
  status: 'pending' | 'in_progress' | 'completed';
}

// ============================================================================
// AGENT QUESTIONNAIRES
// ============================================================================

/**
 * Default agent self-assessment questions
 */
export const AGENT_QUESTIONS: Record<string, AgentQuestion[]> = {
  cfo: [
    {
      id: 'cfo-1',
      question: 'What financial metrics did you analyze this cycle?',
      category: 'performance',
      required: true,
    },
    {
      id: 'cfo-2',
      question: 'What blockers prevented you from delivering better financial insights?',
      category: 'blockers',
      required: true,
    },
    {
      id: 'cfo-3',
      question: 'What revenue optimization opportunities did you identify?',
      category: 'opportunities',
      required: true,
    },
    {
      id: 'cfo-4',
      question: 'What data or tools do you need to improve financial forecasting?',
      category: 'requests',
      required: false,
    },
    {
      id: 'cfo-5',
      question: 'Rate your confidence in the runway projections you provided (1-10)',
      category: 'performance',
      required: true,
    },
  ],
  legal: [
    {
      id: 'legal-1',
      question: 'What legal documents did you generate or review this cycle?',
      category: 'performance',
      required: true,
    },
    {
      id: 'legal-2',
      question: 'What compliance risks did you identify?',
      category: 'blockers',
      required: true,
    },
    {
      id: 'legal-3',
      question: 'What contract optimization opportunities exist?',
      category: 'opportunities',
      required: false,
    },
  ],
  compliance: [
    {
      id: 'compliance-1',
      question: 'How many KYC/AML checks did you perform this cycle?',
      category: 'performance',
      required: true,
    },
    {
      id: 'compliance-2',
      question: 'What regulatory changes should the team be aware of?',
      category: 'blockers',
      required: true,
    },
    {
      id: 'compliance-3',
      question: 'What compliance automation opportunities did you identify?',
      category: 'opportunities',
      required: false,
    },
  ],
  payroll: [
    {
      id: 'payroll-1',
      question: 'How many payments did you process this cycle?',
      category: 'performance',
      required: true,
    },
    {
      id: 'payroll-2',
      question: 'What payment delays or issues occurred?',
      category: 'blockers',
      required: true,
    },
    {
      id: 'payroll-3',
      question: 'What payroll optimizations can reduce costs or time?',
      category: 'opportunities',
      required: false,
    },
  ],
  analytics: [
    {
      id: 'analytics-1',
      question: 'What key insights did you discover from data analysis this cycle?',
      category: 'performance',
      required: true,
    },
    {
      id: 'analytics-2',
      question: 'What data quality issues blocked analysis?',
      category: 'blockers',
      required: true,
    },
    {
      id: 'analytics-3',
      question: 'What new metrics or dashboards would improve decision-making?',
      category: 'requests',
      required: false,
    },
  ],
};

// ============================================================================
// HUMAN QUESTIONNAIRES
// ============================================================================

/**
 * Default human growth questionnaires
 */
export const HUMAN_QUESTIONS: HumanQuestion[] = [
  {
    id: 'human-1',
    question: 'What is your primary growth goal for the next 2 weeks?',
    category: 'growth',
    required: true,
    inputType: 'select',
    options: ['Revenue growth', 'User acquisition', 'Fundraising', 'Product launch', 'Hiring', 'Other'],
  },
  {
    id: 'human-2',
    question: 'How many new customers/users do you aim to acquire in the next 2 weeks?',
    category: 'sales',
    required: true,
    inputType: 'number',
  },
  {
    id: 'human-3',
    question: 'What is your target revenue for the next 2 weeks?',
    category: 'sales',
    required: false,
    inputType: 'number',
  },
  {
    id: 'human-4',
    question: 'Are you currently fundraising?',
    category: 'fundraising',
    required: true,
    inputType: 'select',
    options: ['Yes - actively raising', 'Yes - preparing to raise', 'No', 'Just closed a round'],
  },
  {
    id: 'human-5',
    question: 'What product features are you shipping in the next 2 weeks?',
    category: 'product',
    required: false,
    inputType: 'text',
  },
  {
    id: 'human-6',
    question: 'Are you planning to hire in the next 2 weeks?',
    category: 'hiring',
    required: true,
    inputType: 'select',
    options: ['Yes', 'No', 'Interviewing candidates'],
  },
  {
    id: 'human-7',
    question: 'What are your biggest blockers right now?',
    category: 'growth',
    required: true,
    inputType: 'multiselect',
    options: [
      'Cash flow / runway',
      'Product-market fit',
      'Technical debt',
      'Hiring challenges',
      'Customer acquisition cost',
      'Regulatory compliance',
      'Other',
    ],
  },
  {
    id: 'human-8',
    question: 'How can Pagga agents better support your growth goals?',
    category: 'growth',
    required: false,
    inputType: 'text',
  },
];

// ============================================================================
// CYCLE MANAGEMENT
// ============================================================================

/**
 * Calculate the current bi-weekly cycle number based on a start date
 */
export function getCurrentCycleNumber(startDate: Date = new Date('2026-01-01')): number {
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - startDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.floor(diffDays / 14) + 1;
}

/**
 * Get the start and end dates for a given cycle
 */
export function getCycleDates(cycleNumber: number, startDate: Date = new Date('2026-01-01')): {
  startDate: Date;
  endDate: Date;
} {
  const cycleStartDays = (cycleNumber - 1) * 14;
  const start = new Date(startDate);
  start.setDate(start.getDate() + cycleStartDays);

  const end = new Date(start);
  end.setDate(end.getDate() + 13); // 14 days total (0-13)

  return { startDate: start, endDate: end };
}

/**
 * Check if it's time to trigger a new cycle questionnaire
 */
export function shouldTriggerCycle(lastCycleNumber: number): boolean {
  const currentCycle = getCurrentCycleNumber();
  return currentCycle > lastCycleNumber;
}

/**
 * Create a new agent questionnaire for the current cycle
 */
export function createAgentQuestionnaire(
  agentType: 'cfo' | 'legal' | 'compliance' | 'payroll' | 'analytics'
): AgentQuestionnaire {
  const cycleNumber = getCurrentCycleNumber();
  const questions = AGENT_QUESTIONS[agentType] || [];

  return {
    id: `${agentType}-cycle-${cycleNumber}-${Date.now()}`,
    agentType,
    cycle: cycleNumber,
    createdAt: new Date(),
    questions,
    responses: [],
  };
}

/**
 * Create a new human questionnaire for the current cycle
 */
export function createHumanQuestionnaire(userId: string): HumanQuestionnaire {
  const cycleNumber = getCurrentCycleNumber();

  return {
    id: `human-${userId}-cycle-${cycleNumber}-${Date.now()}`,
    userId,
    cycle: cycleNumber,
    createdAt: new Date(),
    questions: HUMAN_QUESTIONS,
    responses: [],
  };
}

/**
 * Create a full sales intelligence cycle
 */
export function createSalesIntelligenceCycle(
  userId: string,
  agentTypes: Array<'cfo' | 'legal' | 'compliance' | 'payroll' | 'analytics'>
): SalesIntelligenceCycle {
  const cycleNumber = getCurrentCycleNumber();
  const { startDate, endDate } = getCycleDates(cycleNumber);

  return {
    cycleNumber,
    startDate,
    endDate,
    agentQuestionnaires: agentTypes.map(createAgentQuestionnaire),
    humanQuestionnaires: [createHumanQuestionnaire(userId)],
    status: 'pending',
  };
}

// ============================================================================
// RESPONSE VALIDATION
// ============================================================================

/**
 * Validate that all required questions have been answered
 */
export function validateAgentQuestionnaire(questionnaire: AgentQuestionnaire): boolean {
  const requiredQuestions = questionnaire.questions.filter((q) => q.required);
  const answeredQuestionIds = new Set(questionnaire.responses.map((r) => r.questionId));

  return requiredQuestions.every((q) => answeredQuestionIds.has(q.id));
}

/**
 * Validate human questionnaire responses
 */
export function validateHumanQuestionnaire(questionnaire: HumanQuestionnaire): boolean {
  const requiredQuestions = questionnaire.questions.filter((q) => q.required);
  const answeredQuestionIds = new Set(questionnaire.responses.map((r) => r.questionId));

  return requiredQuestions.every((q) => answeredQuestionIds.has(q.id));
}

// ============================================================================
// STORAGE KEYS (for localStorage)
// ============================================================================

export const STORAGE_KEYS = {
  CURRENT_CYCLE: 'pagga_sales_intelligence_current_cycle',
  AGENT_QUESTIONNAIRES: 'pagga_agent_questionnaires',
  HUMAN_QUESTIONNAIRES: 'pagga_human_questionnaires',
  LAST_CYCLE_TRIGGER: 'pagga_last_cycle_trigger',
};
