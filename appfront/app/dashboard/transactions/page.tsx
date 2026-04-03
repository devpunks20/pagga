'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeftRight, ArrowUpRight, ArrowDownLeft, Search,
  Download, RefreshCw, ExternalLink, Wallet, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { treasuryService, type TreasuryTransaction } from '@/lib/api/treasury';

const CATEGORY_ICONS: Record<string, string> = {
  payroll: '💰',
  invoice_payment: '📄',
  filing_fee: '🏛️',
  subscription: '☁️',
  airdrop: '🪂',
  transfer: '↔️',
  refund: '↩️',
  send_payment: '🚀',
  deposit: '📥',
};

const CATEGORIES = ['All', 'payroll', 'invoice_payment', 'filing_fee', 'subscription', 'airdrop', 'transfer', 'refund'];

function txIcon(cat: string) { return CATEGORY_ICONS[cat] || '💳'; }

function relTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const LIMIT = 20;

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<TreasuryTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<'all' | 'inflow' | 'outflow'>('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await treasuryService.getTransactions(
        page, LIMIT,
        categoryFilter !== 'All' ? categoryFilter : undefined
      );
      setTransactions(res.transactions ?? []);
      setTotal(res.total ?? 0);
    } catch {
      setTransactions([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, categoryFilter]);

  useEffect(() => { loadTransactions(); }, [loadTransactions]);

  const filtered = transactions.filter(tx => {
    const matchSearch = !search ||
      tx.description.toLowerCase().includes(search.toLowerCase()) ||
      tx.category.toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === 'all' || tx.type === typeFilter;
    return matchSearch && matchType;
  });

  const totalInflow = filtered.filter(t => t.type === 'inflow').reduce((s, t) => s + t.amount, 0);
  const totalOutflow = filtered.filter(t => t.type === 'outflow').reduce((s, t) => s + t.amount, 0);
  const net = totalInflow - totalOutflow;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">Transactions</h1>
          <p className="text-[var(--text-secondary)] mt-1">All treasury movements · Solana Devnet</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadTransactions} className="gap-1">
            <RefreshCw className="w-3 h-3" /> Refresh
          </Button>
          <Button variant="secondary" size="sm" className="gap-1">
            <Download className="w-3 h-3" /> Export
          </Button>
        </div>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <ArrowDownLeft className="w-4 h-4 text-green-400" />
            <p className="text-xs text-[#64748B]">Total Inflow</p>
          </div>
          <p className="text-xl font-bold text-green-400">+{formatCurrency(totalInflow)}</p>
          <p className="text-xs text-[#475569] mt-1">{filtered.filter(t => t.type === 'inflow').length} txs</p>
        </div>
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <ArrowUpRight className="w-4 h-4 text-[#94A3B8]" />
            <p className="text-xs text-[#64748B]">Total Outflow</p>
          </div>
          <p className="text-xl font-bold text-[#F1F5F9]">-{formatCurrency(totalOutflow)}</p>
          <p className="text-xs text-[#475569] mt-1">{filtered.filter(t => t.type === 'outflow').length} txs</p>
        </div>
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <ArrowLeftRight className="w-4 h-4 text-purple-400" />
            <p className="text-xs text-[#64748B]">Net Flow</p>
          </div>
          <p className={`text-xl font-bold ${net >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {net >= 0 ? '+' : ''}{formatCurrency(net)}
          </p>
          <p className="text-xs text-[#475569] mt-1">{filtered.length} total</p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4 space-y-3">
          {/* Search + type filter */}
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#475569]" />
              <input
                className="w-full bg-[#0B1426] border border-[#1E3A5F] rounded-xl pl-10 pr-4 py-2 text-sm text-[#F1F5F9] placeholder:text-[#475569] focus:outline-none focus:border-purple-500/60"
                placeholder="Search transactions..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <div className="flex gap-1 bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-1">
              {(['all', 'inflow', 'outflow'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all capitalize ${
                    typeFilter === t ? 'bg-purple-600 text-white' : 'text-[#64748B] hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Category chips */}
          <div className="flex gap-2 flex-wrap">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => { setCategoryFilter(cat); setPage(1); }}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  categoryFilter === cat
                    ? 'bg-purple-600 text-white'
                    : 'bg-[#0B1426] border border-[#1E3A5F] text-[#64748B] hover:border-purple-500/40 hover:text-white'
                }`}
              >
                {cat === 'All' ? 'All categories' : cat.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <Wallet className="w-12 h-12 text-[#475569] mx-auto mb-3" />
              <p className="text-[#64748B] mb-2">No transactions yet</p>
              <p className="text-xs text-[#475569]">Seed the devnet wallet from the Overview page to populate data.</p>
            </div>
          ) : (
            <>
              {/* Column headers */}
              <div className="hidden sm:grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 px-6 py-2 text-xs text-[#475569] uppercase tracking-wide border-b border-[#1E3A5F]">
                <span className="w-9" />
                <span>Description</span>
                <span className="text-right">Amount</span>
                <span className="text-right">Token</span>
                <span className="text-right">When</span>
              </div>

              <div className="divide-y divide-[#1E3A5F]/60">
                {filtered.map((tx, i) => (
                  <div
                    key={tx.id || i}
                    className="flex sm:grid sm:grid-cols-[auto_1fr_auto_auto_auto] gap-4 items-center px-6 py-3.5 hover:bg-white/5 transition-colors group"
                  >
                    {/* Direction icon */}
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      tx.type === 'inflow' ? 'bg-green-500/10' : 'bg-[#1E3A5F]/60'
                    }`}>
                      {tx.type === 'inflow'
                        ? <ArrowDownLeft className="w-4 h-4 text-green-400" />
                        : <ArrowUpRight className="w-4 h-4 text-[#94A3B8]" />
                      }
                    </div>

                    {/* Description + category */}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#F1F5F9] truncate">{tx.description}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-[#475569]">
                          {txIcon(tx.category)} {tx.category.replace(/_/g, ' ')}
                        </span>
                        {(tx as any).tx_hash && !(/^[0-9a-f]{64}$/i.test((tx as any).tx_hash)) && (
                          <a
                            href={`https://explorer.solana.com/tx/${(tx as any).tx_hash}?cluster=devnet`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <ExternalLink className="w-3 h-3" />
                            View on Explorer
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Amount */}
                    <div className={`text-sm font-semibold ${tx.type === 'inflow' ? 'text-green-400' : 'text-[#F1F5F9]'}`}>
                      {tx.type === 'inflow' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </div>

                    {/* Token */}
                    <div className="hidden sm:block text-right">
                      <Badge variant="default" className="text-[10px]">{tx.token || 'USDC'}</Badge>
                    </div>

                    {/* Date */}
                    <div className="hidden sm:block text-xs text-[#475569] text-right whitespace-nowrap">
                      {relTime(tx.created_at)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {total > LIMIT && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-[#1E3A5F]">
                  <span className="text-xs text-[#475569]">
                    Page {page} · {total} total
                  </span>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
                      Previous
                    </Button>
                    <Button variant="secondary" size="sm" disabled={page * LIMIT >= total} onClick={() => setPage(p => p + 1)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
