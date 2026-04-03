/**
 * Agent Actions API Service
 * Handles provisioning pipeline, agent actions, and company features
 */

import { apiClient } from './client';

// Types
export interface AgentAction {
  id: string;
  company_id: string;
  provisioning_plan_id?: string;
  agent_id: string;
  action_type: string;
  status: 'pending_approval' | 'approved' | 'executing' | 'completed' | 'failed' | 'rejected';
  approval_required: boolean;
  approved_by?: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  error_message?: string;
  priority: number;
  created_at: string;
  approved_at?: string;
  started_at?: string;
  completed_at?: string;
}

export interface ProvisioningPlan {
  id: string;
  company_id: string;
  entity_id?: string;
  workflow_id?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'partial' | 'failed';
  total_actions: number;
  completed_actions: number;
  pending_approval: number;
  triggered_by: string;
  created_at: string;
  completed_at?: string;
  actions?: AgentAction[];
}

export interface CompanyFeature {
  id: string;
  company_id: string;
  feature_type: string;
  status: 'pending' | 'provisioning' | 'active' | 'failed' | 'disabled';
  provider?: string;
  agent_action_id?: string;
  metadata: Record<string, unknown>;
  created_at: string;
  activated_at?: string;
}

export interface FeatureInfo {
  type: string;
  name: string;
  description: string;
  provider: string;
  default: boolean;
}

export interface DefaultFeaturesResponse {
  entity_type: string;
  entity_name: string;
  features: FeatureInfo[];
  defaults: string[];
}

export class AgentActionsService {
  // Agent Actions
  async getActions(filters?: { status?: string; agent_id?: string }): Promise<{ actions: AgentAction[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.agent_id) params.set('agent_id', filters.agent_id);
    const query = params.toString();
    return apiClient.get(`/agent-actions${query ? `?${query}` : ''}`);
  }

  async getAction(id: string): Promise<AgentAction> {
    return apiClient.get(`/agent-actions/${id}`);
  }

  async approveAction(id: string): Promise<{ action: AgentAction; message: string }> {
    return apiClient.post(`/agent-actions/${id}/approve`, {});
  }

  async rejectAction(id: string, reason?: string): Promise<{ action: AgentAction; message: string }> {
    return apiClient.post(`/agent-actions/${id}/reject`, { reason });
  }

  // Provisioning Plans
  async getPlans(): Promise<{ plans: ProvisioningPlan[]; total: number }> {
    return apiClient.get('/provisioning-plans');
  }

  async getPlan(id: string): Promise<ProvisioningPlan> {
    return apiClient.get(`/provisioning-plans/${id}`);
  }

  // Company Features
  async getFeatures(): Promise<{ features: CompanyFeature[]; total: number }> {
    return apiClient.get('/company-features');
  }

  // Activity Feed
  async getActivityFeed(): Promise<{ feed: AgentAction[]; total: number }> {
    return apiClient.get('/activity-feed');
  }

  // Formation Feature Selection
  async getDefaultFeatures(workflowId: string): Promise<DefaultFeaturesResponse> {
    return apiClient.get(`/formation/workflow/${workflowId}/features`);
  }

  async confirmFeatures(workflowId: string, features: string[]): Promise<{ plan: ProvisioningPlan; message: string }> {
    return apiClient.post(`/formation/workflow/${workflowId}/features`, { features });
  }

  // Agent Event Trigger
  async triggerEvent(agentId: string, actionType: string, input?: Record<string, unknown>): Promise<{ plan: ProvisioningPlan; message: string }> {
    return apiClient.post('/agent-events/trigger', { agent_id: agentId, action_type: actionType, input });
  }
}

export const agentActionsService = new AgentActionsService();
