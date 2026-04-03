/**
 * Report Generation Utilities
 *
 * Helper functions for formatting financial data in CFO reports.
 * Uses Pagga brand colors and professional formatting standards.
 */

// ============================================================================
// FORMATTING FUNCTIONS
// ============================================================================

/**
 * Format currency with K/M suffixes
 * @example formatCurrency(125000) => "$125.0K"
 * @example formatCurrency(1500000) => "$1.5M"
 */
export function formatCurrency(amount: number): string {
  const absAmount = Math.abs(amount);
  const isNegative = amount < 0;

  let formatted: string;

  if (absAmount >= 1000000) {
    formatted = `$${(absAmount / 1000000).toFixed(1)}M`;
  } else if (absAmount >= 1000) {
    formatted = `$${(absAmount / 1000).toFixed(1)}K`;
  } else {
    formatted = `$${absAmount.toFixed(0)}`;
  }

  return isNegative ? `(${formatted})` : formatted;
}

/**
 * Format currency with full precision (no K/M)
 * @example formatCurrencyFull(125000) => "$125,000.00"
 */
export function formatCurrencyFull(amount: number): string {
  const isNegative = amount < 0;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));

  return isNegative ? `(${formatted})` : formatted;
}

/**
 * Format percentage
 * @example formatPercent(0.1562) => "15.6%"
 * @example formatPercent(0.1562, 2) => "15.62%"
 */
export function formatPercent(value: number, decimals: number = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

/**
 * Format negative numbers in parentheses
 * @example formatNegative(-1500) => "(1,500)"
 */
export function formatNegative(value: number): string {
  if (value >= 0) {
    return value.toLocaleString('en-US');
  }
  return `(${Math.abs(value).toLocaleString('en-US')})`;
}

/**
 * Format date for report headers
 * @example formatReportDate(new Date('2026-01-15')) => "January 2026"
 */
export function formatReportDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
  }).format(date);
}

/**
 * Format date range for reports
 * @example formatDateRange(start, end) => "Jan 1, 2026 - Jan 31, 2026"
 */
export function formatDateRange(start: Date, end: Date): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

// ============================================================================
// COLOR UTILITIES
// ============================================================================

/**
 * Pagga Brand Colors
 */
export const COLORS = {
  primary: '#1B2A4A',      // Navy blue
  positive: '#2E7D32',     // Green
  negative: '#D32F2F',     // Red
  warning: '#E65100',      // Orange
  neutral: '#616161',      // Gray
  border: '#E0E0E0',       // Light gray
  background: '#FAFAFA',   // Off-white
};

/**
 * Get color class based on value (positive/negative)
 */
export function getValueColor(value: number): string {
  if (value > 0) return COLORS.positive;
  if (value < 0) return COLORS.negative;
  return COLORS.neutral;
}

/**
 * Get background color for KPI cards based on value
 */
export function getKPIBackgroundColor(value: number, threshold: number = 0): string {
  if (value > threshold) return '#E8F5E9'; // Light green
  if (value < threshold) return '#FFEBEE'; // Light red
  return '#F5F5F5'; // Light gray
}

// ============================================================================
// CALCULATION UTILITIES
// ============================================================================

/**
 * Calculate percentage change
 * @example calcPercentChange(100, 150) => 0.5 (50% increase)
 */
export function calcPercentChange(oldValue: number, newValue: number): number {
  if (oldValue === 0) return newValue > 0 ? 1 : 0;
  return (newValue - oldValue) / Math.abs(oldValue);
}

/**
 * Calculate runway in months
 * @param cashBalance Current cash balance
 * @param monthlyBurn Monthly burn rate (positive number)
 * @returns Number of months of runway
 */
export function calcRunway(cashBalance: number, monthlyBurn: number): number {
  if (monthlyBurn <= 0) return Infinity;
  return cashBalance / monthlyBurn;
}

/**
 * Calculate gross margin
 */
export function calcGrossMargin(revenue: number, cogs: number): number {
  if (revenue === 0) return 0;
  return (revenue - cogs) / revenue;
}

/**
 * Calculate EBITDA margin
 */
export function calcEbitdaMargin(ebitda: number, revenue: number): number {
  if (revenue === 0) return 0;
  return ebitda / revenue;
}

/**
 * Calculate burn rate from cash flow
 */
export function calcBurnRate(cashFlows: number[]): number {
  if (cashFlows.length === 0) return 0;
  const totalBurn = cashFlows.reduce((sum, flow) => sum + (flow < 0 ? Math.abs(flow) : 0), 0);
  return totalBurn / cashFlows.length;
}

// ============================================================================
// REPORT DATA TYPES
// ============================================================================

export interface ReportMetadata {
  companyName: string;
  reportType: string;
  period: string;
  generatedAt: Date;
  generatedBy?: string;
}

export interface IncomeStatementData {
  revenue: {
    [category: string]: number;
  };
  cogs: {
    [category: string]: number;
  };
  opex: {
    [category: string]: number;
  };
}

export interface RunwayModelData {
  currentCash: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
  projectionMonths: number;
  assumptions?: string[];
}

export interface TreasuryData {
  wallets: Array<{
    chain: string;
    address: string;
    tokens: Array<{
      symbol: string;
      balance: number;
      valueUsd: number;
    }>;
  }>;
  totalValueUsd: number;
}

export interface KPIData {
  [category: string]: Array<{
    label: string;
    value: number;
    format: 'currency' | 'percent' | 'number';
    trend?: number; // Percentage change
  }>;
}

// ============================================================================
// REPORT VALIDATION
// ============================================================================

/**
 * Validate income statement data
 */
export function validateIncomeStatement(data: IncomeStatementData): boolean {
  return (
    data.revenue &&
    Object.keys(data.revenue).length > 0 &&
    data.cogs &&
    data.opex &&
    Object.keys(data.opex).length > 0
  );
}

/**
 * Validate runway model data
 */
export function validateRunwayModel(data: RunwayModelData): boolean {
  return (
    typeof data.currentCash === 'number' &&
    data.currentCash > 0 &&
    typeof data.monthlyExpenses === 'number' &&
    data.monthlyExpenses > 0
  );
}

// ============================================================================
// EXPORT UTILITIES
// ============================================================================

/**
 * Export report data as JSON
 */
export function exportAsJSON(data: any, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Print report
 */
export function printReport(): void {
  window.print();
}
