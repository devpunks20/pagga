/**
 * CFO Reports Components
 *
 * Export all financial report components for use throughout the app.
 * These components are used by the CFO Agent to generate visual reports.
 */

export { ReportWrapper } from './ReportWrapper';
export { IncomeStatement } from './IncomeStatement';
export { RunwayModel } from './RunwayModel';
export { TreasuryDashboard } from './TreasuryDashboard';

// Re-export types and utilities for convenience
export type {
  ReportMetadata,
  IncomeStatementData,
  RunwayModelData,
  TreasuryData,
  KPIData,
} from '@/lib/reportUtils';

export {
  formatCurrency,
  formatCurrencyFull,
  formatPercent,
  formatNegative,
  formatReportDate,
  formatDateRange,
  COLORS,
  calcPercentChange,
  calcRunway,
  calcGrossMargin,
  calcEbitdaMargin,
  calcBurnRate,
  exportAsJSON,
  printReport,
} from '@/lib/reportUtils';
