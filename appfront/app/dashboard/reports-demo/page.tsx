'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { IncomeStatement, RunwayModel, TreasuryDashboard } from '@/components/reports';
import { ArrowLeft, FileText, TrendingUp, Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';

/**
 * Reports Demo & Testing Page
 *
 * Demonstrates all CFO report components with sample data.
 * Access at: /dashboard/reports-demo
 */
export default function ReportsDemoPage() {
  const router = useRouter();
  const [selectedReport, setSelectedReport] = useState<'income' | 'runway' | 'treasury' | null>(null);

  // Sample data for Income Statement
  const incomeStatementData = {
    revenue: {
      subscriptions: 125000,
      professional_services: 45000,
      one_time_sales: 15000,
      other_revenue: 5000,
    },
    cogs: {
      cloud_hosting: 8000,
      payment_processing: 3500,
      third_party_apis: 12000,
      infrastructure: 6500,
    },
    opex: {
      payroll: 85000,
      marketing: 22000,
      software_licenses: 8500,
      office_rent: 3500,
      legal_accounting: 12000,
      insurance: 2500,
      travel: 4000,
      other_expenses: 3000,
    },
  };

  // Sample data for Runway Model
  const runwayModelData = {
    currentCash: 500000,
    monthlyRevenue: 50000,
    monthlyExpenses: 80000,
    projectionMonths: 12,
    assumptions: [
      'Revenue growing 10% MoM from month 3',
      'OpEx increases 5% in month 6 due to new hire',
      'No additional fundraising assumed',
      'Customer churn rate: 5% monthly',
      'Payment terms: Net 30',
    ],
  };

  // Sample data for Treasury Dashboard
  const treasuryData = {
    totalValueUsd: 847650,
    wallets: [
      {
        chain: 'Ethereum Mainnet',
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        tokens: [
          { symbol: 'ETH', balance: 15.5, valueUsd: 48250 },
          { symbol: 'USDC', balance: 250000, valueUsd: 250000 },
          { symbol: 'USDT', balance: 100000, valueUsd: 100000 },
          { symbol: 'DAI', balance: 50000, valueUsd: 50000 },
        ],
      },
      {
        chain: 'Base',
        address: '0x8e9f4b1a2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f',
        tokens: [
          { symbol: 'ETH', balance: 8.2, valueUsd: 25500 },
          { symbol: 'USDC', balance: 150000, valueUsd: 150000 },
          { symbol: 'cbBTC', balance: 0.25, valueUsd: 23900 },
        ],
      },
      {
        chain: 'Solana',
        address: 'DYw8jCTfwHNRJhhmFcbXvVDTqWMEVFBX6ZKUmG5CNSKK',
        tokens: [
          { symbol: 'SOL', balance: 1250, valueUsd: 187500 },
          { symbol: 'USDC', balance: 12500, valueUsd: 12500 },
        ],
      },
    ],
  };

  const reports = [
    {
      id: 'income' as const,
      name: 'Income Statement (P&L)',
      description: 'Comprehensive profit & loss statement with revenue, COGS, and OpEx breakdown',
      icon: FileText,
      color: 'from-blue-600 to-blue-500',
    },
    {
      id: 'runway' as const,
      name: 'Runway Model',
      description: 'Cash projection and burn rate analysis with 12-month forward view',
      icon: TrendingUp,
      color: 'from-green-600 to-green-500',
    },
    {
      id: 'treasury' as const,
      name: 'Treasury Dashboard',
      description: 'Multi-chain wallet balances and portfolio breakdown',
      icon: Wallet,
      color: 'from-purple-600 to-purple-500',
    },
  ];

  return (
    <div className="min-h-screen bg-[#0A0B1A] text-white">
      {/* Header */}
      <div className="border-b border-white/10 bg-[#0A0B1A]/80 backdrop-blur-xl sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              onClick={() => selectedReport ? setSelectedReport(null) : router.back()}
              className="hover:bg-white/5"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {selectedReport ? 'Back to Reports' : 'Back to Dashboard'}
            </Button>
            <div>
              <h1 className="text-xl font-semibold">
                {selectedReport ? reports.find(r => r.id === selectedReport)?.name : 'CFO Reports Demo'}
              </h1>
              <p className="text-sm text-gray-400">
                {selectedReport ? 'Live report preview with sample data' : 'Test all report components'}
              </p>
            </div>
          </div>
          {selectedReport && (
            <div className="flex gap-2">
              <span className="px-3 py-1 bg-green-600/20 text-green-400 text-sm rounded-full border border-green-500/30">
                ✓ Sample Data
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {!selectedReport ? (
          // Report Selection Grid
          <div>
            <div className="mb-8">
              <h2 className="text-2xl font-bold mb-2">Financial Reports</h2>
              <p className="text-gray-400">
                Click any report below to see a live preview with sample data. All reports support print and export.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {reports.map((report) => {
                const Icon = report.icon;
                return (
                  <button
                    key={report.id}
                    onClick={() => setSelectedReport(report.id)}
                    className="text-left"
                  >
                    <GlassCard className="h-full p-6 hover:border-purple-500/50 transition-all group cursor-pointer">
                      <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${report.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <h3 className="text-lg font-semibold mb-2 group-hover:text-purple-400 transition-colors">
                        {report.name}
                      </h3>
                      <p className="text-sm text-gray-400">{report.description}</p>
                      <div className="mt-4 flex items-center text-sm text-purple-400 font-medium">
                        View Report
                        <svg className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    </GlassCard>
                  </button>
                );
              })}
            </div>

            {/* Info Section */}
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              <GlassCard className="p-6">
                <h4 className="font-semibold mb-2">✅ TypeScript Ready</h4>
                <p className="text-sm text-gray-400">
                  All components are fully typed with comprehensive TypeScript interfaces for data validation.
                </p>
              </GlassCard>
              <GlassCard className="p-6">
                <h4 className="font-semibold mb-2">🎨 Pagga Branding</h4>
                <p className="text-sm text-gray-400">
                  Consistent color palette and styling aligned with Pagga brand guidelines.
                </p>
              </GlassCard>
              <GlassCard className="p-6">
                <h4 className="font-semibold mb-2">📊 40+ Report Types</h4>
                <p className="text-sm text-gray-400">
                  Extensible architecture supporting P&L, Balance Sheet, Cash Flow, KPIs, and more.
                </p>
              </GlassCard>
            </div>
          </div>
        ) : (
          // Report Display
          <div>
            {selectedReport === 'income' && (
              <IncomeStatement
                companyName="Pagga Inc."
                period="January 2026"
                data={incomeStatementData}
              />
            )}

            {selectedReport === 'runway' && (
              <RunwayModel
                companyName="Pagga Inc."
                period={new Date('2026-01-31')}
                data={runwayModelData}
              />
            )}

            {selectedReport === 'treasury' && (
              <TreasuryDashboard
                companyName="Pagga Inc."
                period={new Date()}
                data={treasuryData}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
