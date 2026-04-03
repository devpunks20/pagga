import apiClient from './client';

// ── Types mirroring backend WalletAnalysis response ─────────────────────────

export interface WalletAnalysisReport {
  address: string;
  network: string;
  analyzed_at: string;
  balance: WalletBalance;
  transaction_kpis: TransactionKPIs;
  cash_flow: WalletCashFlow;
  monthly_activity: MonthlyActivityBucket[];
  top_counterparties: TopCounterparties;
  token_activity: TokenActivityEntry[];
  programs_used: ProgramUsage[];
  largest_transactions: LargestTransactions;
  ai_suggestions?: AISuggestions;
  sample_coverage: SampleCoverage;
}

export interface WalletBalance {
  address: string;
  sol_balance: number;
  usdc_balance: number;
  total_usd: number;
  network: string;
  token_accounts?: TokenAccount[];
}

export interface TokenAccount {
  mint: string;
  token_symbol: string;
  balance: number;
  decimals: number;
  usd_value: number;
}

export interface TransactionKPIs {
  total_transactions: number;
  success_count: number;
  failed_count: number;
  success_rate: number;
  avg_per_day: number;
  total_fees: number;
  first_tx_timestamp: number;
  last_tx_timestamp: number;
  active_days: number;
}

export interface WalletCashFlow {
  total_inflow: number;
  total_outflow: number;
  net_flow: number;
  inflow_count: number;
  outflow_count: number;
}

export interface MonthlyActivityBucket {
  month: string;
  inflow: number;
  outflow: number;
  tx_count: number;
  fees: number;
}

export interface CounterpartyEntry {
  address: string;
  label?: string;
  total_value: number;
  tx_count: number;
  last_seen: number;
}

export interface TopCounterparties {
  inbound: CounterpartyEntry[];
  outbound: CounterpartyEntry[];
}

export interface LargestTransactions {
  inbound: TransferRecord[];
  outbound: TransferRecord[];
}

export interface TransferRecord {
  address: string;
  amount: number;
  timestamp: number;
}

export interface TokenActivityEntry {
  mint: string;
  symbol: string;
  total_volume: number;
  tx_count: number;
  balance: number;
}

export interface ProgramUsage {
  program_id: string;
  label?: string;
  tx_count: number;
}

export interface AISuggestions {
  payroll_patterns: string[];
  automation_opportunities: string[];
  risk_flags: string[];
  counterparty_insights: string[];
}

export interface SampleCoverage {
  total_signatures: number;
  sampled_txs: number;
  parsed_txs: number;
}

// ── Service ─────────────────────────────────────────────────────────────────

export const walletAnalysisService = {
  analyzeWallet: (address: string): Promise<WalletAnalysisReport> =>
    apiClient.post(`/solana/wallets/${address}/analyze`, undefined, { timeout: 120000 }),
};
