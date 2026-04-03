'use client';

import { useState, useEffect, useCallback } from 'react';
import { Send, ArrowLeftRight, Download, Upload, Plus, TrendingUp, Building2, Users as UsersIcon, Info, AlertCircle, Zap, Wallet, Copy, ExternalLink, Bot, FileText, Shield, Scale, Activity, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { BalanceChart } from '@/components/charts/BalanceChart';
import { Badge } from '@/components/ui/badge';
import { DataManager } from '@/components/dashboard/DataManager';
import {
  SendMoneyModal, TransferModal, DepositModal, RequestModal, NewInvoiceModal,
  AccountsPanel, VirtualCardsPanel,
} from '@/components/dashboard/FinancialModals';
import { formatCurrency } from '@/lib/utils';
import { getUserProfile, type UserProfile } from '@/lib/storage';
import { useRouter } from 'next/navigation';
import { companiesService } from '@/lib/api/companies';
import { partnersService, type Partner } from '@/lib/api/partners';
import { treasuryService, type TreasuryOverview } from '@/lib/api/treasury';
import { agentReportsService, type AgentReport, type AgentActivity } from '@/lib/api/agent-reports';
import type { Company } from '@/types/api';

// Agent icon/color mapping
const AGENT_INFO: Record<string, { icon: typeof Bot; color: string; label: string }> = {
  cfo: { icon: TrendingUp, color: 'text-green-400', label: 'CFO Agent' },
  legal: { icon: Scale, color: 'text-blue-400', label: 'Legal Agent' },
  compliance: { icon: Shield, color: 'text-yellow-400', label: 'Compliance Agent' },
  formation: { icon: Building2, color: 'text-purple-400', label: 'Formation Agent' },
  intelligence: { icon: Activity, color: 'text-cyan-400', label: 'Intelligence Agent' },
  payroll: { icon: UsersIcon, color: 'text-orange-400', label: 'Payroll Agent' },
};

// Category → emoji map
const TX_ICONS: Record<string, string> = {
  payroll: '💰',
  invoice_payment: '📄',
  filing_fee: '🏛️',
  subscription: '☁️',
  airdrop: '🪂',
  transfer: '↔️',
  refund: '↩️',
};

function txIcon(category: string): string {
  return TX_ICONS[category] || '💳';
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [companyProfile, setCompanyProfile] = useState<Company | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [treasury, setTreasury] = useState<TreasuryOverview | null>(null);
  const [agentReports, setAgentReports] = useState<AgentReport[]>([]);
  const [agentActivity, setAgentActivity] = useState<AgentActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<'send' | 'transfer' | 'deposit' | 'request' | 'invoice' | null>(null);

  // Derived treasury numbers
  const totalBalance = treasury?.total_balance_usd ?? 0;

  // Separate SOL vs USDC from wallets
  let solBalance = 0;
  let usdcBalance = 0;
  if (treasury?.wallets) {
    for (const w of treasury.wallets) {
      for (const b of w.balances) {
        if (b.token === 'SOL') solBalance += b.usd;
        else if (b.token === 'USDC') usdcBalance += b.usd;
      }
    }
  }

  // Build balance chart from recent transactions (running total over last 7 points)
  const balanceData = (() => {
    if (!treasury?.recent_transactions?.length) {
      return [{ date: 'Now', balance: totalBalance }];
    }
    // Sort oldest first
    const sorted = [...treasury.recent_transactions].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    // Sample up to 7 evenly-spaced points
    const step = Math.max(1, Math.floor(sorted.length / 7));
    const points: { date: string; balance: number }[] = [];
    let running = totalBalance;
    // Walk backwards from total to reconstruct
    const reversed = [...sorted].reverse();
    const sampled = reversed.filter((_, i) => i % step === 0).slice(0, 7).reverse();
    let acc = totalBalance;
    for (let i = sampled.length - 1; i >= 0; i--) {
      const tx = sampled[i];
      points.unshift({
        date: new Date(tx.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        balance: Math.max(0, acc),
      });
      acc -= tx.type === 'inflow' ? tx.amount : -tx.amount;
    }
    running = acc;
    void running;
    return points;
  })();

  // Inflow / Outflow totals from recent txs
  const totalInflow = treasury?.recent_transactions
    ?.filter((t) => t.type === 'inflow')
    .reduce((s, t) => s + t.amount, 0) ?? 0;
  const totalOutflow = treasury?.recent_transactions
    ?.filter((t) => t.type === 'outflow')
    .reduce((s, t) => s + t.amount, 0) ?? 0;

  // Health score
  const netFlow = totalInflow - totalOutflow;
  const healthScore = Math.min(
    100,
    50 + (netFlow > 0 ? 20 : 0) + (totalBalance > 5000 ? 15 : 0) + (totalBalance > 20000 ? 15 : 0)
  );

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [companies, allPartners, overview, reportsRes, activityRes] = await Promise.all([
        companiesService.getCompanies().catch(() => []),
        partnersService.getPartners().catch(() => []),
        treasuryService.getOverview().catch(() => null),
        agentReportsService.getReports({ limit: 5 }).catch(() => ({ reports: [], total: 0 })),
        agentReportsService.getActivity({ limit: 10 }).catch(() => ({ activity: [], total: 0 })),
      ]);

      setAgentReports(reportsRes.reports || []);
      setAgentActivity(activityRes.activity || []);

      setCompanyProfile(companies.length > 0 ? companies[0] : null);
      setPartners(allPartners);

      // Auto-provision wallet silently if none exists or address is invalid
      const SYSTEM_PROGRAM = '11111111111111111111111111111111';
      const walletAddr = overview?.wallets[0]?.address ?? '';
      const needsSeed =
        !overview ||
        overview.wallets.length === 0 ||
        walletAddr === SYSTEM_PROGRAM ||
        walletAddr === '' ||
        walletAddr.startsWith('0x');

      if (needsSeed) {
        try {
          console.log('[pagga] Auto-seeding treasury wallet…', { walletAddr, walletsCount: overview?.wallets?.length });
          const seedResult = await treasuryService.seedTreasury();
          console.log('[pagga] Seed succeeded:', seedResult);
          let freshOverview = await treasuryService.getOverview().catch(() => null);
          // Patch wallet address from seed result in case overview still returns stale data
          if (freshOverview && seedResult.wallet_address && freshOverview.wallets?.[0]) {
            freshOverview = {
              ...freshOverview,
              wallets: freshOverview.wallets.map((w, i) =>
                i === 0 ? { ...w, address: seedResult.wallet_address } : w
              ),
            };
          }
          console.log('[pagga] Fresh overview after seed:', freshOverview?.wallets?.[0]?.address);
          setTreasury(freshOverview);
        } catch (seedErr) {
          console.error('[pagga] Auto-seed failed:', seedErr);
          setTreasury(overview);
        }
      } else {
        setTreasury(overview);
      }

      setUserProfile(getUserProfile());
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setError('Failed to load data. Please refresh the page.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSeed = async () => {
    setIsSeeding(true);
    setSeedMessage(null);
    try {
      const result = await treasuryService.seedTreasury();
      console.log('[pagga] handleSeed result:', result);
      setSeedMessage(
        `Seeded! Wallet: ${result.wallet_address?.slice(0, 8)}... | ${result.transactions_seeded} txs | ${result.usdc_balance?.toFixed(2)} USDC | ${result.sol_balance?.toFixed(4)} SOL`
      );
      // Reload treasury data — also patch wallet address from seed result in case
      // the overview still returns the stale address (pre-deploy fix)
      let overview = await treasuryService.getOverview().catch(() => null);
      if (overview && result.wallet_address && overview.wallets?.[0]) {
        overview = {
          ...overview,
          wallets: overview.wallets.map((w, i) =>
            i === 0 ? { ...w, address: result.wallet_address } : w
          ),
        };
      }
      if (overview) setTreasury(overview);
    } catch (err: any) {
      console.error('[pagga] handleSeed error:', err);
      setSeedMessage(`Seed failed: ${err?.message || 'unknown error'}`);
      throw err; // Re-throw so DepositModal's .catch() can fire
    } finally {
      setIsSeeding(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-accent-purple"></div>
          <p className="text-[var(--text-secondary)]">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
          <p className="text-[var(--text-secondary)]">{error}</p>
          <Button onClick={loadData} variant="secondary">Retry</Button>
        </div>
      </div>
    );
  }

  const hasTreasury = !!treasury && treasury.wallets.length > 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Welcome section */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-[var(--text-primary)] tracking-tight">
            Welcome back, {userProfile?.name || 'Eugene'}
          </h1>
          <p className="text-lg text-[var(--text-secondary)]">
            Here's what's happening with your business today.
          </p>
        </div>

        {/* Chain status badge */}
        <div className="flex items-center gap-2">
          {treasury?.x402_enabled && (
            <Badge variant="default" className="bg-green-500/20 text-green-400 border-green-500/30 gap-1">
              <Zap className="w-3 h-3" /> x402 · {treasury.x402_network}
            </Badge>
          )}
          {hasTreasury && (
            <Badge variant="default" className="bg-purple-500/20 text-purple-400 border-purple-500/30 gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              Solana Devnet
            </Badge>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex gap-3 flex-wrap">
        <Button variant="primary" className="transition-all hover:scale-105" onClick={() => setActiveModal('send')}>
          <Send className="w-4 h-4" />
          Send Money
        </Button>
        <Button variant="secondary" className="transition-all hover:scale-105" onClick={() => setActiveModal('transfer')}>
          <ArrowLeftRight className="w-4 h-4" />
          Transfer
        </Button>
        <Button variant="secondary" className="transition-all hover:scale-105" onClick={() => setActiveModal('deposit')}>
          <Download className="w-4 h-4" />
          Deposit
        </Button>
        <Button variant="secondary" className="transition-all hover:scale-105" onClick={() => setActiveModal('request')}>
          <Upload className="w-4 h-4" />
          Request
        </Button>
        <Button variant="secondary" className="transition-all hover:scale-105" onClick={() => setActiveModal('invoice')}>
          <Plus className="w-4 h-4" />
          New Invoice
        </Button>
      </div>

      {/* Treasury Hero Banner */}
      {hasTreasury ? (
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-2xl p-6 relative overflow-hidden">
          {/* Background glow */}
          <div className="absolute right-0 top-0 w-80 h-80 rounded-full bg-purple-600/5 -translate-y-1/3 translate-x-1/3 pointer-events-none" />

          <div className="flex flex-col lg:flex-row lg:items-center gap-6">
            {/* Left: main balance + wallet address */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-xs text-green-400 font-medium">Live · Solana Devnet</span>
                {treasury!.x402_enabled && (
                  <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-[10px] gap-1 py-0">
                    <Zap className="w-2.5 h-2.5" /> x402
                  </Badge>
                )}
              </div>
              <p className="text-sm text-[#64748B] mb-1">Total Treasury Balance</p>
              <p className="text-5xl font-bold text-white mb-4">{formatCurrency(totalBalance)}</p>

              {/* Wallet address pill */}
              {treasury!.wallets[0]?.address && (
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg px-3 py-1.5 flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#9945ff] flex-shrink-0" />
                    <span className="text-xs font-mono text-[#94A3B8]">
                      {treasury!.wallets[0].address.slice(0, 8)}…{treasury!.wallets[0].address.slice(-8)}
                    </span>
                    <button
                      onClick={() => navigator.clipboard.writeText(treasury!.wallets[0].address)}
                      className="text-[#475569] hover:text-white transition-colors"
                      title="Copy address"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <a
                    href={`https://explorer.solana.com/address/${treasury!.wallets[0].address}?cluster=devnet`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" /> View on Explorer
                  </a>
                </div>
              )}
            </div>

            {/* Right: SOL / USDC / Net breakdown */}
            <div className="flex gap-3 flex-wrap lg:flex-nowrap">
              <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4 min-w-[130px] flex-1 lg:flex-none">
                <p className="text-xs text-[#64748B] mb-1">SOL Treasury</p>
                <p className="text-xl font-bold text-white">{formatCurrency(solBalance)}</p>
                <p className="text-xs text-[#475569] mt-1">
                  {treasury!.wallets.flatMap(w => w.balances).find(b => b.token === 'SOL')?.balance?.toFixed(4) ?? '0'} SOL
                </p>
              </div>
              <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4 min-w-[130px] flex-1 lg:flex-none">
                <p className="text-xs text-[#64748B] mb-1">USDC Balance</p>
                <p className="text-xl font-bold text-white">{formatCurrency(usdcBalance)}</p>
                <p className="text-xs text-[#475569] mt-1">Stablecoin · devnet</p>
              </div>
              <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4 min-w-[130px] flex-1 lg:flex-none">
                <p className="text-xs text-[#64748B] mb-1">Net Flow</p>
                <p className={`text-xl font-bold ${netFlow >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {netFlow >= 0 ? '+' : ''}{formatCurrency(netFlow)}
                </p>
                <p className="text-xs text-[#475569] mt-1">Inflow − Outflow</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatsCard label="Total Balance" value={formatCurrency(0)} subValue="Setting up wallet…" change={0} trend="up" />
          <StatsCard label="SOL Treasury" value={formatCurrency(0)} subValue="Solana devnet" change={0} trend="up" />
          <StatsCard label="USDC Balance" value={formatCurrency(0)} subValue="Stablecoin" change={0} trend="up" />
          <StatsCard label="Net Flow" value={formatCurrency(0)} subValue="Inflow − Outflow" change={0} trend="up" />
        </div>
      )}

      {/* Balance chart — full width */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-4">
          <div>
            <CardTitle>Balance Overview</CardTitle>
            <p className="text-sm text-[var(--text-secondary)] mt-1">On-chain balance history · Solana Devnet</p>
          </div>
          <div className="flex gap-6 text-sm">
            <div>
              <div className="text-[var(--text-tertiary)] text-xs uppercase tracking-wide">Income</div>
              <div className="font-semibold text-accent-green">+{formatCurrency(totalInflow)}</div>
            </div>
            <div>
              <div className="text-[var(--text-tertiary)] text-xs uppercase tracking-wide">Expenses</div>
              <div className="font-semibold text-accent-red">-{formatCurrency(totalOutflow)}</div>
            </div>
            <div>
              <div className="text-[var(--text-tertiary)] text-xs uppercase tracking-wide">Net</div>
              <div className={`font-semibold ${netFlow >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {netFlow >= 0 ? '+' : ''}{formatCurrency(netFlow)}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <BalanceChart data={balanceData} />
        </CardContent>
      </Card>

      {/* Agent Reports + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Agent Reports */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-accent-purple" />
              Agent Reports
            </CardTitle>
            <Badge variant="default" className="bg-purple-500/20 text-purple-400 border-purple-500/30">
              Proactive
            </Badge>
          </CardHeader>
          <CardContent>
            {agentReports.length > 0 ? (
              <div className="space-y-3">
                {agentReports.map((report) => {
                  const info = AGENT_INFO[report.agent_id] || { icon: Bot, color: 'text-gray-400', label: report.agent_id };
                  const AgentIcon = info.icon;
                  return (
                    <div
                      key={report.id}
                      className="p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
                      onClick={() => router.push('/dashboard/agents/chat?agent=' + report.agent_id)}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 ${info.color}`}>
                          <AgentIcon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-[var(--text-primary)] truncate">{report.title}</span>
                            <Badge variant={report.status === 'completed' ? 'success' : 'error'} className="text-[10px] flex-shrink-0">
                              {report.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{report.summary}</p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className="text-[10px] text-[var(--text-tertiary)]">{info.label}</span>
                            <span className="text-[10px] text-[var(--text-tertiary)]">{relativeTime(report.created_at)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <Bot className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-3" />
                <p className="text-sm text-[var(--text-secondary)] mb-1">No reports yet</p>
                <p className="text-xs text-[var(--text-tertiary)]">Agents will generate daily and weekly reports automatically.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Agent Activity Feed */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-accent-cyan" />
              Recent Agent Activity
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/agents')} className="text-xs hover:text-accent-cyan">
              View All
            </Button>
          </CardHeader>
          <CardContent>
            {agentActivity.length > 0 ? (
              <div className="space-y-2">
                {agentActivity.map((entry) => {
                  const info = AGENT_INFO[entry.agent_id] || { icon: Bot, color: 'text-gray-400', label: entry.agent_id };
                  const AgentIcon = info.icon;
                  return (
                    <div key={entry.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors">
                      <div className={`w-7 h-7 rounded-md bg-white/10 flex items-center justify-center flex-shrink-0 ${info.color}`}>
                        <AgentIcon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-[var(--text-primary)] truncate">
                          {info.label} — <span className="text-[var(--text-secondary)]">{entry.action.replace(/_/g, ' ')}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-[var(--text-tertiary)]">
                          <Clock className="w-2.5 h-2.5" />
                          {relativeTime(entry.created_at)}
                          {entry.duration_ms > 0 && <span>· {(entry.duration_ms / 1000).toFixed(1)}s</span>}
                        </div>
                      </div>
                      <Badge
                        variant={entry.status === 'completed' ? 'success' : entry.status === 'failed' ? 'error' : 'default'}
                        className="text-[10px] flex-shrink-0"
                      >
                        {entry.status}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <Activity className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-3" />
                <p className="text-sm text-[var(--text-secondary)] mb-1">No activity yet</p>
                <p className="text-xs text-[var(--text-tertiary)]">Agent activity will appear here as they work.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Financial Health + AI Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="bg-gradient-to-br from-gray-900 via-gray-900 to-purple-900/20 border-purple-500/20">
          <CardHeader>
            <CardTitle>Financial Health Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-4 mb-4">
              <div className="text-6xl font-bold text-[var(--text-primary)]">{healthScore}</div>
              <div className="text-2xl text-[var(--text-tertiary)] mb-2">/100</div>
            </div>
            <div className="w-full bg-white/10 rounded-full h-3 mb-4 overflow-hidden">
              <div
                className={`h-3 rounded-full transition-all duration-500 ${
                  healthScore >= 80 ? 'bg-gradient-to-r from-green-500 to-emerald-500'
                  : healthScore >= 60 ? 'bg-gradient-to-r from-yellow-500 to-orange-500'
                  : 'bg-gradient-to-r from-red-500 to-pink-500'
                }`}
                style={{ width: `${healthScore}%` }}
              />
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              {healthScore >= 80 ? 'Excellent financial health — your business is thriving!'
                : healthScore >= 60 ? 'Good financial health — room for improvement'
                : hasTreasury ? 'Needs attention — consider reviewing your expenses'
                : 'Seed your devnet wallet to start tracking financial health.'}
            </p>
            <div className="mt-4 pt-4 border-t border-white/10 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-tertiary)]">Cash Flow</span>
                <span className={netFlow > 0 ? 'text-green-500' : 'text-red-500'}>
                  {netFlow > 0 ? '✓ Positive' : '✗ Negative'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-tertiary)]">Balance</span>
                <span className={totalBalance > 5000 ? 'text-green-500' : 'text-yellow-500'}>
                  {totalBalance > 5000 ? '✓ Healthy' : '⚠ Low'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-tertiary)]">x402 Protocol</span>
                <span className={treasury?.x402_enabled ? 'text-green-500' : 'text-[var(--text-tertiary)]'}>
                  {treasury?.x402_enabled ? '✓ Active' : '— Inactive'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <img src="/logo-white.png" alt="" className="w-5 h-5" />
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Pagga AI Insights</h3>
          </div>

          {hasTreasury ? (
            <>
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                <div className="flex gap-3">
                  <Info className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-[var(--text-primary)] font-medium mb-1">Solana Devnet Active</p>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Your treasury is connected to Solana devnet via x402 protocol.
                      Live SOL balance: {treasury!.wallets.flatMap(w => w.balances).find(b => b.token === 'SOL')?.balance?.toFixed(4) ?? '0'} SOL.
                      USDC stablecoin reserve: {formatCurrency(usdcBalance)}.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <div className="flex gap-3">
                  <Info className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-[var(--text-primary)] font-medium mb-1">x402 Payment Automation</p>
                    <p className="text-sm text-[var(--text-secondary)]">
                      x402 is enabled on {treasury!.x402_network}. Supported tokens: {treasury!.x402_supported_tokens.join(', ')}.
                      Payments trigger automatic settlement and treasury balance updates in real time.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                <div className="flex gap-3">
                  <TrendingUp className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-[var(--text-primary)] font-medium mb-1">Transaction Activity</p>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {treasury!.recent_transactions.length} recent transactions recorded.
                      Net flow this period: {netFlow >= 0 ? '+' : ''}{formatCurrency(netFlow)} USDC.
                      {netFlow > 0 ? ' Your business is cash-flow positive.' : ' Monitor outflows to improve position.'}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-6 flex flex-col items-center gap-4 text-center">
              <Zap className="w-10 h-10 text-accent-purple" />
              <div>
                <p className="text-[var(--text-primary)] font-medium mb-1">No Treasury Data Yet</p>
                <p className="text-sm text-[var(--text-secondary)]">
                  Click <strong>Seed Devnet</strong> in the top right to create a Solana devnet wallet,
                  airdrop SOL, and populate 3 months of realistic transaction history via x402 protocol.
                </p>
              </div>
              <Button variant="primary" onClick={handleSeed} disabled={isSeeding}>
                <Wallet className="w-4 h-4" />
                {isSeeding ? 'Seeding Devnet...' : 'Seed Devnet Treasury'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Company Profile & Partners */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="transition-all hover:shadow-lg hover:border-accent-purple/30">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-accent-purple" />
              Company Profile
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/company')} className="transition-all hover:text-accent-purple">
              View Details
            </Button>
          </CardHeader>
          <CardContent>
            {companyProfile ? (
              <div className="space-y-4 animate-in fade-in duration-300">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-accent-purple to-accent-cyan flex items-center justify-center text-2xl font-bold text-black shadow-lg transition-transform hover:scale-110">
                    {companyProfile.name.charAt(0)}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-1">{companyProfile.name}</h3>
                    <p className="text-sm text-[var(--text-secondary)] mb-2 line-clamp-2">
                      {companyProfile.address || companyProfile.email || 'Company profile'}
                    </p>
                    <div className="flex gap-2 flex-wrap">
                      {companyProfile.taxId && (
                        <Badge variant="default" className="transition-colors hover:bg-accent-purple/20">
                          Tax ID: {companyProfile.taxId}
                        </Badge>
                      )}
                      {companyProfile.email && (
                        <Badge variant="default" className="transition-colors hover:bg-accent-cyan/20">
                          {companyProfile.email}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[var(--border-subtle)]">
                  <div>
                    <div className="text-xs text-[var(--text-tertiary)] mb-1 uppercase tracking-wide">Contact</div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">{companyProfile.contactPerson || 'N/A'}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--text-tertiary)] mb-1 uppercase tracking-wide">Phone</div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">{companyProfile.phone || 'N/A'}</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Building2 className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-3 animate-pulse" />
                <p className="text-sm text-[var(--text-secondary)] mb-4">No company profile yet</p>
                <Button variant="secondary" onClick={() => router.push('/dashboard/company')} className="transition-all hover:scale-105">
                  <Plus className="w-4 h-4" /> Create Profile
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="transition-all hover:shadow-lg hover:border-accent-cyan/30">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <UsersIcon className="w-5 h-5 text-accent-cyan" />
              Partners
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/partners')} className="transition-all hover:text-accent-cyan">
              View All
            </Button>
          </CardHeader>
          <CardContent>
            {partners.length > 0 ? (
              <div className="space-y-3">
                {partners.slice(0, 3).map((partner, index) => (
                  <div
                    key={partner.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-white/5 hover:bg-white/10 hover:border hover:border-accent-cyan/30 transition-all cursor-pointer group"
                    onClick={() => router.push(`/dashboard/partners/${partner.id}`)}
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-accent-purple to-accent-cyan flex items-center justify-center text-sm font-bold text-black shadow-md transition-transform group-hover:scale-110">
                        {partner.legalName.charAt(0)}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-[var(--text-primary)] group-hover:text-accent-cyan transition-colors">
                          {partner.legalName}
                        </div>
                        <div className="text-xs text-[var(--text-tertiary)]">{partner.industry}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {partner.isWeb3Native && <img src="/logo-white.png" alt="" className="w-4 h-4 animate-pulse" />}
                      <Badge variant={partner.status === 'active' ? 'success' : 'default'} className="transition-transform group-hover:scale-110">
                        {partner.status}
                      </Badge>
                    </div>
                  </div>
                ))}
                {partners.length > 3 && (
                  <div className="text-center pt-2">
                    <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/partners')} className="transition-all hover:scale-105 hover:text-accent-cyan">
                      +{partners.length - 3} more
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <UsersIcon className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-3 animate-pulse" />
                <p className="text-sm text-[var(--text-secondary)] mb-4">No partners yet</p>
                <Button variant="secondary" onClick={() => router.push('/dashboard/partners/create')} className="transition-all hover:scale-105">
                  <Plus className="w-4 h-4" /> Add Partner
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Accounts & Virtual Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-accent-purple" />
              Accounts
            </CardTitle>
            <Badge variant="default" className="bg-purple-500/20 text-purple-400 border-purple-500/30">
              {hasTreasury ? 'Live + Simulated' : 'Simulated'}
            </Badge>
          </CardHeader>
          <CardContent>
            <AccountsPanel treasury={treasury} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-accent-cyan" />
              Virtual Cards
            </CardTitle>
            <Badge variant="default" className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
              USDC spending
            </Badge>
          </CardHeader>
          <CardContent>
            <VirtualCardsPanel />
          </CardContent>
        </Card>
      </div>

      <DataManager onDataChange={loadData} />

      {/* Financial action modals */}
      {activeModal === 'send' && (
        <SendMoneyModal
          onClose={() => setActiveModal(null)}
          treasury={treasury}
        />
      )}
      {activeModal === 'transfer' && (
        <TransferModal
          onClose={() => setActiveModal(null)}
          treasury={treasury}
        />
      )}
      {activeModal === 'deposit' && (
        <DepositModal
          onClose={() => setActiveModal(null)}
          treasury={treasury}
          onSeed={handleSeed}
        />
      )}
      {activeModal === 'request' && (
        <RequestModal onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'invoice' && (
        <NewInvoiceModal onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
}
