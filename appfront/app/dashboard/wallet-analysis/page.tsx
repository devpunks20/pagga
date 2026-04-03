'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Search, Download, TrendingUp, TrendingDown, AlertTriangle, Zap,
  Users, Wallet, ArrowDownLeft, ArrowUpRight, Activity, Clock,
  CheckCircle, XCircle, DollarSign, BarChart3, Cpu, Lightbulb,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatsCard } from '@/components/dashboard/StatsCard';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Legend,
} from 'recharts';
import { walletAnalysisService, type WalletAnalysisReport } from '@/lib/api/wallet-analysis';
import { exportReportPDF } from '@/lib/reportExport';
import type { ParsedReport } from '@/lib/reportParser';

const LOADING_MESSAGES = [
  'Fetching wallet balance...',
  'Loading transaction signatures...',
  'Parsing on-chain transactions...',
  'Analyzing cash flows...',
  'Computing counterparty data...',
  'Generating insights...',
];

function truncateAddress(addr: string, start = 6, end = 4) {
  if (addr.length <= start + end + 3) return addr;
  return `${addr.slice(0, start)}...${addr.slice(-end)}`;
}

function formatSOL(value: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(2)}K SOL`;
  return `${value.toFixed(6)} SOL`;
}

function formatDate(timestamp: number) {
  if (!timestamp) return '—';
  return new Date(timestamp * 1000).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function isValidSolanaAddress(addr: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr);
}

export default function WalletAnalysisPage() {
  const [address, setAddress] = useState('');
  const [report, setReport] = useState<WalletAnalysisReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  const handleAnalyze = useCallback(async () => {
    const trimmed = address.trim();
    if (!trimmed) return;

    if (!isValidSolanaAddress(trimmed)) {
      setError('Invalid Solana address format');
      return;
    }

    setIsLoading(true);
    setError(null);
    setReport(null);

    // Cycle loading messages
    let msgIdx = 0;
    setLoadingMsg(LOADING_MESSAGES[0]);
    const interval = setInterval(() => {
      msgIdx = (msgIdx + 1) % LOADING_MESSAGES.length;
      setLoadingMsg(LOADING_MESSAGES[msgIdx]);
    }, 3000);

    try {
      const data = await walletAnalysisService.analyzeWallet(trimmed);
      setReport(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to analyze wallet';
      setError(message);
    } finally {
      clearInterval(interval);
      setIsLoading(false);
    }
  }, [address]);

  const handleExportPDF = useCallback(async () => {
    if (!report) return;

    const parsed: ParsedReport = {
      isReport: true,
      title: `Wallet Analysis: ${truncateAddress(report.address, 8, 6)}`,
      summary: `Analysis of ${report.address} on ${report.network}. Balance: ${report.balance.sol_balance.toFixed(6)} SOL, ${report.balance.usdc_balance.toFixed(2)} USDC. Total transactions: ${report.transaction_kpis.total_transactions} across ${report.transaction_kpis.active_days} days.`,
      metrics: [
        { label: 'SOL Balance', value: `${report.balance.sol_balance.toFixed(6)} SOL` },
        { label: 'USDC Balance', value: `${report.balance.usdc_balance.toFixed(2)} USDC` },
        { label: 'Total USD Value', value: `$${report.balance.total_usd.toFixed(2)}` },
        { label: 'Total Transactions', value: String(report.transaction_kpis.total_transactions) },
        { label: 'Success Rate', value: `${report.transaction_kpis.success_rate.toFixed(1)}%` },
        { label: 'Active Days', value: String(report.transaction_kpis.active_days) },
        { label: 'SOL Inflow', value: `${report.cash_flow.total_inflow.toFixed(6)} SOL` },
        { label: 'SOL Outflow', value: `${report.cash_flow.total_outflow.toFixed(6)} SOL` },
        { label: 'Net Flow', value: `${report.cash_flow.net_flow.toFixed(6)} SOL`, change: report.cash_flow.net_flow >= 0 ? '+' : '', trend: report.cash_flow.net_flow >= 0 ? 'up' : 'down' },
      ],
      tables: [
        ...(report.top_counterparties.inbound?.length ? [{
          headers: ['Inbound Address', 'SOL Volume', 'Transfers'],
          rows: report.top_counterparties.inbound.slice(0, 10).map(c => [
            truncateAddress(c.address, 10, 8),
            c.total_value.toFixed(6),
            String(c.tx_count),
          ]),
        }] : []),
        ...(report.top_counterparties.outbound?.length ? [{
          headers: ['Outbound Address', 'SOL Volume', 'Transfers'],
          rows: report.top_counterparties.outbound.slice(0, 10).map(c => [
            truncateAddress(c.address, 10, 8),
            c.total_value.toFixed(6),
            String(c.tx_count),
          ]),
        }] : []),
        ...(report.programs_used?.length ? [{
          headers: ['Program', 'Calls'],
          rows: report.programs_used.slice(0, 10).map(p => [
            p.label || truncateAddress(p.program_id, 12, 6),
            String(p.tx_count),
          ]),
        }] : []),
      ],
      sections: [
        ...(report.ai_suggestions?.payroll_patterns?.length ? [{
          heading: 'Payroll Patterns',
          content: '',
          bullets: report.ai_suggestions.payroll_patterns,
        }] : []),
        ...(report.ai_suggestions?.automation_opportunities?.length ? [{
          heading: 'Automation Opportunities',
          content: '',
          bullets: report.ai_suggestions.automation_opportunities,
        }] : []),
        ...(report.ai_suggestions?.risk_flags?.length ? [{
          heading: 'Risk Flags',
          content: '',
          bullets: report.ai_suggestions.risk_flags,
        }] : []),
        ...(report.ai_suggestions?.counterparty_insights?.length ? [{
          heading: 'Counterparty Insights',
          content: '',
          bullets: report.ai_suggestions.counterparty_insights,
        }] : []),
      ],
      chartData: report.monthly_activity?.length ? {
        chartType: 'bar',
        labels: report.monthly_activity.map(m => m.month),
        datasets: [
          { label: 'Transactions', data: report.monthly_activity.map(m => m.tx_count) },
        ],
      } : undefined,
      rawText: '',
    };

    await exportReportPDF(parsed, chartRef.current, {
      filename: `wallet-analysis-${truncateAddress(report.address, 8, 6)}.pdf`,
    });
  }, [report]);

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Wallet Analysis</h1>
          <p className="text-[var(--text-secondary)] mt-1">
            Enter any Solana wallet address to generate a CFO-style financial report
          </p>
        </div>
        {report && (
          <Button onClick={handleExportPDF} variant="outline" className="gap-2">
            <Download className="w-4 h-4" />
            Export PDF
          </Button>
        )}
      </div>

      {/* Address Input */}
      <Card>
        <CardContent className="p-6">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Wallet className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-tertiary)]" />
              <input
                type="text"
                value={address}
                onChange={(e) => { setAddress(e.target.value); setError(null); }}
                onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
                placeholder="Enter Solana wallet address (e.g. 9u7PUcjeM7bdpv5dB7DRC5kG2U4WMbtcZJHbWEoCrv6n)"
                className="w-full pl-10 pr-4 py-3 bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-purple)] transition-colors font-mono text-sm"
              />
            </div>
            <Button
              onClick={handleAnalyze}
              disabled={isLoading || !address.trim()}
              className="px-6 gap-2"
            >
              <Search className="w-4 h-4" />
              {isLoading ? 'Analyzing...' : 'Analyze'}
            </Button>
          </div>
          {error && (
            <div className="mt-3 flex items-center gap-2 text-sm text-accent-red">
              <AlertTriangle className="w-4 h-4" />
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Loading State */}
      {isLoading && (
        <Card>
          <CardContent className="p-12 flex flex-col items-center gap-4">
            <div className="relative">
              <div className="w-16 h-16 border-4 border-[var(--border-subtle)] border-t-[var(--accent-purple)] rounded-full animate-spin" />
              <Activity className="w-6 h-6 text-[var(--accent-purple)] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
            <p className="text-[var(--text-secondary)] animate-pulse">{loadingMsg}</p>
            <p className="text-xs text-[var(--text-tertiary)]">
              This may take up to a minute for wallets with many transactions
            </p>
          </CardContent>
        </Card>
      )}

      {/* Report */}
      {report && !isLoading && (
        <>
          {/* Coverage banner */}
          <div className="flex items-center gap-2 text-xs text-[var(--text-tertiary)] bg-[var(--bg-secondary)] px-4 py-2 rounded-lg">
            <Clock className="w-3 h-3" />
            Analyzed {report.sample_coverage.parsed_txs} of {report.sample_coverage.total_signatures} transactions
            ({((report.sample_coverage.parsed_txs / Math.max(report.sample_coverage.total_signatures, 1)) * 100).toFixed(1)}% coverage)
            &bull; {report.network} &bull; {new Date(report.analyzed_at).toLocaleString()}
          </div>

          {/* Balance Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatsCard
              label="SOL Balance"
              value={`${report.balance.sol_balance.toFixed(6)}`}
              subValue="SOL"
            />
            <StatsCard
              label="USDC Balance"
              value={`${report.balance.usdc_balance.toFixed(2)}`}
              subValue="USDC"
            />
            <StatsCard
              label="Total Portfolio"
              value={`$${report.balance.total_usd.toFixed(2)}`}
              subValue="USD (estimated)"
            />
          </div>

          {/* Transaction KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatsCard
              label="Total Transactions"
              value={report.transaction_kpis.total_transactions.toLocaleString()}
              subValue={`${report.transaction_kpis.active_days} active days`}
            />
            <StatsCard
              label="Success Rate"
              value={`${report.transaction_kpis.success_rate.toFixed(1)}%`}
              subValue={`${report.transaction_kpis.failed_count} failed`}
            />
            <StatsCard
              label="Avg Txs / Day"
              value={report.transaction_kpis.avg_per_day.toFixed(1)}
              subValue={`${formatDate(report.transaction_kpis.first_tx_timestamp)} — ${formatDate(report.transaction_kpis.last_tx_timestamp)}`}
            />
            <StatsCard
              label="Total Fees"
              value={formatSOL(report.transaction_kpis.total_fees)}
              subValue="network fees paid"
            />
          </div>

          {/* Cash Flow */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <DollarSign className="w-5 h-5 text-[var(--accent-purple)]" />
                Cash Flow Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center p-4 rounded-xl bg-green-500/10 border border-green-500/20">
                  <ArrowDownLeft className="w-5 h-5 text-green-400 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-green-400">{formatSOL(report.cash_flow.total_inflow)}</div>
                  <div className="text-sm text-[var(--text-secondary)]">{report.cash_flow.inflow_count} inflows</div>
                </div>
                <div className="text-center p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                  <ArrowUpRight className="w-5 h-5 text-red-400 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-red-400">{formatSOL(report.cash_flow.total_outflow)}</div>
                  <div className="text-sm text-[var(--text-secondary)]">{report.cash_flow.outflow_count} outflows</div>
                </div>
                <div className={`text-center p-4 rounded-xl border ${
                  report.cash_flow.net_flow >= 0
                    ? 'bg-green-500/10 border-green-500/20'
                    : 'bg-red-500/10 border-red-500/20'
                }`}>
                  {report.cash_flow.net_flow >= 0 ? (
                    <TrendingUp className="w-5 h-5 text-green-400 mx-auto mb-2" />
                  ) : (
                    <TrendingDown className="w-5 h-5 text-red-400 mx-auto mb-2" />
                  )}
                  <div className={`text-2xl font-bold ${report.cash_flow.net_flow >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {report.cash_flow.net_flow >= 0 ? '+' : ''}{formatSOL(report.cash_flow.net_flow)}
                  </div>
                  <div className="text-sm text-[var(--text-secondary)]">net flow</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Monthly Activity Chart */}
          {report.monthly_activity?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BarChart3 className="w-5 h-5 text-[var(--accent-cyan)]" />
                  Monthly Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div ref={chartRef}>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={report.monthly_activity} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis
                        dataKey="month"
                        stroke="#71717A"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="#71717A"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgba(26, 26, 26, 0.95)',
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          borderRadius: '12px',
                          padding: '12px',
                        }}
                        labelStyle={{ color: '#A1A1AA', marginBottom: '4px' }}
                      />
                      <Legend />
                      <Bar dataKey="tx_count" name="Transactions" fill="#A78BFA" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="inflow" name="Inflow (SOL)" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="outflow" name="Outflow (SOL)" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Largest Transactions */}
          {(report.largest_transactions?.inbound?.length > 0 || report.largest_transactions?.outbound?.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.largest_transactions.inbound?.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <ArrowDownLeft className="w-4 h-4 text-green-400" />
                      Largest Inflows
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {report.largest_transactions.inbound.map((t, i) => (
                        <div key={i} className="flex items-center justify-between py-2 border-b border-[var(--border-subtle)] last:border-0">
                          <div>
                            <span className="font-mono text-sm text-[var(--text-primary)]">{truncateAddress(t.address, 8, 6)}</span>
                            <span className="text-xs text-[var(--text-tertiary)] ml-2">{formatDate(t.timestamp)}</span>
                          </div>
                          <span className="text-green-400 font-semibold">{formatSOL(t.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {report.largest_transactions.outbound?.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <ArrowUpRight className="w-4 h-4 text-red-400" />
                      Largest Outflows
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {report.largest_transactions.outbound.map((t, i) => (
                        <div key={i} className="flex items-center justify-between py-2 border-b border-[var(--border-subtle)] last:border-0">
                          <div>
                            <span className="font-mono text-sm text-[var(--text-primary)]">{truncateAddress(t.address, 8, 6)}</span>
                            <span className="text-xs text-[var(--text-tertiary)] ml-2">{formatDate(t.timestamp)}</span>
                          </div>
                          <span className="text-red-400 font-semibold">{formatSOL(t.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Top Counterparties */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ArrowDownLeft className="w-4 h-4 text-green-400" />
                  Top Inbound Counterparties
                </CardTitle>
              </CardHeader>
              <CardContent>
                {report.top_counterparties.inbound?.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-[var(--text-tertiary)] border-b border-[var(--border-subtle)]">
                          <th className="text-left py-2 font-medium">Address</th>
                          <th className="text-right py-2 font-medium">Volume</th>
                          <th className="text-right py-2 font-medium">Txs</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.top_counterparties.inbound.map((cp, i) => (
                          <tr key={i} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-secondary)]/50 transition-colors">
                            <td className="py-2 font-mono text-xs text-[var(--text-primary)]">{truncateAddress(cp.address, 8, 6)}</td>
                            <td className="py-2 text-right text-green-400">{cp.total_value.toFixed(4)}</td>
                            <td className="py-2 text-right text-[var(--text-secondary)]">{cp.tx_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-[var(--text-tertiary)] text-sm">No inbound transfers found in sample</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ArrowUpRight className="w-4 h-4 text-red-400" />
                  Top Outbound Counterparties
                </CardTitle>
              </CardHeader>
              <CardContent>
                {report.top_counterparties.outbound?.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-[var(--text-tertiary)] border-b border-[var(--border-subtle)]">
                          <th className="text-left py-2 font-medium">Address</th>
                          <th className="text-right py-2 font-medium">Volume</th>
                          <th className="text-right py-2 font-medium">Txs</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.top_counterparties.outbound.map((cp, i) => (
                          <tr key={i} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-secondary)]/50 transition-colors">
                            <td className="py-2 font-mono text-xs text-[var(--text-primary)]">{truncateAddress(cp.address, 8, 6)}</td>
                            <td className="py-2 text-right text-red-400">{cp.total_value.toFixed(4)}</td>
                            <td className="py-2 text-right text-[var(--text-secondary)]">{cp.tx_count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-[var(--text-tertiary)] text-sm">No outbound transfers found in sample</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Token Activity */}
          {report.token_activity?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <DollarSign className="w-5 h-5 text-[var(--accent-green)]" />
                  Token Holdings
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[var(--text-tertiary)] border-b border-[var(--border-subtle)]">
                        <th className="text-left py-2 font-medium">Token</th>
                        <th className="text-left py-2 font-medium">Mint</th>
                        <th className="text-right py-2 font-medium">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.token_activity.map((t, i) => (
                        <tr key={i} className="border-b border-[var(--border-subtle)] last:border-0">
                          <td className="py-2">
                            <Badge variant="default">{t.symbol || 'Unknown'}</Badge>
                          </td>
                          <td className="py-2 font-mono text-xs text-[var(--text-secondary)]">{truncateAddress(t.mint, 10, 6)}</td>
                          <td className="py-2 text-right text-[var(--text-primary)] font-semibold">{t.balance.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Programs Used */}
          {report.programs_used?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Cpu className="w-5 h-5 text-[var(--accent-cyan)]" />
                  Protocols &amp; Programs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[var(--text-tertiary)] border-b border-[var(--border-subtle)]">
                        <th className="text-left py-2 font-medium">Program</th>
                        <th className="text-left py-2 font-medium">ID</th>
                        <th className="text-right py-2 font-medium">Calls</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.programs_used.map((p, i) => (
                        <tr key={i} className="border-b border-[var(--border-subtle)] last:border-0">
                          <td className="py-2">
                            {p.label ? (
                              <Badge variant="default">{p.label}</Badge>
                            ) : (
                              <span className="text-[var(--text-secondary)]">Unknown</span>
                            )}
                          </td>
                          <td className="py-2 font-mono text-xs text-[var(--text-tertiary)]">{truncateAddress(p.program_id, 10, 6)}</td>
                          <td className="py-2 text-right text-[var(--text-primary)] font-semibold">{p.tx_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Suggestions */}
          {report.ai_suggestions && (
            <Card className="border-[var(--accent-purple)]/30 bg-gradient-to-br from-[var(--bg-primary)] to-purple-950/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Lightbulb className="w-5 h-5 text-[var(--accent-purple)]" />
                  AI-Powered Insights &amp; Suggestions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Payroll Patterns */}
                {report.ai_suggestions.payroll_patterns?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <DollarSign className="w-4 h-4 text-green-400" />
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">Payroll Patterns</h3>
                    </div>
                    <div className="space-y-2">
                      {report.ai_suggestions.payroll_patterns.map((s, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                          <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 shrink-0" />
                          <span className="text-sm text-[var(--text-secondary)]">{s}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Automation */}
                {report.ai_suggestions.automation_opportunities?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Zap className="w-4 h-4 text-[var(--accent-cyan)]" />
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">Automation Opportunities</h3>
                    </div>
                    <div className="space-y-2">
                      {report.ai_suggestions.automation_opportunities.map((s, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                          <Zap className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                          <span className="text-sm text-[var(--text-secondary)]">{s}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Risk Flags */}
                {report.ai_suggestions.risk_flags?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">Risk Flags</h3>
                    </div>
                    <div className="space-y-2">
                      {report.ai_suggestions.risk_flags.map((s, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                          <XCircle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                          <span className="text-sm text-[var(--text-secondary)]">{s}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Counterparty Insights */}
                {report.ai_suggestions.counterparty_insights?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Users className="w-4 h-4 text-[var(--accent-purple)]" />
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">Counterparty Insights</h3>
                    </div>
                    <div className="space-y-2">
                      {report.ai_suggestions.counterparty_insights.map((s, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
                          <Users className="w-4 h-4 text-purple-400 mt-0.5 shrink-0" />
                          <span className="text-sm text-[var(--text-secondary)]">{s}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
