'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  DollarSign, Search, Check, X, Clock, AlertCircle, Loader2,
  ExternalLink, Zap, UserCheck, RefreshCw, ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { settlementService } from '@/lib/api/settlements';
import type { Settlement, SettlementStats } from '@/lib/api/settlements';

const escrowStatusConfig: Record<string, {
  label: string;
  variant: 'warning' | 'success' | 'error' | 'default';
}> = {
  pending: { label: 'Pending', variant: 'default' },
  pending_approval: { label: 'Awaiting Approval', variant: 'warning' },
  released: { label: 'Released', variant: 'success' },
  refunded: { label: 'Refunded', variant: 'error' },
};

const statusConfig: Record<string, {
  label: string;
  variant: 'warning' | 'success' | 'error' | 'default';
}> = {
  pending: { label: 'Pending', variant: 'warning' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  failed: { label: 'Failed', variant: 'error' },
};

type FilterTab = 'all' | 'pending_approval' | 'confirmed' | 'failed';

export default function SettlementsPage() {
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [stats, setStats] = useState<SettlementStats | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    try {
      const filters: Record<string, string | number> = {};
      if (activeFilter === 'pending_approval') {
        filters.escrow_status = 'pending_approval';
      } else if (activeFilter === 'confirmed') {
        filters.status = 'confirmed';
      } else if (activeFilter === 'failed') {
        filters.status = 'failed';
      }
      if (searchQuery) filters.search = searchQuery;

      const [listRes, statsRes] = await Promise.all([
        settlementService.getSettlements(filters),
        settlementService.getStats(),
      ]);
      setSettlements(listRes.settlements || []);
      setTotal(listRes.total || 0);
      setStats(statsRes);
    } catch {
      setSettlements([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeFilter, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async (id: string) => {
    setActionLoading(id);
    try {
      await settlementService.approveSettlement(id);
      await loadData();
    } catch (err) {
      console.error('[Settlements] Approve failed:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (id: string) => {
    setActionLoading(id);
    try {
      await settlementService.rejectSettlement(id, rejectReason || 'Rejected by owner');
      setRejectingId(null);
      setRejectReason('');
      await loadData();
    } catch (err) {
      console.error('[Settlements] Reject failed:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleRetry = async (id: string) => {
    setActionLoading(id);
    try {
      await settlementService.retrySettlement(id);
      await loadData();
    } catch (err) {
      console.error('[Settlements] Retry failed:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const filterTabs: { key: FilterTab; label: string; count?: number }[] = [
    { key: 'all', label: 'All', count: total },
    { key: 'pending_approval', label: 'Pending Approval', count: stats?.pending_approval },
    { key: 'confirmed', label: 'Confirmed', count: stats?.confirmed_count },
    { key: 'failed', label: 'Failed', count: stats?.failed_count },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">x402 Settlements</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Trust-gated agent payments from network negotiations. Approve, reject, or monitor automated settlements.
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          label="Pending Approval"
          value={stats ? `${stats.pending_approval}` : '—'}
          subValue={stats ? formatCurrency(stats.pending_amount) : undefined}
        />
        <StatsCard
          label="Total Settled"
          value={stats ? `${stats.confirmed_count}` : '—'}
          subValue={stats ? formatCurrency(stats.confirmed_volume) : undefined}
        />
        <StatsCard
          label="Pagga Revenue"
          value={stats ? formatCurrency(stats.total_fees) : '—'}
          subValue="Platform fees earned"
        />
        <StatsCard
          label="Auto vs Manual"
          value={stats ? `${stats.auto_settled_count} / ${stats.manual_settled_count}` : '—'}
          subValue={stats && (stats.auto_settled_count + stats.manual_settled_count) > 0
            ? `${Math.round((stats.auto_settled_count / (stats.auto_settled_count + stats.manual_settled_count)) * 100)}% auto`
            : undefined
          }
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="flex gap-2 flex-wrap">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeFilter === tab.key
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'bg-white/5 text-[var(--text-secondary)] hover:bg-white/10'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-1.5 text-xs opacity-70">({tab.count})</span>
              )}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-tertiary)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sessions, nodes..."
            className="w-full pl-9 pr-3 py-2 bg-white/5 border border-[var(--border-default)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {/* Settlements Table */}
      {isLoading ? (
        <Card className="p-12 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--text-secondary)]" />
          <span className="ml-2 text-[var(--text-secondary)]">Loading settlements...</span>
        </Card>
      ) : settlements.length === 0 ? (
        <Card className="p-12 text-center">
          <ShieldCheck className="w-12 h-12 mx-auto text-[var(--text-tertiary)] mb-3" />
          <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-1">No settlements yet</h3>
          <p className="text-sm text-[var(--text-secondary)]">
            Settlements will appear here when agents negotiate deals on the network.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border-default)]">
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Session</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">From → To</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Amount</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Fee</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Status</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Escrow</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Mode</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">TX Hash</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Date</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {settlements.map((s) => {
                  const escrow = escrowStatusConfig[s.escrow_status] || { label: s.escrow_status, variant: 'default' as const };
                  const status = statusConfig[s.status] || { label: s.status, variant: 'default' as const };
                  const isPending = s.escrow_status === 'pending_approval';
                  const isFailed = s.status === 'failed' && s.escrow_status !== 'refunded';

                  return (
                    <tr key={s.id} className="border-b border-[var(--border-default)] hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3">
                        <div className="text-sm font-mono text-[var(--text-primary)]">
                          {s.session_code || s.session_id?.slice(0, 8)}
                        </div>
                        {s.session_purpose && (
                          <div className="text-xs text-[var(--text-tertiary)] truncate max-w-[150px]">
                            {s.session_purpose}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-[var(--text-primary)]">
                          {s.from_node_name || s.from_node_id?.slice(0, 8)} → {s.to_node_name || s.to_node_id?.slice(0, 8)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          {formatCurrency(s.amount)}
                        </div>
                        <div className="text-xs text-[var(--text-tertiary)]">{s.currency}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="text-sm text-[var(--text-secondary)]">
                          {formatCurrency(s.pagga_fee)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={escrow.variant} dot={isPending}>
                          {escrow.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                          {s.approval_mode === 'auto' ? (
                            <><Zap className="w-3 h-3 text-yellow-400" /> Auto</>
                          ) : (
                            <><UserCheck className="w-3 h-3 text-blue-400" /> Manual</>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {s.tx_hash ? (
                          <a
                            href={`https://explorer.solana.com/tx/${s.tx_hash}?cluster=devnet`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-mono text-[var(--accent-primary)] hover:underline"
                          >
                            {s.tx_hash.slice(0, 8)}...
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-[var(--text-tertiary)]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs text-[var(--text-secondary)]">
                          {new Date(s.created_at).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-[var(--text-tertiary)]">
                          {new Date(s.created_at).toLocaleTimeString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center gap-1 justify-end">
                          {isPending && (
                            <>
                              <Button
                                size="sm"
                                onClick={() => handleApprove(s.id)}
                                disabled={actionLoading === s.id}
                                className="h-7 px-2 text-xs bg-green-600 hover:bg-green-700"
                              >
                                {actionLoading === s.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <><Check className="w-3 h-3 mr-1" /> Approve</>
                                )}
                              </Button>
                              {rejectingId === s.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                    placeholder="Reason..."
                                    className="w-24 px-2 py-1 text-xs bg-white/5 border border-[var(--border-default)] rounded"
                                    autoFocus
                                  />
                                  <Button
                                    size="sm"
                                    onClick={() => handleReject(s.id)}
                                    disabled={actionLoading === s.id}
                                    className="h-7 px-2 text-xs bg-red-600 hover:bg-red-700"
                                  >
                                    <X className="w-3 h-3" />
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setRejectingId(s.id)}
                                  className="h-7 px-2 text-xs border-red-600/50 text-red-400 hover:bg-red-600/10"
                                >
                                  <X className="w-3 h-3 mr-1" /> Reject
                                </Button>
                              )}
                            </>
                          )}
                          {isFailed && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRetry(s.id)}
                              disabled={actionLoading === s.id}
                              className="h-7 px-2 text-xs"
                            >
                              {actionLoading === s.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <><RefreshCw className="w-3 h-3 mr-1" /> Retry</>
                              )}
                            </Button>
                          )}
                          {s.rejection_reason && (
                            <span className="text-xs text-red-400 ml-1" title={s.rejection_reason}>
                              <AlertCircle className="w-3 h-3 inline" />
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
