import apiClient from './client';

// ── Types ────────────────────────────────────────────────────────────────────

export interface APIKeyResponse {
  id: string;
  key_prefix: string;
  name: string;
  balance_usdc: number;
  total_spent_usdc: number;
  rate_limit: number;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

export interface APIKeyCreateResponse extends APIKeyResponse {
  key: string; // Raw key — shown only once
  warning: string;
}

export interface UsageSummary {
  total_calls: number;
  total_cost_usdc: number;
  by_endpoint: { endpoint: string; calls: number; cost_usdc: number }[];
  by_day: { date: string; calls: number; cost_usdc: number }[];
}

export interface ServicePrice {
  endpoint: string;
  price_usdc: number;
  description: string;
  model?: string;
}

export interface PricingResponse {
  services: ServicePrice[];
  network: string;
  currency: string;
  platform_wallet: string;
  x402_version: number;
  payment_flow: {
    step_1: string;
    step_2: string;
    step_3: string;
  };
  alternative: string;
}

export interface AgentBudget {
  id: string;
  company_id: string;
  agent_id: string;
  budget_usdc: number;
  spent_usdc: number;
  period: string;
  period_start: string;
  updated_at: string;
}

export interface AgentPayment {
  id: string;
  company_id: string;
  from_agent: string;
  to_agent: string;
  amount_usdc: number;
  reason: string;
  task_id?: string;
  request_id?: string;
  created_at: string;
}

// ── Service ──────────────────────────────────────────────────────────────────

export const developerService = {
  // API Key Management
  generateKey: (name: string): Promise<APIKeyCreateResponse> =>
    apiClient.post('/api-keys', { name }),

  listKeys: (): Promise<{ keys: APIKeyResponse[] }> =>
    apiClient.get('/api-keys'),

  revokeKey: (id: string): Promise<void> =>
    apiClient.delete(`/api-keys/${id}`),

  topUpKey: (id: string, amount: number): Promise<{ id: string; balance_usdc: number; message: string }> =>
    apiClient.post(`/api-keys/${id}/topup`, { amount_usdc: amount }),

  // Usage Analytics
  getUsage: (): Promise<UsageSummary> =>
    apiClient.get('/api-keys/usage'),

  // Agent Budgets & Payments
  getAgentBudgets: (): Promise<{ budgets: AgentBudget[] }> =>
    apiClient.get('/agent-budgets'),

  getAgentPayments: (): Promise<{ payments: AgentPayment[] }> =>
    apiClient.get('/agent-payments'),

  // Public pricing (no auth needed)
  getPricing: (): Promise<PricingResponse> =>
    apiClient.get('/x402/api/pricing'),
};
