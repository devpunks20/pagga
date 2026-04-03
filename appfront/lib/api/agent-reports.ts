import { apiClient } from './client';

export interface AgentReport {
  id: string;
  company_id: string;
  agent_id: string;
  report_type: string;
  title: string;
  summary: string;
  content: string;
  status: string;
  tokens_used: number;
  duration_ms: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AgentActivity {
  id: string;
  agent_id: string;
  action: string;
  status: string;
  tokens_used: number;
  duration_ms: number;
  created_at: string;
}

export interface AgentStat {
  agent_id: string;
  tasks_completed: number;
  tasks_failed: number;
  total_tokens: number;
  avg_duration_ms: number;
  last_active_at: string | null;
  reports_generated: number;
}

export interface UnifiedActivityEntry {
  id: string;
  source: 'runtime' | 'provisioning';
  agent_id: string;
  action: string;
  status: string;
  tokens_used: number;
  duration_ms: number;
  created_at: string;
}

export interface DashboardSummary {
  tasks_today: number;
  tokens_today: number;
  active_agents_today: number;
  total_tasks: number;
  total_tokens: number;
  pending_approvals: number;
  avg_duration_ms: number;
}

class AgentReportsService {
  async getReports(params?: { limit?: number; offset?: number; agent_id?: string }): Promise<{ reports: AgentReport[]; total: number }> {
    return apiClient.get('/agent/reports', params);
  }

  async getActivity(params?: { limit?: number }): Promise<{ activity: AgentActivity[]; total: number }> {
    return apiClient.get('/agent/activity', params);
  }

  async getStats(): Promise<{ agents: AgentStat[] }> {
    return apiClient.get('/agent/stats');
  }

  async getUnifiedFeed(params?: { limit?: number; agent_id?: string }): Promise<{
    entries: UnifiedActivityEntry[];
    total: number;
    runtime_total: number;
    provisioning_total: number;
  }> {
    return apiClient.get('/agent/activity/unified', params);
  }

  async getDashboardSummary(): Promise<DashboardSummary> {
    return apiClient.get('/agent/dashboard-summary');
  }
}

export const agentReportsService = new AgentReportsService();
