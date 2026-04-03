'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Building2, Plus, RefreshCw, ArrowUpRight, ArrowDownLeft,
  Copy, CheckCircle, ExternalLink, Wallet, Zap, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { treasuryService, type TreasuryOverview, type TreasuryWallet } from '@/lib/api/treasury';

// Simulated non-crypto accounts
const SIM_ACCOUNTS = [
  {
    id: 'sim-1',
    name: 'Operations Account',
    type: 'Simulated · USDC',
    icon: '⚙️',
    color: '#14F195',
    balance: 12_400,
    currency: 'USDC',
    transactions: [
      { desc: 'Office rent', amount: -4_200, date: '3d ago', type: 'outflow' },
      { desc: 'Client payment', amount: +8_000, date: '5d ago', type: 'inflow' },
      { desc: 'Utilities', amount: -890, date: '7d ago', type: 'outflow' },
    ],
  },
  {
    id: 'sim-2',
    name: 'Payroll Reserve',
    type: 'Simulated · USDC',
    icon: '💰',
    color: '#00C2FF',
    balance: 8_200,
    currency: 'USDC',
    transactions: [
      { desc: 'Payroll funding', amount: +10_000, date: '2d ago', type: 'inflow' },
      { desc: 'Salary disbursement', amount: -1_800, date: '4d ago', type: 'outflow' },
    ],
  },
  {
    id: 'sim-3',
    name: 'Emergency Reserve',
    type: 'Simulated · USDC',
    icon: '🛡️',
    color: '#FB7C58',
    balance: 25_000,
    currency: 'USDC',
    transactions: [
      { desc: 'Initial funding', amount: +25_000, date: '30d ago', type: 'inflow' },
    ],
  },
];

