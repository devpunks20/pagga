/**
 * Financial Analytics API Service
 * Handles financial accounts, transactions, analytics, and insights
 */

import { apiClient } from './client';

/**
 * Financial Analytics Types
 */
export interface FinancialAccount {
  id: number;
  externalId: string;
  userId: string;
  accountType: 'bank' | 'crypto_wallet' | 'credit_card' | 'investment';
  accountName: string;
  institutionName?: string;
  lastFour?: string;
  currency: string;
  currentBalance: number;
  availableBalance?: number;
  plaidAccessToken?: string;
  plaidAccountId?: string;
  blockchain?: string;
  walletAddress?: string;
  isActive: boolean;
  lastSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: number;
  externalId: string;
  accountId: number;
  account: FinancialAccount;
  transactionType: 'credit' | 'debit' | 'transfer';
  amount: number;
  currency: string;
  description?: string;
  category?: string;
  merchantName?: string;
  date: string;
  blockchain?: string;
  transactionHash?: string;
  fromAddress?: string;
  toAddress?: string;
  gasUsed?: number;
  isPending: boolean;
  createdAt: string;
}

export interface BalanceSnapshot {
  id: number;
  accountId: number;
  balance: number;
  date: string;
  createdAt: string;
}

export interface CashFlowSummary {
  date: string;
  totalInflow: number;
  totalOutflow: number;
  netCashFlow: number;
  byCategory: Record<string, {
    inflow: number;
    outflow: number;
    net: number;
  }>;
}

export interface FinancialInsight {
  id: number;
  externalId: string;
  userId: string;
  insightType: 'spending_pattern' | 'savings_opportunity' | 'risk_alert' | 'tax_optimization' | 'investment_suggestion';
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical';
  actionRequired: boolean;
  actionUrl?: string;
  metadata?: Record<string, any>;
  isDismissed: boolean;
  createdAt: string;
}

export interface HealthScore {
  id: number;
  userId: string;
  score: number;
  factors: {
    cashFlowHealth: number;
    savingsRate: number;
    debtToIncome: number;
    expenseStability: number;
    emergencyFundMonths: number;
  };
  recommendations: string[];
  date: string;
  createdAt: string;
}

export interface ConnectBankRequest {
  publicToken: string;
  institutionName: string;
  accounts: Array<{
    accountId: string;
    accountName: string;
    accountType: string;
    lastFour: string;
  }>;
}

export interface ConnectBankResponse {
  accounts: FinancialAccount[];
  message: string;
}

export interface ConnectWalletRequest {
  blockchain: string;
  walletAddress: string;
  walletName?: string;
}

export interface SyncAccountRequest {
  accountId: string;
}

export interface SyncAccountResponse {
  account: FinancialAccount;
  newTransactions: number;
  lastSyncedAt: string;
}

export interface AnalyticsParams {
  startDate?: string;
  endDate?: string;
  accountIds?: string[];
  groupBy?: 'day' | 'week' | 'month' | 'year';
}

export interface CashFlowAnalytics {
  period: {
    startDate: string;
    endDate: string;
  };
  summary: {
    totalInflow: number;
    totalOutflow: number;
    netCashFlow: number;
    averageDaily: number;
  };
  byPeriod: CashFlowSummary[];
  byCategory: Record<string, {
    inflow: number;
    outflow: number;
    net: number;
  }>;
  trends: {
    inflowTrend: 'increasing' | 'decreasing' | 'stable';
    outflowTrend: 'increasing' | 'decreasing' | 'stable';
    inflowChange: number;
    outflowChange: number;
  };
}

export interface SpendingAnalytics {
  period: {
    startDate: string;
    endDate: string;
  };
  totalSpending: number;
  byCategory: Record<string, {
    amount: number;
    count: number;
    percentage: number;
  }>;
  topMerchants: Array<{
    merchantName: string;
    amount: number;
    count: number;
  }>;
  averageTransaction: number;
  largestTransaction: Transaction;
}

export interface BalanceHistoryResponse {
  accounts: Array<{
    account: FinancialAccount;
    snapshots: BalanceSnapshot[];
  }>;
  totalBalance: Array<{
    date: string;
    balance: number;
  }>;
}

export interface ExportRequest {
  format: 'csv' | 'pdf' | 'excel';
  startDate?: string;
  endDate?: string;
  accountIds?: string[];
  includeCharts?: boolean;
}

/**
 * Financial Analytics Service
 */
export class FinancialAnalyticsService {
  // ==================== Accounts ====================

  /**
   * Get all financial accounts
   * @returns List of accounts
   */
  async getAccounts(): Promise<FinancialAccount[]> {
    const response = await apiClient.get<{ accounts: FinancialAccount[] }>('/financial/accounts');
    return response.accounts || [];
  }

  /**
   * Get account by ID
   * @param accountId Account ID
   * @returns Account details
   */
  async getAccountById(accountId: string): Promise<FinancialAccount> {
    return apiClient.get<FinancialAccount>(`/financial/accounts/${accountId}`);
  }

  /**
   * Connect bank account via Plaid
   * @param request Bank connection request
   * @returns Connected accounts
   */
  async connectBank(request: ConnectBankRequest): Promise<ConnectBankResponse> {
    return apiClient.post<ConnectBankResponse>('/financial/accounts/bank/connect', request);
  }

  /**
   * Connect crypto wallet
   * @param request Wallet connection request
   * @returns Connected wallet account
   */
  async connectWallet(request: ConnectWalletRequest): Promise<FinancialAccount> {
    return apiClient.post<FinancialAccount>('/financial/accounts/wallet/connect', request);
  }

