/**
 * AI Agents API Service
 * Handles AI agent marketplace, connections, and task management
 */

import { apiClient } from './client';

/**
 * AI Agent Types
 */
export interface AIAgent {
  id: number;
  externalId: string;
  name: string;
  description: string;
  category: 'Legal' | 'Financial' | 'Operations' | 'Compliance' | 'HR' | 'Sales' | 'Other';
  capabilities: string[];
  pricing: {
    model: 'free' | 'usage' | 'subscription' | 'custom';
    price?: string;
    billingCycle?: 'per_use' | 'monthly' | 'annual';
  };
  configuration?: Record<string, any>;
  webhookUrl?: string;
  isActive: boolean;
  isPublic: boolean;
  createdBy?: string;
  stats?: {
    partners: number;
    tasksCompleted: number;
    avgExecutionTime?: string;
    avgSavings?: string;
    uptime?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PartnerAgent {
  id: number;
  partnerId: number;
  agentId: number;
  agent: AIAgent;
  status: 'active' | 'inactive' | 'paused' | 'error';
  configuration?: Record<string, any>;
  lastExecutedAt?: string;
  executionCount: number;
  connectedAt: string;
  disconnectedAt?: string;
}

export interface AgentTask {
  id: number;
  externalId: string;
  partnerAgentId: number;
  agent: AIAgent;
  taskType: string;
  input: Record<string, any>;
  output?: Record<string, any>;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
  executionTimeMs?: number;
  cost?: number;
  createdAt: string;
}

export interface ConnectAgentRequest {
  agentId: string;
  configuration?: Record<string, any>;
}

export interface ConnectAgentResponse {
  partnerAgent: PartnerAgent;
  message: string;
}

export interface ExecuteAgentRequest {
  taskType: string;
  input: Record<string, any>;
}

export interface ExecuteAgentResponse {
  task: AgentTask;
  message: string;
}

/**
 * AI Agents Service
 */
export class AIAgentsService {
  /**
   * Get all available agents in marketplace
   * @param category Optional category filter
   * @returns List of available agents
   */
  async getAvailableAgents(category?: string): Promise<AIAgent[]> {
    const params = category ? { category } : {};
    const response = await apiClient.get<{ agents: AIAgent[] }>('/agents', params);
    return response.agents || [];
  }

  /**
   * Get agent by ID
   * @param id Agent ID
   * @returns Agent details
   */
  async getAgentById(id: string): Promise<AIAgent> {
    return apiClient.get<AIAgent>(`/agents/${id}`);
  }

  /**
   * Get connected agents for authenticated partner
   * @returns List of connected agents
   */
  async getConnectedAgents(): Promise<PartnerAgent[]> {
    const response = await apiClient.get<{ partnerAgents: PartnerAgent[] }>('/agents/connected');
    return response.partnerAgents || [];
  }

  /**
   * Connect an agent to partner account
   * @param request Connect agent request
   * @returns Connection response
   */
  async connectAgent(request: ConnectAgentRequest): Promise<ConnectAgentResponse> {
    return apiClient.post<ConnectAgentResponse>('/agents/connect', request);
  }

  /**
   * Disconnect an agent from partner account
   * @param partnerAgentId Partner agent connection ID
   */
  async disconnectAgent(partnerAgentId: string): Promise<void> {
    return apiClient.post<void>(`/agents/disconnect/${partnerAgentId}`);
  }

  /**
   * Update agent configuration
   * @param partnerAgentId Partner agent connection ID
   * @param configuration New configuration
   * @returns Updated partner agent
   */
  async updateAgentConfiguration(
    partnerAgentId: string,
    configuration: Record<string, any>
  ): Promise<PartnerAgent> {
    return apiClient.put<PartnerAgent>(`/agents/connected/${partnerAgentId}/config`, {
      configuration,
    });
  }

  /**
   * Execute agent task
   * @param partnerAgentId Partner agent connection ID
   * @param request Task execution request
   * @returns Task execution response
   */
  async executeAgent(
    partnerAgentId: string,
    request: ExecuteAgentRequest
  ): Promise<ExecuteAgentResponse> {
    return apiClient.post<ExecuteAgentResponse>(
      `/agents/connected/${partnerAgentId}/execute`,
      request
    );
  }

  /**
   * Get agent tasks
   * @param partnerAgentId Optional partner agent ID to filter by
   * @param status Optional status filter
   * @returns List of tasks
   */
  async getAgentTasks(partnerAgentId?: string, status?: string): Promise<AgentTask[]> {
    const params: any = {};
    if (partnerAgentId) params.partnerAgentId = partnerAgentId;
    if (status) params.status = status;

    const response = await apiClient.get<{ tasks: AgentTask[] }>('/agents/tasks', params);
    return response.tasks || [];
  }

  /**
   * Get task by ID
   * @param taskId Task ID
   * @returns Task details
   */
  async getTaskById(taskId: string): Promise<AgentTask> {
    return apiClient.get<AgentTask>(`/agents/tasks/${taskId}`);
  }

  /**
   * Cancel running task
   * @param taskId Task ID
   */
  async cancelTask(taskId: string): Promise<void> {
    return apiClient.post<void>(`/agents/tasks/${taskId}/cancel`);
  }

  /**
   * Get agent statistics
   * @returns Agent usage statistics
   */
  async getAgentStatistics(): Promise<{
    connectedAgents: number;
    totalTasks: number;
    completedTasks: number;
    failedTasks: number;
    totalCost: number;
    avgExecutionTime: number;
    byCategory: Record<string, number>;
    byStatus: Record<string, number>;
  }> {
    return apiClient.get<any>('/agents/stats');
  }

  /**
   * Search agents in marketplace
   * @param query Search query
   * @returns Matching agents
   */
  async searchAgents(query: string): Promise<AIAgent[]> {
    const response = await apiClient.get<{ agents: AIAgent[] }>('/agents/search', { q: query });
    return response.agents || [];
  }

  /**
   * Get agent recommendations based on partner profile
   * @returns Recommended agents
   */
  async getRecommendedAgents(): Promise<AIAgent[]> {
    const response = await apiClient.get<{ agents: AIAgent[] }>('/agents/recommendations');
    return response.agents || [];
  }
}

// Export singleton instance
export const aiAgentsService = new AIAgentsService();
export default aiAgentsService;
