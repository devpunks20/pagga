'use client';

import { ReportWrapper } from './ReportWrapper';
import {
  formatCurrency,
  formatCurrencyFull,
  TreasuryData,
  exportAsJSON,
  COLORS,
} from '@/lib/reportUtils';

interface TreasuryDashboardProps {
  companyName: string;
  period: string | Date;
  data: TreasuryData;
}

/**
 * Treasury Dashboard Report Component
 * Shows multi-chain wallet balances and total treasury value
 */
export function TreasuryDashboard({ companyName, period, data }: TreasuryDashboardProps) {
  const handleExport = () => {
    const exportData = {
      companyName,
      period,
      reportType: 'Treasury Dashboard',
      data,
      generatedAt: new Date().toISOString(),
    };
    exportAsJSON(exportData, `treasury-dashboard-${Date.now()}.json`);
  };

  // Get top tokens by value
  const allTokens: Array<{ symbol: string; balance: number; valueUsd: number; chain: string }> = [];
  data.wallets.forEach((wallet) => {
    wallet.tokens.forEach((token) => {
      const existing = allTokens.find((t) => t.symbol === token.symbol);
      if (existing) {
        existing.balance += token.balance;
        existing.valueUsd += token.valueUsd;
      } else {
        allTokens.push({
          symbol: token.symbol,
          balance: token.balance,
          valueUsd: token.valueUsd,
          chain: wallet.chain,
        });
      }
    });
  });

  const topTokens = allTokens.sort((a, b) => b.valueUsd - a.valueUsd).slice(0, 5);

  return (
    <ReportWrapper
      companyName={companyName}
      reportType="Treasury Dashboard"
      period={period}
      onExport={handleExport}
    >
      {/* Total Treasury Value */}
      <div className="bg-gradient-to-br from-purple-600 to-purple-500 text-white rounded-lg p-6 mb-8">
        <p className="text-sm opacity-90 mb-2">Total Treasury Value</p>
        <p className="text-4xl font-bold">{formatCurrency(data.totalValueUsd)}</p>
        <p className="text-xs opacity-75 mt-2">Across {data.wallets.length} wallet(s)</p>
      </div>

      {/* Top Holdings */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-[#1B2A4A] mb-3 pb-2 border-b-2 border-gray-300">
          Top Holdings
        </h3>
        <div className="grid grid-cols-1 gap-3">
          {topTokens.map((token) => {
            const percentage = (token.valueUsd / data.totalValueUsd) * 100;
            return (
              <div
                key={token.symbol}
                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-white font-bold">
                      {token.symbol.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{token.symbol}</p>
                      <p className="text-sm text-gray-500">
                        {token.balance.toLocaleString()} {token.symbol}
                      </p>
                    </div>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-gradient-to-r from-purple-500 to-cyan-500 h-2 rounded-full"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
                <div className="ml-6 text-right">
                  <p className="font-semibold text-gray-900">{formatCurrency(token.valueUsd)}</p>
                  <p className="text-sm text-gray-500">{percentage.toFixed(1)}%</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Wallet Breakdown */}
      <div>
        <h3 className="text-lg font-semibold text-[#1B2A4A] mb-3 pb-2 border-b-2 border-gray-300">
          Wallet Breakdown
        </h3>
        <div className="space-y-6">
          {data.wallets.map((wallet, index) => {
            const walletTotal = wallet.tokens.reduce((sum, token) => sum + token.valueUsd, 0);
            const walletPercentage = (walletTotal / data.totalValueUsd) * 100;

            return (
              <div key={index} className="border-2 border-gray-100 rounded-lg p-4">
                {/* Wallet Header */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg font-semibold text-gray-900">{wallet.chain}</span>
                      <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-full font-medium">
                        {wallet.tokens.length} token{wallet.tokens.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 font-mono">{wallet.address}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-gray-900">{formatCurrency(walletTotal)}</p>
                    <p className="text-sm text-gray-500">{walletPercentage.toFixed(1)}%</p>
                  </div>
                </div>

                {/* Token Balances */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-2 px-3 font-semibold text-gray-700">Token</th>
                        <th className="text-right py-2 px-3 font-semibold text-gray-700">Balance</th>
                        <th className="text-right py-2 px-3 font-semibold text-gray-700">USD Value</th>
                        <th className="text-right py-2 px-3 font-semibold text-gray-700">% of Wallet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wallet.tokens.map((token, tokenIndex) => {
                        const tokenPercentage = (token.valueUsd / walletTotal) * 100;
                        return (
                          <tr key={tokenIndex} className="border-b border-gray-100">
                            <td className="py-2 px-3 font-medium text-gray-900">{token.symbol}</td>
                            <td className="text-right py-2 px-3 text-gray-700">
                              {token.balance.toLocaleString()}
                            </td>
                            <td className="text-right py-2 px-3 font-semibold text-gray-900">
                              {formatCurrencyFull(token.valueUsd)}
                            </td>
                            <td className="text-right py-2 px-3 text-gray-600">
                              {tokenPercentage.toFixed(1)}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4 mt-8">
        <StatCard
          label="Total Wallets"
          value={data.wallets.length.toString()}
          color={COLORS.primary}
        />
        <StatCard
          label="Total Tokens"
          value={allTokens.length.toString()}
          color={COLORS.primary}
        />
        <StatCard
          label="Total Value"
          value={formatCurrency(data.totalValueUsd)}
          color={COLORS.positive}
        />
      </div>
    </ReportWrapper>
  );
}

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-white border-2 border-gray-100 rounded-lg p-4 text-center">
      <p className="text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-2xl font-bold" style={{ color }}>
        {value}
      </p>
    </div>
  );
}