function relTime(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const diff = Date.now() - d.getTime();
  const hrs = Math.floor(diff / 3_600_000);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="p-1 hover:bg-white/10 rounded transition-colors"
    >
      {copied ? <CheckCircle className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-[#475569]" />}
    </button>
  );
}

type SelectedAccount =
  | { kind: 'live'; wallet: TreasuryWallet }
  | { kind: 'sim'; account: typeof SIM_ACCOUNTS[0] };

export default function AccountsPage() {
  const [treasury, setTreasury] = useState<TreasuryOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<SelectedAccount | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      let ov = await treasuryService.getOverview();

      // Auto-seed if no wallets or wallet address is invalid
      const SYSTEM_PROGRAM = '11111111111111111111111111111111';
      const addr = ov?.wallets?.[0]?.address ?? '';
      const needsSeed =
        !ov || ov.wallets.length === 0 ||
        addr === SYSTEM_PROGRAM || addr === '' || addr.startsWith('0x');

      if (needsSeed) {
        try {
          await treasuryService.seedTreasury();
          ov = await treasuryService.getOverview();
        } catch { /* seed failed — continue with what we have */ }
      }

      setTreasury(ov);
      // Auto-select first live wallet if available
      if (ov?.wallets?.length) {
        setSelected({ kind: 'live', wallet: ov.wallets[0] });
      } else {
        setSelected({ kind: 'sim', account: SIM_ACCOUNTS[0] });
      }
    } catch {
      setSelected({ kind: 'sim', account: SIM_ACCOUNTS[0] });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const liveWallets = treasury?.wallets ?? [];
  const totalLive = liveWallets.reduce((s, w) => s + w.balances.reduce((b, t) => b + t.usd, 0), 0);
  const totalSim = SIM_ACCOUNTS.reduce((s, a) => s + a.balance, 0);
  const grandTotal = totalLive + totalSim;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">Accounts</h1>
          <p className="text-[var(--text-secondary)] mt-1">Treasury wallets &amp; simulated accounts</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={load} className="gap-1">
            <RefreshCw className="w-3 h-3" /> Refresh
          </Button>
          <Button variant="primary" className="gap-2">
            <Plus className="w-4 h-4" /> Add Account
          </Button>
        </div>
      </div>

      {/* Total row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <p className="text-xs text-[#64748B] mb-1">Grand Total</p>
          <p className="text-xl font-bold text-white">{formatCurrency(grandTotal)}</p>
          <p className="text-xs text-[#475569] mt-1">{liveWallets.length + SIM_ACCOUNTS.length} accounts</p>
        </div>
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <div className="flex items-center gap-1 mb-1">
            <Zap className="w-3 h-3 text-purple-400" />
            <p className="text-xs text-[#64748B]">On-chain (Solana)</p>
          </div>
          <p className="text-xl font-bold text-white">{formatCurrency(totalLive)}</p>
          <p className="text-xs text-[#475569] mt-1">{liveWallets.length} wallet{liveWallets.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <p className="text-xs text-[#64748B] mb-1">Simulated</p>
          <p className="text-xl font-bold text-white">{formatCurrency(totalSim)}</p>
          <p className="text-xs text-[#475569] mt-1">{SIM_ACCOUNTS.length} accounts</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Account list */}
        <div className="lg:col-span-2 space-y-2">
          {/* Live wallets */}
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
            </div>
          ) : liveWallets.length > 0 ? (
            <>
              <p className="text-xs text-[#475569] uppercase tracking-wider px-1 pb-1">Live · Solana Devnet</p>
              {liveWallets.map(w => {
                const totalUSD = w.balances.reduce((s, b) => s + b.usd, 0);
                const isActive = selected?.kind === 'live' && selected.wallet.id === w.id;
                return (
                  <div
                    key={w.id}
                    onClick={() => setSelected({ kind: 'live', wallet: w })}
                    className={`cursor-pointer rounded-xl border p-4 transition-all ${
                      isActive ? 'border-purple-500/60 bg-purple-500/5' : 'border-[#1E3A5F] bg-[#0B1426] hover:border-[#2E4A6F]'
                    }`}
                    style={{ borderLeft: `3px solid #9945FF` }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">◎</span>
                        <div>
                          <p className="text-sm font-medium text-white">{w.label || w.network}</p>
                          <p className="text-xs font-mono text-[#475569]">
                            {w.address ? `${w.address.slice(0, 6)}…${w.address.slice(-4)}` : '—'}
                          </p>
                        </div>
                      </div>
                      <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-[10px]">Live</Badge>
                    </div>
                    <p className="text-lg font-bold text-white">{formatCurrency(totalUSD)}</p>
                    <div className="flex gap-3 mt-1">
                      {w.balances.map(b => (
                        <span key={b.token} className="text-xs text-[#475569]">
                          {b.balance.toFixed(b.token === 'SOL' ? 4 : 2)} {b.token}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            <div className="text-center py-6 bg-[#0B1426] border border-dashed border-[#1E3A5F] rounded-xl">
              <Wallet className="w-8 h-8 text-[#475569] mx-auto mb-2" />
              <p className="text-xs text-[#475569]">No live wallets — seed devnet from Overview</p>
            </div>
          )}

          {/* Simulated accounts */}
          <p className="text-xs text-[#475569] uppercase tracking-wider px-1 pb-1 pt-3">Simulated Accounts</p>
          {SIM_ACCOUNTS.map(acc => {
            const isActive = selected?.kind === 'sim' && selected.account.id === acc.id;
            return (
              <div
                key={acc.id}
                onClick={() => setSelected({ kind: 'sim', account: acc })}
                className={`cursor-pointer rounded-xl border p-4 transition-all ${
                  isActive ? 'border-purple-500/60 bg-purple-500/5' : 'border-[#1E3A5F] bg-[#0B1426] hover:border-[#2E4A6F]'
                }`}
                style={{ borderLeft: `3px solid ${acc.color}` }}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{acc.icon}</span>
                    <div>
                      <p className="text-sm font-medium text-white">{acc.name}</p>
                      <p className="text-xs text-[#475569]">{acc.type}</p>
                    </div>
                  </div>
                  <Badge className="bg-[#1E3A5F] text-[#64748B] text-[10px]">Simulated</Badge>
                </div>
                <p className="text-lg font-bold text-white">{formatCurrency(acc.balance)}</p>
              </div>
            );
          })}
        </div>

        {/* Account detail */}
        <div className="lg:col-span-3">
          {selected === null ? (
            <Card>
              <CardContent className="flex items-center justify-center py-16">
                <p className="text-[#475569]">Select an account to view details</p>
              </CardContent>
            </Card>
          ) : selected.kind === 'live' ? (
            <LiveWalletDetail wallet={selected.wallet} treasury={treasury!} />
          ) : (
            <SimAccountDetail account={selected.account} />
          )}
        </div>
      </div>
    </div>
  );
}

function LiveWalletDetail({ wallet, treasury }: { wallet: TreasuryWallet; treasury: TreasuryOverview }) {
  const totalUSD = wallet.balances.reduce((s, b) => s + b.usd, 0);
  const recentTxs = treasury.recent_transactions?.slice(0, 6) ?? [];

  return (
    <div className="space-y-4">
      {/* Address card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Zap className="w-4 h-4 text-purple-400" />
            {wallet.label || wallet.network}
            <Badge className="bg-green-500/20 text-green-400 border-green-500/30 ml-auto">Live · Solana Devnet</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-xs text-[#64748B] mb-1">Wallet Address</p>
            <div className="flex items-center gap-2 bg-[#0B1426] border border-[#1E3A5F] rounded-xl px-3 py-2">
              <code className="flex-1 text-xs font-mono text-[#F1F5F9] break-all">{wallet.address}</code>
              <CopyButton text={wallet.address} />
              <a
                href={`https://explorer.solana.com/address/${wallet.address}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
                className="p-1 hover:bg-white/10 rounded transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#475569]" />
              </a>
            </div>
          </div>

          {/* Balances */}
          <div className="grid grid-cols-2 gap-3">
            {wallet.balances.map(b => (
              <div key={b.token} className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-3 text-center">
                <p className="text-xs text-[#64748B] mb-1">{b.token}</p>
                <p className="text-xl font-bold text-white">{b.balance.toFixed(b.token === 'SOL' ? 4 : 2)}</p>
                <p className="text-xs text-[#475569]">{formatCurrency(b.usd)}</p>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center bg-gradient-to-r from-purple-600/10 to-pink-600/10 border border-purple-500/20 rounded-xl px-4 py-3">
            <span className="text-sm text-[#94A3B8]">Total Value</span>
            <span className="text-lg font-bold text-white">{formatCurrency(totalUSD)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Recent transactions */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {recentTxs.length === 0 ? (
            <p className="text-sm text-[#475569] text-center py-6">No transactions yet</p>
          ) : (
            <div className="divide-y divide-[#1E3A5F]/60">
              {recentTxs.map((tx, i) => (
                <div key={tx.id || i} className="flex items-center justify-between px-6 py-3 hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${tx.type === 'inflow' ? 'bg-green-500/10' : 'bg-[#1E3A5F]/60'}`}>
                      {tx.type === 'inflow'
                        ? <ArrowDownLeft className="w-3.5 h-3.5 text-green-400" />
                        : <ArrowUpRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                      }
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#F1F5F9] truncate max-w-[180px]">{tx.description}</p>
                      <p className="text-xs text-[#475569]">{relTime(tx.created_at)}</p>
                    </div>
                  </div>
                  <span className={`text-sm font-semibold ${tx.type === 'inflow' ? 'text-green-400' : 'text-[#F1F5F9]'}`}>
                    {tx.type === 'inflow' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SimAccountDetail({ account }: { account: typeof SIM_ACCOUNTS[0] }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <span className="text-xl">{account.icon}</span>
            {account.name}
            <Badge className="bg-[#1E3A5F] text-[#64748B] ml-auto">Simulated</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-gradient-to-r from-[#0B1426] to-[#111B2E] border border-[#1E3A5F] rounded-xl p-5 text-center"
            style={{ borderLeft: `4px solid ${account.color}` }}>
            <p className="text-xs text-[#64748B] mb-2">Current Balance</p>
            <p className="text-4xl font-bold text-white">{formatCurrency(account.balance)}</p>
            <p className="text-sm text-[#475569] mt-1">{account.currency}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-3 text-center">
              <p className="text-xs text-[#64748B] mb-1">Inflow</p>
              <p className="text-lg font-bold text-green-400">
                +{formatCurrency(account.transactions.filter(t => t.type === 'inflow').reduce((s, t) => s + t.amount, 0))}
              </p>
            </div>
            <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-3 text-center">
              <p className="text-xs text-[#64748B] mb-1">Outflow</p>
              <p className="text-lg font-bold text-[#F1F5F9]">
                {formatCurrency(Math.abs(account.transactions.filter(t => t.type === 'outflow').reduce((s, t) => s + t.amount, 0)))}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Transactions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-[#1E3A5F]/60">
            {account.transactions.map((tx, i) => (
              <div key={i} className="flex items-center justify-between px-6 py-3 hover:bg-white/5 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${tx.type === 'inflow' ? 'bg-green-500/10' : 'bg-[#1E3A5F]/60'}`}>
                    {tx.type === 'inflow'
                      ? <ArrowDownLeft className="w-3.5 h-3.5 text-green-400" />
                      : <ArrowUpRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                    }
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">{tx.desc}</p>
                    <p className="text-xs text-[#475569]">{tx.date}</p>
                  </div>
                </div>
                <span className={`text-sm font-semibold ${tx.amount > 0 ? 'text-green-400' : 'text-[#F1F5F9]'}`}>
                  {tx.amount > 0 ? '+' : ''}{formatCurrency(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
