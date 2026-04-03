'use client';

import { ReportWrapper } from './ReportWrapper';
import {
  formatCurrency,
  formatCurrencyFull,
  calcRunway,
  RunwayModelData,
  exportAsJSON,
  COLORS,
} from '@/lib/reportUtils';

interface RunwayModelProps {
  companyName: string;
  period: string | Date;
  data: RunwayModelData;
}

/**
 * Runway Model Report Component
 * Shows cash projection and runway calculation
 */
export function RunwayModel({ companyName, period, data }: RunwayModelProps) {
  const monthlyBurn = data.monthlyExpenses - data.monthlyRevenue;
  const runwayMonths = calcRunway(data.currentCash, monthlyBurn);

  // Generate projection data
  const projections: { month: number; revenue: number; expenses: number; netCashFlow: number; endingCash: number }[] = [];
  let cash = data.currentCash;

  for (let i = 0; i <= data.projectionMonths; i++) {
    projections.push({
      month: i,
      revenue: data.monthlyRevenue,
      expenses: data.monthlyExpenses,
      netCashFlow: data.monthlyRevenue - data.monthlyExpenses,
      endingCash: cash,
    });
    cash += data.monthlyRevenue - data.monthlyExpenses;
  }

  const handleExport = () => {
    const exportData = {
      companyName,
      period,
      reportType: 'Runway Model',
      data,
      metrics: {
        monthlyBurn,
        runwayMonths,
      },
      projections,
      generatedAt: new Date().toISOString(),
    };
    exportAsJSON(exportData, `runway-model-${Date.now()}.json`);
  };

  return (
    <ReportWrapper
      companyName={companyName}
      reportType="Runway Model & Cash Projection"
      period={period}
      onExport={handleExport}
    >
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <KPICard
          label="Current Cash"
          value={formatCurrency(data.currentCash)}
          color={COLORS.positive}
        />
        <KPICard
          label="Monthly Burn"
          value={formatCurrency(monthlyBurn)}
          color={monthlyBurn > 0 ? COLORS.negative : COLORS.positive}
        />
        <KPICard
          label="Runway"
          value={runwayMonths === Infinity ? '∞' : `${runwayMonths.toFixed(1)} mo`}
          color={runwayMonths > 18 ? COLORS.positive : runwayMonths > 6 ? COLORS.warning : COLORS.negative}
        />
        <KPICard
          label="Monthly Revenue"
          value={formatCurrency(data.monthlyRevenue)}
          color={COLORS.neutral}
        />
      </div>

      {/* Runway Alert */}
      {runwayMonths < 12 && runwayMonths !== Infinity && (
        <div
          className="p-4 rounded-lg mb-8"
          style={{
            backgroundColor: runwayMonths < 6 ? '#FFEBEE' : '#FFF3E0',
            borderLeft: `4px solid ${runwayMonths < 6 ? COLORS.negative : COLORS.warning}`,
          }}
        >
          <p className="font-semibold" style={{ color: runwayMonths < 6 ? COLORS.negative : COLORS.warning }}>
            ⚠️ {runwayMonths < 6 ? 'Critical' : 'Warning'}: Low Runway
          </p>
          <p className="text-sm text-gray-700 mt-1">
            {runwayMonths < 6
              ? 'Your company has less than 6 months of runway. Consider raising capital or reducing burn immediately.'
              : 'Your company has less than 12 months of runway. Start planning your next fundraise or focus on profitability.'}
          </p>
        </div>
      )}

      {/* Monthly Breakdown */}
      <div>
        <h3 className="text-lg font-semibold text-[#1B2A4A] mb-3 pb-2 border-b-2 border-gray-300">
          Monthly Cash Flow Breakdown
        </h3>
        <div className="grid grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-gray-500 mb-1">Monthly Revenue</p>
            <p className="font-semibold text-green-600">{formatCurrency(data.monthlyRevenue)}</p>
          </div>
          <div>
            <p className="text-gray-500 mb-1">Monthly Expenses</p>
            <p className="font-semibold text-red-600">{formatCurrency(data.monthlyExpenses)}</p>
          </div>
          <div>
            <p className="text-gray-500 mb-1">Net Cash Flow</p>
            <p
              className="font-semibold"
              style={{ color: monthlyBurn > 0 ? COLORS.negative : COLORS.positive }}
            >
              {formatCurrency(data.monthlyRevenue - data.monthlyExpenses)}
            </p>
          </div>
          <div>
            <p className="text-gray-500 mb-1">Burn Rate</p>
            <p className="font-semibold" style={{ color: COLORS.negative }}>
              {formatCurrency(monthlyBurn)}
            </p>
          </div>
        </div>
      </div>

      {/* Cash Projection Table */}
      <div>
        <h3 className="text-lg font-semibold text-[#1B2A4A] mb-3 pb-2 border-b-2 border-gray-300">
          {data.projectionMonths}-Month Cash Projection
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-gray-300">
                <th className="text-left py-2 px-3 font-semibold text-gray-700">Month</th>
                <th className="text-right py-2 px-3 font-semibold text-gray-700">Revenue</th>
                <th className="text-right py-2 px-3 font-semibold text-gray-700">Expenses</th>
                <th className="text-right py-2 px-3 font-semibold text-gray-700">Net Cash Flow</th>
                <th className="text-right py-2 px-3 font-semibold text-gray-700">Ending Cash</th>
              </tr>
            </thead>
            <tbody>
              {projections.map((row) => (
                <tr
                  key={row.month}
                  className={`border-b border-gray-100 ${
                    row.endingCash < 0 ? 'bg-red-50' : row.month === 0 ? 'bg-blue-50' : ''
                  }`}
                >
                  <td className="py-2 px-3">{row.month === 0 ? 'Current' : `Month ${row.month}`}</td>
                  <td className="text-right py-2 px-3 text-green-600">
                    {formatCurrencyFull(row.revenue)}
                  </td>
                  <td className="text-right py-2 px-3 text-red-600">
                    {formatCurrencyFull(row.expenses)}
                  </td>
                  <td
                    className="text-right py-2 px-3 font-medium"
                    style={{ color: row.netCashFlow > 0 ? COLORS.positive : COLORS.negative }}
                  >
                    {formatCurrencyFull(row.netCashFlow)}
                  </td>
                  <td
                    className="text-right py-2 px-3 font-semibold"
                    style={{ color: row.endingCash < 0 ? COLORS.negative : COLORS.primary }}
                  >
                    {formatCurrencyFull(row.endingCash)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assumptions */}
      {data.assumptions && data.assumptions.length > 0 && (
        <div className="bg-gray-50 p-4 rounded-lg">
          <h4 className="font-semibold text-gray-700 mb-2">Assumptions</h4>
          <ul className="space-y-1 text-sm text-gray-600">
            {data.assumptions.map((assumption, i) => (
              <li key={i}>• {assumption}</li>
            ))}
          </ul>
        </div>
      )}
    </ReportWrapper>
  );
}

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

function KPICard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-white border-2 border-gray-100 rounded-lg p-4">
      <p className="text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-2xl font-bold" style={{ color }}>
        {value}
      </p>
    </div>
  );
}