  /**
   * Sync account transactions
   * @param accountId Account ID
   * @returns Sync response
   */
  async syncAccount(accountId: string): Promise<SyncAccountResponse> {
    return apiClient.post<SyncAccountResponse>(`/financial/accounts/${accountId}/sync`);
  }

  /**
   * Delete account
   * @param accountId Account ID
   */
  async deleteAccount(accountId: string): Promise<void> {
    return apiClient.delete<void>(`/financial/accounts/${accountId}`);
  }

  // ==================== Transactions ====================

  /**
   * Get all transactions
   * @param params Query parameters
   * @returns List of transactions
   */
  async getTransactions(params?: {
    accountId?: string;
    startDate?: string;
    endDate?: string;
    category?: string;
    limit?: number;
    offset?: number;
  }): Promise<Transaction[]> {
    const response = await apiClient.get<{ transactions: Transaction[] }>(
      '/financial/transactions',
      params
    );
    return response.transactions || [];
  }

  /**
   * Get transaction by ID
   * @param transactionId Transaction ID
   * @returns Transaction details
   */
  async getTransactionById(transactionId: string): Promise<Transaction> {
    return apiClient.get<Transaction>(`/financial/transactions/${transactionId}`);
  }

  /**
   * Categorize transaction
   * @param transactionId Transaction ID
   * @param category Category name
   * @returns Updated transaction
   */
  async categorizeTransaction(transactionId: string, category: string): Promise<Transaction> {
    return apiClient.put<Transaction>(`/financial/transactions/${transactionId}/categorize`, {
      category,
    });
  }

  // ==================== Analytics ====================

  /**
   * Get cash flow analytics
   * @param params Analytics parameters
   * @returns Cash flow analytics
   */
  async getCashFlowAnalytics(params?: AnalyticsParams): Promise<CashFlowAnalytics> {
    return apiClient.get<CashFlowAnalytics>('/financial/analytics/cash-flow', params);
  }

  /**
   * Get spending analytics
   * @param params Analytics parameters
   * @returns Spending analytics
   */
  async getSpendingAnalytics(params?: AnalyticsParams): Promise<SpendingAnalytics> {
    return apiClient.get<SpendingAnalytics>('/financial/analytics/spending', params);
  }

  /**
   * Get balance history
   * @param params Analytics parameters
   * @returns Balance history
   */
  async getBalanceHistory(params?: AnalyticsParams): Promise<BalanceHistoryResponse> {
    return apiClient.get<BalanceHistoryResponse>('/financial/analytics/balance-history', params);
  }

  // ==================== Insights ====================

  /**
   * Get all financial insights
   * @param dismissed Include dismissed insights
   * @returns List of insights
   */
  async getInsights(dismissed?: boolean): Promise<FinancialInsight[]> {
    const response = await apiClient.get<{ insights: FinancialInsight[] }>(
      '/financial/insights',
      { dismissed }
    );
    return response.insights || [];
  }

  /**
   * Generate new insights using AI
   * @returns Newly generated insights
   */
  async generateInsights(): Promise<FinancialInsight[]> {
    const response = await apiClient.post<{ insights: FinancialInsight[] }>(
      '/financial/insights/generate'
    );
    return response.insights || [];
  }

  /**
   * Dismiss insight
   * @param insightId Insight ID
   */
  async dismissInsight(insightId: string): Promise<void> {
    return apiClient.post<void>(`/financial/insights/${insightId}/dismiss`);
  }

  // ==================== Health Score ====================

  /**
   * Get current financial health score
   * @returns Health score
   */
  async getHealthScore(): Promise<HealthScore> {
    return apiClient.get<HealthScore>('/financial/health-score');
  }

  /**
   * Get health score history
   * @param months Number of months to retrieve
   * @returns Historical health scores
   */
  async getHealthScoreHistory(months?: number): Promise<HealthScore[]> {
    const response = await apiClient.get<{ scores: HealthScore[] }>(
      '/financial/health-score/history',
      { months }
    );
    return response.scores || [];
  }

  /**
   * Recalculate health score
   * @returns Updated health score
   */
  async recalculateHealthScore(): Promise<HealthScore> {
    return apiClient.post<HealthScore>('/financial/health-score/recalculate');
  }

  // ==================== Exports ====================

  /**
   * Export financial data
   * @param request Export request
   * @returns File blob
   */
  async exportData(request: ExportRequest): Promise<Blob> {
    const response = await apiClient.getAxiosInstance().post('/financial/export', request, {
      responseType: 'blob',
    });
    return response.data;
  }

  // ==================== Helper Methods ====================

  /**
   * Get total balance across all accounts
   * @returns Total balance
   */
  async getTotalBalance(): Promise<number> {
    const accounts = await this.getAccounts();
    return accounts.reduce((sum, account) => sum + account.currentBalance, 0);
  }

  /**
   * Get accounts by type
   * @param type Account type
   * @returns Filtered accounts
   */
  async getAccountsByType(type: 'bank' | 'crypto_wallet' | 'credit_card' | 'investment'): Promise<FinancialAccount[]> {
    const accounts = await this.getAccounts();
    return accounts.filter(account => account.accountType === type);
  }

  /**
   * Get recent transactions
   * @param limit Number of transactions
   * @returns Recent transactions
   */
  async getRecentTransactions(limit: number = 10): Promise<Transaction[]> {
    return this.getTransactions({ limit });
  }

  /**
   * Get pending transactions
   * @returns Pending transactions
   */
  async getPendingTransactions(): Promise<Transaction[]> {
    const transactions = await this.getTransactions();
    return transactions.filter(t => t.isPending);
  }
}

// Export singleton instance
export const financialAnalyticsService = new FinancialAnalyticsService();
export default financialAnalyticsService;
