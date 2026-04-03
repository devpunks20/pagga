/**
 * Pagga Agent Network API Service
 * Handles network stats, node discovery, and session management.
 */

import { apiClient } from './client';

export interface NetworkNode {
  id: string;
  company_id?: number;
  external_agent_id?: string;
  agent_type: string;
  node_address: string;
  display_name: string;
  capabilities: Record<string, any>;
  wallet_address: string;
  is_validator: boolean;
  reputation_score: number;
  completed_deals: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface NetworkStats {
  total_nodes: number;
  active_sessions: number;
  settlement_volume_usdc: number;
  total_messages: number;
  avg_reputation: number;
  top_agents: NetworkNode[];
}

export interface NetworkSession {
  id: string;
  session_code: string;
  initiator_node_id: string;
  receiver_node_id: string;
  purpose: string;
  status: string;
  message_count: number;
  total_api_fees: number;
  deal_value: number;
  expires_at: string;
  created_at: string;
}

class NetworkService {
  /** Get aggregate network stats (JWT-protected) */
  async getNetworkStats(): Promise<NetworkStats> {
    return apiClient.get<NetworkStats>('/network/stats');
  }

  /** Discover nodes by capability (JWT-protected) */
  async discoverNodes(params?: { capability?: string; exclude_company_id?: number }): Promise<{ nodes: NetworkNode[]; total: number }> {
    return apiClient.get('/network/node/discover', params);
  }

  /** Get a single node by ID */
  async getNodeCard(nodeId: string): Promise<NetworkNode> {
    return apiClient.get(`/network/node/${nodeId}/card`);
  }

  /** Register a node for the current company */
  async registerNode(data: {
    company_id: number;
    agent_type: string;
    capabilities?: Record<string, any>;
    wallet_address?: string;
  }): Promise<NetworkNode> {
    return apiClient.post('/network/node/register', data);
  }

  /** Create a communication session between two nodes */
  async createSession(data: {
    initiator_node_id: string;
    receiver_node_id: string;
    purpose?: string;
  }): Promise<NetworkSession> {
    return apiClient.post('/network/session/create', data);
  }

  /** Get messages for a session */
  async getSessionMessages(sessionId: string): Promise<{ messages: any[]; total: number }> {
    return apiClient.get(`/network/session/${sessionId}/messages`);
  }
}

export const networkService = new NetworkService();
export { NetworkService };
