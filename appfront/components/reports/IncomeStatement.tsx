'use client';

import { ReportWrapper } from './ReportWrapper';
import {
  formatCurrency,
  formatCurrencyFull,
  formatPercent,
  COLORS,
  IncomeStatementData,
  exportAsJSON,
} from '@/lib/reportUtils';

interface IncomeStatementProps {
  companyName: string;
  period: string | Date;
  data: IncomeStatementData;
}

/**
 * Income Statement (P&L) Report Component
 */
export function IncomeStatement({ companyName, period, data }: IncomeStatementProps) {
  // Calculate totals
  const totalRevenue = Object.values(data.revenue).reduce((a, b) => a + b, 0);
  const totalCOGS = Object.values(data.cogs).reduce((a, b) => a + b, 0);
  const totalOpEx = Object.values(data.opex).reduce((a, b) => a + b, 0);

  // Calculate metrics
  const grossProfit = totalRevenue - totalCOGS;
  const grossMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const ebitda = grossProfit - totalOpEx;
  const ebitdaMargin = totalRevenue > 0 ? (ebitda / totalRevenue) * 100 : 0;

  const handleExport = () => {
    const exportData = {
      companyName,
      period,
      reportType: 'Income Statement',
      data,
      metrics: {
        totalRevenue,
        totalCOGS,
        totalOpEx,
        grossProfit,
        grossMargin,
        ebitda,
        ebitdaMargin,
      },
      generatedAt: new Date().toISOString(),
    };
    exportAsJSON(exportData, `income-statement-${Date.now()}.json`);
  };

  return (
    <ReportWrapper
      companyName={companyName}
      reportType="Income Statement (P&L)"
      period={period}
      onExport={handleExport}
    >
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <KPICard
          label="Total Revenue"
          value={formatCurrency(totalRevenue)}
          valueRaw={totalRevenue}
          color={COLORS.positive}
        />
        <KPICard
          label="Gross Profit"
          value={formatCurrency(grossProfit)}
          valueRaw={grossProfit}
          subtitle={`${grossMargin.toFixed(1)}% margin`}
          color={grossProfit > 0 ? COLORS.positive : COLORS.negative}
        />
        <KPICard
          label="EBITDA"
          value={formatCurrency(ebitda)}
          valueRaw={ebitda}
          subtitle={`${ebitdaMargin.toFixed(1)}% margin`}
          color={ebitda > 0 ? COLORS.positive : COLORS.negative}
        />
      </div>

      {/* Revenue Section */}
      <Section title="Revenue">
        {Object.entries(data.revenue).map(([category, amount]) => (
          <LineItem
            key={category}
            label={formatLabel(category)}
            value={formatCurrencyFull(amount)}
          />
        ))}
        <LineItem
          label="Total Revenue"
          value={formatCurrencyFull(totalRevenue)}
          isTotal
          isBold
        />
      </Section>

      {/* COGS Section */}
      <Section title="Cost of Goods Sold (COGS)">
        {Object.entries(data.cogs).map(([category, amount]) => (
          <LineItem
            key={category}
            label={formatLabel(category)}
            value={formatCurrencyFull(amount)}
          />
        ))}
        <LineItem
          label="Total COGS"
          value={formatCurrencyFull(totalCOGS)}
          isTotal
          isBold
        />
      </Section>

      {/* Gross Profit */}
      <Section>
        <LineItem
          label="Gross Profit"
          value={formatCurrencyFull(grossProfit)}
          valueColor={grossProfit > 0 ? COLORS.positive : COLORS.negative}
          isTotal
          isBold
        />
        <LineItem
          label="Gross Margin"
          value={`${grossMargin.toFixed(1)}%`}
          isIndented
        />
      </Section>

      {/* Operating Expenses */}
      <Section title="Operating Expenses (OpEx)">
        {Object.entries(data.opex).map(([category, amount]) => (
          <LineItem
            key={category}
            label={formatLabel(category)}
            value={formatCurrencyFull(amount)}
          />
        ))}
        <LineItem
          label="Total OpEx"
          value={formatCurrencyFull(totalOpEx)}
          isTotal
          isBold
        />
      </Section>

      {/* EBITDA */}
      <Section>
        <LineItem
          label="EBITDA"
          value={formatCurrencyFull(ebitda)}
          valueColor={ebitda > 0 ? COLORS.positive : COLORS.negative}
          isTotal
          isBold
        />
        <LineItem
          label="EBITDA Margin"
          value={`${ebitdaMargin.toFixed(1)}%`}
          isIndented
        />
      </Section>
    </ReportWrapper>
  );
}

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

function KPICard({
  label,
  value,
  valueRaw,
  subtitle,
  color,
}: {
  label: string;
  value: string;
  valueRaw: number;
  subtitle?: string;
  color: string;
}) {
  return (
    <div className="bg-white border-2 border-gray-100 rounded-lg p-4">
      <p className="text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-2xl font-bold" style={{ color }}>
        {value}
      </p>
      {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
    </div>
  );
}

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      {title && (
        <div className="pb-2 border-b-2 border-gray-300">
          <h3 className="text-lg font-semibold text-[#1B2A4A]">{title}</h3>
        </div>
      )}
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function LineItem({
  label,
  value,
  valueColor,
  isTotal = false,
  isBold = false,
  isIndented = false,
}: {
  label: string;
  value: string;
  valueColor?: string;
  isTotal?: boolean;
  isBold?: boolean;
  isIndented?: boolean;
}) {
  return (
    <div
      className={`flex justify-between py-2 ${
        isTotal ? 'border-t border-gray-300 pt-3' : ''
      } ${isIndented ? 'pl-8' : ''}`}
    >
      <span className={`text-gray-700 ${isBold ? 'font-semibold' : ''}`}>{label}</span>
      <span
        className={`${isBold ? 'font-semibold' : ''}`}
        style={{ color: valueColor || '#1B2A4A' }}
      >
        {value}
      </span>
    </div>
  );
}

function formatLabel(key: string): string {
  return key
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
