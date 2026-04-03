'use client';

import { useState, useEffect, useCallback } from 'react';
import { agentActionsService } from '@/lib/api/agent-actions';
import type { ProvisioningPlan, AgentAction } from '@/lib/api/agent-actions';

const actionIcons: Record<string, string> = {
  file_state_filing: '🏛️',
  generate_operating_agreement: '📜',
  prepare_ein_application: '📋',
  generate_contractor_agreement: '📄',
  init_cap_table: '📊',
  init_compliance: '🛡️',
};

const statusConfig: Record<string, { label: string; color: string; icon: string }> = {
  pending_approval: { label: 'Needs Approval', color: 'text-yellow-400', icon: '⏳' },
  approved: { label: 'Approved', color: 'text-blue-400', icon: '✓' },
  executing: { label: 'Running', color: 'text-purple-400', icon: '⚡' },
  completed: { label: 'Done', color: 'text-green-400', icon: '✅' },
  failed: { label: 'Failed', color: 'text-red-400', icon: '❌' },
  rejected: { label: 'Rejected', color: 'text-zinc-400', icon: '✗' },
};

interface FormationPlanCardProps {
  planId: string;
}

export default function FormationPlanCard({ planId }: FormationPlanCardProps) {
  const [plan, setPlan] = useState<ProvisioningPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState<string | null>(null);

  const loadPlan = useCallback(async () => {
    try {
      const data = await agentActionsService.getPlan(planId);
      setPlan(data);
    } catch (err) {
      console.error('Failed to load formation plan:', err);
    } finally {
      setLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    loadPlan();
    const interval = setInterval(() => {
      // Stop polling once plan is terminal
      if (plan && ['completed', 'partial', 'failed'].includes(plan.status)) return;
      loadPlan();
    }, 5000);
    return () => clearInterval(interval);
  }, [loadPlan, plan?.status]);

  const handleApprove = async (actionId: string) => {
    setApproving(actionId);
    try {
      await agentActionsService.approveAction(actionId);
      await loadPlan();
    } catch (err) {
      console.error('Failed to approve action:', err);
    } finally {
      setApproving(null);
    }
  };

  if (loading || !plan) {
    return (
      <div className="rounded-xl border border-[#1E3A5F] bg-[#0B1426] p-4">
        <div className="flex items-center gap-2 text-[#94A3B8] text-xs">
          <span className="animate-pulse">⚡</span> Loading setup plan...
        </div>
      </div>
    );
  }

  const actions = (plan.actions || []).sort((a, b) => a.priority - b.priority);
  const completed = actions.filter(a => a.status === 'completed').length;
  const total = plan.total_actions;
  const companyName = (actions[0]?.input as Record<string, string>)?.company_name || 'Company';

  return (
    <div className="rounded-xl border border-[#1E3A5F] bg-[#0B1426] overflow-hidden max-w-[520px]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#1E3A5F]/60 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm">📋</span>
          <h3 className="text-sm font-semibold text-[#F1F5F9]">{companyName} — Full Setup Queue</h3>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#2DDAB1]/10 text-[#2DDAB1] font-medium">
          {completed}/{total}
        </span>
      </div>

      {/* Progress bar */}
      <div className="px-4 pt-3">
        <div className="h-1.5 bg-[#1E3A5F]/40 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#2DDAB1] rounded-full transition-all duration-700 ease-out"
            style={{ width: `${total > 0 ? (completed / total) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* Actions table */}
      <div className="px-4 py-3">
        <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0">
          {/* Header row */}
          <div className="text-[10px] text-[#64748B] font-medium uppercase tracking-wider pb-1.5 border-b border-[#1E3A5F]/40">
            Task
          </div>
          <div className="text-[10px] text-[#64748B] font-medium uppercase tracking-wider pb-1.5 border-b border-[#1E3A5F]/40 text-right">
            Status
          </div>

          {/* Action rows */}
          {actions.map((action) => {
            const label = (action.input as Record<string, string>)?.label || action.action_type;
            const status = statusConfig[action.status] || statusConfig.pending_approval;
            const icon = actionIcons[action.action_type] || '📄';

            return (
              <div key={action.id} className="contents">
                <div className="flex items-center gap-2 py-2 border-b border-[#1E3A5F]/20">
                  <span className="text-xs">{icon}</span>
                  <span className="text-xs text-[#E2E8F0]">{label}</span>
                </div>
                <div className="flex items-center justify-end gap-2 py-2 border-b border-[#1E3A5F]/20">
                  <span className={`flex items-center gap-1 text-[11px] ${status.color}`}>
                    <span>{status.icon}</span>
                    <span>{status.label}</span>
                  </span>
                  {action.status === 'pending_approval' && (
                    <button
                      onClick={() => handleApprove(action.id)}
                      disabled={approving === action.id}
                      className="text-[10px] px-2 py-0.5 rounded bg-[#2DDAB1]/20 text-[#2DDAB1] hover:bg-[#2DDAB1]/30 transition-colors disabled:opacity-50"
                    >
                      {approving === action.id ? '...' : 'Approve'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
