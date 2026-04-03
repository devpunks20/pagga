'use client';

import { useState, useEffect, useCallback } from 'react';
import { DollarSign, Plus, Search, Download, Check, X, Clock, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { reimbursementsService } from '@/lib/api/reimbursements';
import type { Reimbursement, ReimbursementStatus } from '@/types/api';

const statusConfig: Record<ReimbursementStatus, {
  label: string;
  variant: 'warning' | 'success' | 'error' | 'default';
  icon: any;
  color: string;
}> = {
  PENDING: {
    label: 'Pending',
    variant: 'warning' as const,
    icon: Clock,
    color: 'text-yellow-400',
  },
  APPROVED: {
    label: 'Approved',
    variant: 'success' as const,
    icon: Check,
    color: 'text-green-400',
  },
  REJECTED: {
    label: 'Rejected',
    variant: 'error' as const,
    icon: X,
    color: 'text-red-400',
  },
  PAID: {
    label: 'Paid',
    variant: 'success' as const,
    icon: Check,
    color: 'text-green-400',
  },
};

export default function ReimbursementsPage() {
  const [reimbursements, setReimbursements] = useState<Reimbursement[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<ReimbursementStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Rejection modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const loadReimbursements = useCallback(async () => {
    try {
      const filters: any = {};
      if (selectedStatus !== 'all') filters.status = selectedStatus;
      const res = await reimbursementsService.getReimbursements(filters);
      setReimbursements(res.reimbursements || []);
    } catch {
      setReimbursements([]);
    } finally {
      setIsLoading(false);
    }
  }, [selectedStatus]);

  useEffect(() => {
    loadReimbursements();
  }, [loadReimbursements]);

  // Calculate stats from real data
  const pending = reimbursements.filter((r) => r.status === 'PENDING');
  const approved = reimbursements.filter((r) => r.status === 'APPROVED');
  const paid = reimbursements.filter((r) => r.status === 'PAID');
  const thisMonth = reimbursements.filter((r) => {
    const date = new Date(r.date);
    const now = new Date();
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  });

  // Filter reimbursements by search
  const filteredReimbursements = reimbursements.filter((r) => {
    const matchesSearch =
      r.employeeName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.merchant?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const handleApprove = async (externalId: string) => {
    setActionLoading(externalId);
    try {
      await reimbursementsService.approveReimbursement(externalId);
      await loadReimbursements();
    } catch (err) {
      console.error('[Reimbursements] Approve failed:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = (externalId: string) => {
    setRejectingId(externalId);
    setRejectModalOpen(true);
  };

  const submitRejection = async () => {
    if (!rejectingId || !rejectionReason.trim()) return;
    setActionLoading(rejectingId);
    setRejectModalOpen(false);
    try {
      await reimbursementsService.rejectReimbursement(rejectingId, rejectionReason);
      await loadReimbursements();
    } catch (err) {
      console.error('[Reimbursements] Reject failed:', err);
    } finally {
      setActionLoading(null);
      setRejectingId(null);
      setRejectionReason('');
    }
  };

  const closeRejectModal = () => {
    setRejectModalOpen(false);
    setRejectingId(null);
    setRejectionReason('');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-accent-purple"></div>
          <p className="text-[var(--text-secondary)]">Loading reimbursements...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Reimbursements</h1>
          <p className="text-[var(--text-secondary)]">Manage employee expense reimbursements</p>
        </div>
        <Button variant="primary" className="transition-all hover:scale-105">
          <Plus className="w-4 h-4 mr-2" />
          New Request
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          label="Pending Approval"
          value={formatCurrency(pending.reduce((sum, r) => sum + r.amount, 0))}
          subValue={`${pending.length} requests`}
        />
        <StatsCard
          label="Approved"
          value={formatCurrency(approved.reduce((sum, r) => sum + r.amount, 0))}
          subValue={`${approved.length} requests`}
        />
        <StatsCard
          label="Paid This Month"
          value={formatCurrency(paid.reduce((sum, r) => sum + r.amount, 0))}
          subValue={`${paid.length} payments`}
        />
        <StatsCard
          label="This Month Total"
          value={formatCurrency(thisMonth.reduce((sum, r) => sum + r.amount, 0))}
          subValue={`${thisMonth.length} requests`}
        />
      </div>

      {/* Filters */}
      <Card className="p-4 transition-all hover:shadow-md animate-in fade-in duration-300">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[var(--text-tertiary)] transition-colors peer-focus:text-accent-purple" />
            <input
              type="text"
              placeholder="Search by employee, description, or merchant..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="peer w-full pl-10 pr-4 py-2 bg-white/5 border border-[var(--border-subtle)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent-purple transition-all"
            />
          </div>

          {/* Status Filter */}
          <div className="flex gap-2">
            {(['all', 'PENDING', 'APPROVED', 'REJECTED', 'PAID'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status as typeof selectedStatus)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all hover:scale-105 ${
                  selectedStatus === status
                    ? 'bg-accent-purple text-white shadow-lg'
                    : 'bg-white/5 text-[var(--text-secondary)] hover:bg-white/10'
                }`}
              >
                {status === 'all' ? 'All' : statusConfig[status as ReimbursementStatus].label}
              </button>
            ))}
          </div>

          {/* Export */}
          <Button variant="secondary" size="sm" className="transition-all hover:scale-105">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </Card>

      {/* Reimbursements Table */}
      <Card className="overflow-hidden transition-all hover:shadow-lg animate-in fade-in duration-400">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-subtle)]">
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Employee
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Description
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Category
                </th>
                <th className="text-right p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Amount
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Date
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Status
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Receipt
                </th>
                <th className="text-right p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredReimbursements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center">
                    <div className="flex flex-col items-center gap-2 animate-in fade-in duration-300">
                      <DollarSign className="w-12 h-12 text-[var(--text-tertiary)]" />
                      <span className="text-[var(--text-secondary)]">No reimbursements found</span>
                      <span className="text-xs text-[var(--text-tertiary)]">Submit a new reimbursement request to get started</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredReimbursements.map((reimbursement, index) => {
                  const StatusIcon = statusConfig[reimbursement.status].icon;
                  const isActioning = actionLoading === reimbursement.externalId;
                  return (
                    <tr
                      key={reimbursement.externalId || reimbursement.id}
                      className="border-b border-[var(--border-subtle)] hover:bg-white/5 hover:border-accent-purple/30 transition-all group"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="font-medium text-[var(--text-primary)]">
                            {reimbursement.employeeName}
                          </span>
                          <span className="text-xs text-[var(--text-tertiary)]">
                            {reimbursement.employeeEmail}
                          </span>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                          <span className="text-sm text-[var(--text-primary)]">
                            {reimbursement.description}
                          </span>
                          {reimbursement.merchant && (
                            <span className="text-xs text-[var(--text-tertiary)]">
                              {reimbursement.merchant}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge variant="default">{reimbursement.category}</Badge>
                      </td>
                      <td className="p-4 text-right">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {formatCurrency(reimbursement.amount)}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="text-sm text-[var(--text-secondary)]">
                          {new Date(reimbursement.date).toLocaleDateString()}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <StatusIcon className={`w-4 h-4 ${statusConfig[reimbursement.status].color}`} />
                          <Badge variant={statusConfig[reimbursement.status].variant}>
                            {statusConfig[reimbursement.status].label}
                          </Badge>
                        </div>
                      </td>
                      <td className="p-4">
                        {reimbursement.receiptUrl ? (
                          <a href={reimbursement.receiptUrl} target="_blank" rel="noreferrer" className="text-accent-purple hover:text-accent-purple/80 text-sm">
                            View Receipt
                          </a>
                        ) : (
                          <span className="text-xs text-[var(--text-tertiary)]">No receipt</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-2">
                          {isActioning ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[var(--text-tertiary)]" />
                          ) : (
                            <>
                              {reimbursement.status === 'PENDING' && (
                                <>
                                  <Button
                                    variant="success"
                                    size="sm"
                                    onClick={() => handleApprove(reimbursement.externalId)}
                                    className="transition-all hover:scale-110"
                                  >
                                    <Check className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="error"
                                    size="sm"
                                    onClick={() => handleReject(reimbursement.externalId)}
                                    className="transition-all hover:scale-110"
                                  >
                                    <X className="w-4 h-4" />
                                  </Button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Rejection Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center flex-shrink-0">
                <AlertCircle className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">Reject Reimbursement</h3>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Please provide a reason for rejecting this reimbursement request.
                </p>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                Rejection Reason
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Enter the reason for rejection..."
                className="w-full px-3 py-2 bg-white/5 border border-[var(--border-subtle)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 transition-all resize-none"
                rows={4}
                autoFocus
              />
            </div>

            <div className="flex gap-3 justify-end">
              <Button
                variant="secondary"
                size="sm"
                onClick={closeRejectModal}
              >
                Cancel
              </Button>
              <Button
                variant="error"
                size="sm"
                onClick={submitRejection}
                disabled={!rejectionReason.trim()}
                className="transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              >
                <X className="w-4 h-4 mr-1.5" />
                Reject Request
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
