import { apiClient } from './client';

// ── Types ────────────────────────────────────────────────────────────────────

export interface AgentService {
  name: string;
  description: string;
  agent_id: string;
  agent_name: string;
  category: string;
}

export interface AgentServiceGroup {
  agent_id: string;
  agent_name: string;
  model: string;
  description: string;
  services: AgentService[];
}

export interface ServiceRequest {
  id: string;
  company_id: string;
  agent_id: string;
  service_name: string;
  user_message: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  response?: string;
  message_id?: string;
  tokens_used: number;
  duration_ms: number;
  created_at: string;
  completed_at?: string;
}

export interface ActivityFeedItem {
  id: string;
  type: 'service_request' | 'exchange' | 'report' | 'chat';
  agent_id: string;
  agent_name?: string;
  to_agent_id?: string;
  title: string;
  description?: string;
  status?: string;
  credits?: number;
  tokens_used?: number;
  created_at: string;
}

export interface AgentCredit {
  id: string;
  company_id: string;
  agent_id: string;
  credits: number;
  reputation: number;
  tasks_completed: number;
  tasks_failed: number;
  help_given: number;
  help_received: number;
  knowledge_shared: number;
  last_earned_at?: string;
  created_at: string;
  updated_at: string;
}

export interface AgentExchange {
  id: string;
  company_id: string;
  from_agent_id: string;
  to_agent_id: string;
  exchange_type: 'help_request' | 'knowledge_share' | 'insight' | 'delegation';
  task: string;
  response?: string;
  status: string;
  credits_earned: number;
  tokens_used: number;
  duration_ms: number;
  created_at: string;
}

export interface KBDocumentBasic {
  id: string;
  title: string;
  file_name: string;
  status: string;
  chunk_count: number;
  created_at: string;
}

export interface MemoryBasic {
  id: string;
  agent_id: string;
  category: string;
  topic: string;
  content: string;
  confidence: number;
  shared: boolean;
  created_at: string;
}

// ── Service ──────────────────────────────────────────────────────────────────

class MarketplaceService {
  async getServiceCatalog(): Promise<{
    agents: AgentServiceGroup[];
    total: number;
  }> {
    return apiClient.get('/marketplace/services');
  }

  async createServiceRequest(data: {
    agent_id: string;
    service_name: string;
    message: string;
  }): Promise<{ request: ServiceRequest; response: string }> {
    return apiClient.post('/marketplace/service-request', data);
  }

  async getActivityFeed(params?: {
    limit?: number;
  }): Promise<{ items: ActivityFeedItem[]; total: number }> {
    const query = new URLSearchParams();
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return apiClient.get(`/marketplace/activity${qs ? `?${qs}` : ''}`);
  }

  async getCredits(): Promise<{ agents: AgentCredit[]; total: number }> {
    return apiClient.get('/marketplace/credits');
  }

  async getExchanges(params?: {
    limit?: number;
  }): Promise<{ exchanges: AgentExchange[]; total: number }> {
    const query = new URLSearchParams();
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return apiClient.get(`/marketplace/exchanges${qs ? `?${qs}` : ''}`);
  }

  async getAgentKnowledge(agentId: string): Promise<{
    documents: KBDocumentBasic[];
    memories: MemoryBasic[];
    document_count: number;
    memory_count: number;
  }> {
    return apiClient.get(`/marketplace/agents/${agentId}/knowledge`);
  }

  async shareDocumentWithAgent(
    agentId: string,
    documentId: string,
    sharedBy?: string
  ): Promise<{ status: string; agent_id: string }> {
    return apiClient.post(`/marketplace/agents/${agentId}/knowledge/share`, {
      document_id: documentId,
      shared_by: sharedBy || 'user',
    });
  }

  async getAgentServices(
    agentId: string
  ): Promise<{ services: AgentService[]; total: number }> {
    return apiClient.get(`/marketplace/agents/${agentId}/services`);
  }
}

export const marketplaceService = new MarketplaceService();
export default marketplaceService;
