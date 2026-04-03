import apiClient from './client';

export interface TreasuryBalance {
  token: string;
  balance: number;
  usd: number;
}

export interface TreasuryWallet {
  id: number;
  address: string;
  network: string;
  chain_type: string;
  label: string;
  balances: TreasuryBalance[];
}

export interface TreasuryTransaction {
  id: string;
  type: 'inflow' | 'outflow';
  amount: number;
  token: string;
  category: string;
  description: string;
  status: string;
  created_at: string;
}

export interface TreasuryOverview {
  wallets: TreasuryWallet[];
  total_balance_usd: number;
  recent_transactions: TreasuryTransaction[];
  x402_enabled: boolean;
  x402_network: string;
  x402_supported_tokens: string[];
}

export interface SeedTreasuryResponse {
  status: string;
  message: string;
  wallet_address: string;
  network: string;
  airdrop_signature: string;
  transactions_seeded: number;
  usdc_balance: number;
  sol_balance: number;
}

export const treasuryService = {
  getOverview: (): Promise<TreasuryOverview> =>
    apiClient.get('/treasury/overview'),

  getTransactions: (page = 1, limit = 20, category?: string): Promise<{
    transactions: TreasuryTransaction[];
    total: number;
    page: number;
    limit: number;
  }> =>
    apiClient.get('/treasury/transactions', { page, limit, ...(category ? { category } : {}) }),

  getWallets: (): Promise<{ wallets: TreasuryWallet[] }> =>
    apiClient.get('/treasury/wallets'),

  seedTreasury: (): Promise<SeedTreasuryResponse> =>
    apiClient.post('/treasury/seed'),

  sendPayment: (data: {
    recipient: string;
    amount: number;
    token: string;
    description?: string;
  }): Promise<{
    status: string;
    tx_hash: string;
    from: string;
    to: string;
    amount: number;
    token: string;
    explorer: string;
  }> => apiClient.post('/treasury/send', data),

  requestPayment: (data: {
    from: string;
    amount: number;
    description?: string;
    due_date?: string;
  }): Promise<{
    status: string;
    invoice_id: string;
    invoice_number: string;
    payment_link: string;
    amount: number;
    token: string;
    from: string;
    due_date: string;
  }> => apiClient.post('/treasury/request', data),
};
