'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Activity, CheckCircle2, XCircle, Clock, AlertCircle, Loader2,
  Wallet, CreditCard, FileSignature, ShieldCheck, PieChart, Building2,
  ChevronRight, Zap, Bot, BarChart3, Timer, Hash, Cpu, Filter
} from 'lucide-react';
import { agentActionsService } from '@/lib/api/agent-actions';
import type { AgentAction, ProvisioningPlan, CompanyFeature } from '@/lib/api/agent-actions';
import { agentReportsService } from '@/lib/api/agent-reports';
import type { UnifiedActivityEntry, DashboardSummary, AgentStat } from '@/lib/api/agent-reports';

// Agent display config
const agentConfig: Record<string, { name: string; icon: string; color: string }> = {
  cfo: { name: 'CFO', icon: '💰', color: 'text-yellow-400' },
  legal: { name: 'Legal', icon: '📜', color: 'text-blue-400' },
  compliance: { name: 'Compliance', icon: '🛡️', color: 'text-green-400' },
  formation: { name: 'Formation', icon: '🏛️', color: 'text-purple-400' },
  payroll: { name: 'Payroll', icon: '💸', color: 'text-cyan-400' },
  intelligence: { name: 'Intelligence', icon: '📊', color: 'text-orange-400' },
  hub: { name: 'Hub', icon: '🧠', color: 'text-indigo-400' },
};

const actionLabels: Record<string, string> = {
  create_wallet: 'Create Company Wallet',
  provision_bank_account: 'Open Bank Account',
  provision_card: 'Issue Virtual Card',
  setup_onchain_signature: 'Set Up On-Chain Signature',
  init_compliance: 'Initialize Compliance Monitoring',
  init_cap_table: 'Initialize Cap Table',
  file_state_filing: 'State Filing (Articles / Certificate)',
  generate_operating_agreement: 'Generate Operating Agreement / Bylaws',
  prepare_ein_application: 'EIN Application Preparation',
  generate_contractor_agreement: 'Generate Contractor Agreement',
};

