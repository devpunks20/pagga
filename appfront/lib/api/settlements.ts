/**
 * Pagga x402 Settlements API Service
 * Handles trust-gated agent payment settlements.
 */

import { apiClient } from './client';

export interface Settlement {
  id: string;
  session_id: string;
  from_node_id: string;
  to_node_id: string;
  amount: number;
  currency: string;
  network: string;
  tx_hash?: string;
  pagga_fee: number;
  escrow_status: string; // pending, pending_approval, released, refunded
  status: string; // pending, confirmed, failed
  company_id?: string;
  approval_mode: string; // auto, manual
  approved_by?: string;
  rejected_at?: string;
  rejection_reason?: string;
  created_at: string;
  confirmed_at?: string;
  // Joined fields
  from_node_name?: string;
  to_node_name?: string;
  session_code?: string;
  session_purpose?: string;
}

export interface SettlementStats {
  total_volume: number;
  pending_approval: number;
  pending_amount: number;
  confirmed_count: number;
  confirmed_volume: number;
  failed_count: number;
  total_fees: number;
  auto_settled_count: number;
  manual_settled_count: number;
}

export interface SettlementFilters {
  status?: string;
  escrow_status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface SettlementsListResponse {
  settlements: Settlement[];
  total: number;
  limit: number;
  offset: number;
}

class SettlementService {
  /** Get paginated list of settlements with optional filters */
  async getSettlements(filters?: SettlementFilters): Promise<SettlementsListResponse> {
    return apiClient.get<SettlementsListResponse>('/settlements', filters);
  }

  /** Get aggregate settlement statistics */
  async getStats(): Promise<SettlementStats> {
    return apiClient.get<SettlementStats>('/settlements/stats');
  }

  /** Get a single settlement by ID */
  async getSettlement(id: string): Promise<Settlement> {
    return apiClient.get<Settlement>(`/settlements/${id}`);
  }

  /** Approve a pending settlement */
  async approveSettlement(id: string): Promise<Settlement> {
    return apiClient.post<Settlement>(`/settlements/${id}/approve`);
  }

  /** Reject a pending settlement */
  async rejectSettlement(id: string, reason: string): Promise<Settlement> {
    return apiClient.post<Settlement>(`/settlements/${id}/reject`, { reason });
  }

  /** Retry a failed settlement */
  async retrySettlement(id: string): Promise<Settlement> {
    return apiClient.post<Settlement>(`/settlements/${id}/retry`);
  }
}

export const settlementService = new SettlementService();
export default settlementService;