const featureIcons: Record<string, React.ReactNode> = {
  wallet: <Wallet className="w-4 h-4" />,
  bank_account: <Building2 className="w-4 h-4" />,
  virtual_card: <CreditCard className="w-4 h-4" />,
  onchain_signature: <FileSignature className="w-4 h-4" />,
  compliance_monitoring: <ShieldCheck className="w-4 h-4" />,
  cap_table: <PieChart className="w-4 h-4" />,
};

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending_approval: { label: 'Pending Approval', color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20', icon: <Clock className="w-3.5 h-3.5" /> },
  approved: { label: 'Approved', color: 'text-blue-400 bg-blue-400/10 border-blue-400/20', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  executing: { label: 'Executing', color: 'text-purple-400 bg-purple-400/10 border-purple-400/20', icon: <Loader2 className="w-3.5 h-3.5 animate-spin" /> },
  completed: { label: 'Completed', color: 'text-green-400 bg-green-400/10 border-green-400/20', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  failed: { label: 'Failed', color: 'text-red-400 bg-red-400/10 border-red-400/20', icon: <XCircle className="w-3.5 h-3.5" /> },
  rejected: { label: 'Rejected', color: 'text-zinc-400 bg-zinc-400/10 border-zinc-400/20', icon: <XCircle className="w-3.5 h-3.5" /> },
  running: { label: 'Running', color: 'text-purple-400 bg-purple-400/10 border-purple-400/20', icon: <Loader2 className="w-3.5 h-3.5 animate-spin" /> },
  pending: { label: 'Pending', color: 'text-zinc-400 bg-zinc-400/10 border-zinc-400/20', icon: <Clock className="w-3.5 h-3.5" /> },
  blocked: { label: 'Blocked', color: 'text-orange-400 bg-orange-400/10 border-orange-400/20', icon: <AlertCircle className="w-3.5 h-3.5" /> },
  needs_approval: { label: 'Needs Approval', color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20', icon: <Clock className="w-3.5 h-3.5" /> },
};

function formatTokens(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toString();
}

function formatDuration(ms: number): string {
  if (ms >= 60000) return `${(ms / 60000).toFixed(1)}m`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${ms}ms`;
}

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function humanizeAction(action: string): string {
  return actionLabels[action] || action.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export default function AgentActivityPage() {
  // Existing state for approval flow
  const [pendingActions, setPendingActions] = useState<AgentAction[]>([]);
  const [plans, setPlans] = useState<ProvisioningPlan[]>([]);
  const [features, setFeatures] = useState<CompanyFeature[]>([]);
  const [approving, setApproving] = useState<string | null>(null);

  // New state for back-office
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [agentStats, setAgentStats] = useState<AgentStat[]>([]);
  const [unifiedFeed, setUnifiedFeed] = useState<UnifiedActivityEntry[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [actionsRes, plansRes, featuresRes, summaryRes, statsRes, feedRes] = await Promise.all([
        agentActionsService.getActions({ status: 'pending_approval' }),
        agentActionsService.getPlans(),
        agentActionsService.getFeatures(),
        agentReportsService.getDashboardSummary(),
        agentReportsService.getStats(),
        agentReportsService.getUnifiedFeed({
          limit: 50,
          ...(selectedAgent !== 'all' ? { agent_id: selectedAgent } : {}),
        }),
      ]);
      setPendingActions(actionsRes.actions || []);
      setPlans(plansRes.plans || []);
      setFeatures(featuresRes.features || []);
      setSummary(summaryRes);
      setAgentStats(statsRes.agents || []);
      setUnifiedFeed(feedRes.entries || []);
    } catch (err) {
      console.error('Failed to load activity data:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedAgent]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 15000);
    return () => clearInterval(interval);
  }, [loadData]);

  const handleApprove = async (actionId: string) => {
    setApproving(actionId);
    try {
      await agentActionsService.approveAction(actionId);
      await loadData();
    } catch (err) {
      console.error('Failed to approve:', err);
    } finally {
      setApproving(null);
    }
  };

  const handleReject = async (actionId: string) => {
    try {
      await agentActionsService.rejectAction(actionId, 'Rejected by user');
      await loadData();
    } catch (err) {
      console.error('Failed to reject:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-500" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-2">
            <Activity className="w-6 h-6 text-purple-400" />
            Agent Activity
          </h1>
          <p className="text-sm text-zinc-500 mt-1">Back-office view of all agent operations</p>
        </div>
        {pendingActions.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/20">
            <AlertCircle className="w-4 h-4 text-yellow-400" />
            <span className="text-sm font-medium text-yellow-400">{pendingActions.length} pending approval</span>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/50">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-lg bg-purple-500/10">
                <Zap className="w-4 h-4 text-purple-400" />
              </div>
              <span className="text-xs text-zinc-500">Tasks Today</span>
            </div>
            <div className="text-2xl font-bold text-white">{summary.tasks_today}</div>
            <div className="text-xs text-zinc-600 mt-1">{summary.total_tasks.toLocaleString()} total</div>
          </div>
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/50">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-lg bg-cyan-500/10">
                <Hash className="w-4 h-4 text-cyan-400" />
              </div>
              <span className="text-xs text-zinc-500">Tokens Used</span>
            </div>
            <div className="text-2xl font-bold text-white">{formatTokens(summary.tokens_today)}</div>
            <div className="text-xs text-zinc-600 mt-1">{formatTokens(summary.total_tokens)} total</div>
          </div>
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/50">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-lg bg-green-500/10">
                <Cpu className="w-4 h-4 text-green-400" />
              </div>
              <span className="text-xs text-zinc-500">Active Agents</span>
            </div>
            <div className="text-2xl font-bold text-white">{summary.active_agents_today}</div>
            <div className="text-xs text-zinc-600 mt-1">of {Object.keys(agentConfig).length} total</div>
          </div>
          <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/50">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1.5 rounded-lg bg-orange-500/10">
                <Timer className="w-4 h-4 text-orange-400" />
              </div>
              <span className="text-xs text-zinc-500">Avg Response</span>
            </div>
            <div className="text-2xl font-bold text-white">{formatDuration(summary.avg_duration_ms)}</div>
            <div className="text-xs text-zinc-600 mt-1">per task</div>
          </div>
        </div>
      )}

      {/* Provisioning Progress */}
      {plans.filter(p => p.status === 'in_progress').map(plan => (
        <div key={plan.id} className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/50">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-medium text-white">Post-Formation Setup</span>
              <span className="text-xs text-zinc-500">
                {plan.completed_actions}/{plan.total_actions} complete
              </span>
            </div>
            {plan.pending_approval > 0 && (
              <span className="text-xs text-yellow-400">{plan.pending_approval} awaiting approval</span>
            )}
          </div>
          <div className="w-full bg-zinc-800 rounded-full h-2">
            <div
              className="bg-purple-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${plan.total_actions > 0 ? (plan.completed_actions / plan.total_actions) * 100 : 0}%` }}
            />
          </div>
        </div>
      ))}

      {/* Pending Approvals */}
      {pendingActions.length > 0 && (
        <div>
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-yellow-400" />
            Pending Approvals
          </h2>
          <div className="space-y-3">
            {pendingActions.map(action => {
              const agent = agentConfig[action.agent_id] || { name: action.agent_id, icon: '🤖', color: 'text-zinc-400' };
              return (
                <div key={action.id} className="p-4 rounded-xl border border-yellow-400/20 bg-yellow-400/5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{agent.icon}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-white">
                            {actionLabels[action.action_type] || action.action_type}
                          </span>
                          <span className={`text-xs ${agent.color}`}>{agent.name} Agent</span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {new Date(action.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleReject(action.id)}
                        className="px-3 py-1.5 text-xs rounded-lg border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => handleApprove(action.id)}
                        disabled={approving === action.id}
                        className="px-3 py-1.5 text-xs rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium transition-colors disabled:opacity-50 flex items-center gap-1"
                      >
                        {approving === action.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        Approve
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Agent Performance Grid */}
      {agentStats.length > 0 && (
        <div>
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-purple-400" />
            Agent Performance
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {agentStats.map(stat => {
              const agent = agentConfig[stat.agent_id] || { name: stat.agent_id, icon: '🤖', color: 'text-zinc-400' };
              const isSelected = selectedAgent === stat.agent_id;
              return (
                <button
                  key={stat.agent_id}
                  onClick={() => setSelectedAgent(isSelected ? 'all' : stat.agent_id)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'border-purple-500/50 bg-purple-500/10'
                      : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{agent.icon}</span>
                    <span className={`text-xs font-medium ${agent.color}`}>{agent.name}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-zinc-500">Tasks</span>
                      <span className="text-xs text-green-400 font-medium">{stat.tasks_completed}</span>
                    </div>
                    {stat.tasks_failed > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-500">Failed</span>
                        <span className="text-xs text-red-400 font-medium">{stat.tasks_failed}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-zinc-500">Tokens</span>
                      <span className="text-xs text-zinc-300">{formatTokens(stat.total_tokens)}</span>
                    </div>
                    {stat.last_active_at && (
                      <div className="text-[10px] text-zinc-600 pt-1 border-t border-zinc-800">
                        {relativeTime(stat.last_active_at)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Unified Activity Feed */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            Activity Feed
          </h2>
          {selectedAgent !== 'all' && (
            <button
              onClick={() => setSelectedAgent('all')}
              className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"
            >
              <Filter className="w-3 h-3" />
              Filtering: {agentConfig[selectedAgent]?.name || selectedAgent}
              <XCircle className="w-3 h-3 ml-1" />
            </button>
          )}
        </div>
        {unifiedFeed.length === 0 ? (
          <div className="p-12 rounded-xl border border-zinc-800 bg-zinc-900/50 text-center">
            <Activity className="w-8 h-8 text-zinc-700 mx-auto mb-3" />
            <p className="text-sm text-zinc-500">No activity yet</p>
            <p className="text-xs text-zinc-600 mt-1">Activity will appear here as agents process tasks</p>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 divide-y divide-zinc-800/50">
            {unifiedFeed.map(entry => {
              const agent = agentConfig[entry.agent_id] || { name: entry.agent_id, icon: '🤖', color: 'text-zinc-400' };
              const status = statusConfig[entry.status] || statusConfig.pending;
              const isRuntime = entry.source === 'runtime';
              return (
                <div key={`${entry.source}-${entry.id}`} className="p-3 flex items-center gap-3 hover:bg-zinc-800/30 transition-colors">
                  <span className="text-base flex-shrink-0">{agent.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-white truncate">
                        {humanizeAction(entry.action)}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${status.color} flex items-center gap-0.5`}>
                        {status.icon}
                        <span className="hidden sm:inline">{status.label}</span>
                      </span>
                      {isRuntime && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500">chat</span>
                      )}
                      {!isRuntime && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400">action</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className={`text-[10px] ${agent.color}`}>{agent.name}</span>
                      {isRuntime && entry.tokens_used > 0 && (
                        <span className="text-[10px] text-zinc-600">{formatTokens(entry.tokens_used)} tokens</span>
                      )}
                      {isRuntime && entry.duration_ms > 0 && (
                        <span className="text-[10px] text-zinc-600">{formatDuration(entry.duration_ms)}</span>
                      )}
                      <span className="text-[10px] text-zinc-600">{relativeTime(entry.created_at)}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-700 flex-shrink-0" />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Provisioned Services */}
      <div>
        <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <Bot className="w-5 h-5 text-purple-400" />
          Provisioned Services
        </h2>
        {features.length === 0 ? (
          <div className="p-8 rounded-xl border border-zinc-800 bg-zinc-900/50 text-center">
            <p className="text-sm text-zinc-500">No services provisioned yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {features.map(feature => {
              const status = statusConfig[feature.status] || statusConfig.pending_approval;
              return (
                <div key={feature.id} className="p-3 rounded-lg border border-zinc-800 bg-zinc-900/50 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400">
                      {featureIcons[feature.feature_type] || <Building2 className="w-4 h-4" />}
                    </div>
                    <div>
                      <span className="text-sm font-medium text-white capitalize">
                        {feature.feature_type.replace(/_/g, ' ')}
                      </span>
                      {feature.provider && (
                        <span className="text-xs text-zinc-600 ml-2">{feature.provider}</span>
                      )}
                    </div>
                  </div>
                  <div className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${status.color}`}>
                    {status.icon}
                    {status.label}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
