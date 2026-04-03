/**
 * Reimbursements API Service
 * Handles employee expense reimbursement management
 */

import { apiClient } from './client';
import type {
  Reimbursement,
  ReimbursementStatus,
  CreateReimbursementRequest,
} from '@/types/api';

export interface ReimbursementFilters {
  status?: ReimbursementStatus;
  category?: string;
  employee_id?: number;
  page?: number;
  limit?: number;
}

export interface ReimbursementsListResponse {
  reimbursements: Reimbursement[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface ReimbursementStats {
  pending_count: number;
  pending_amount: number;
  approved_count: number;
  approved_amount: number;
  paid_count: number;
  paid_amount: number;
  rejected_count: number;
  rejected_amount: number;
}

export class ReimbursementsService {
  /**
   * Get reimbursements with optional filters
   */
  async getReimbursements(filters?: ReimbursementFilters): Promise<ReimbursementsListResponse> {
    const params: Record<string, any> = {};
    if (filters?.status) params.status = filters.status;
    if (filters?.category) params.category = filters.category;
    if (filters?.employee_id) params.employee_id = filters.employee_id;
    if (filters?.page) params.page = filters.page;
    if (filters?.limit) params.limit = filters.limit;

    return apiClient.get<ReimbursementsListResponse>('/reimbursements', params);
  }

  /**
   * Get a single reimbursement by external ID
   */
  async getReimbursement(id: string): Promise<Reimbursement> {
    return apiClient.get<Reimbursement>(`/reimbursements/${id}`);
  }

  /**
   * Create a new reimbursement request
   */
  async createReimbursement(request: CreateReimbursementRequest): Promise<Reimbursement> {
    return apiClient.post<Reimbursement>('/reimbursements', request);
  }

  /**
   * Update a pending reimbursement
   */
  async updateReimbursement(id: string, request: Partial<CreateReimbursementRequest>): Promise<Reimbursement> {
    return apiClient.put<Reimbursement>(`/reimbursements/${id}`, request);
  }

  /**
   * Approve a pending reimbursement
   */
  async approveReimbursement(id: string, notes?: string): Promise<Reimbursement> {
    return apiClient.post<Reimbursement>(`/reimbursements/${id}/approve`, { notes });
  }

  /**
   * Reject a pending reimbursement
   */
  async rejectReimbursement(id: string, reason: string): Promise<Reimbursement> {
    return apiClient.post<Reimbursement>(`/reimbursements/${id}/reject`, { reason });
  }

  /**
   * Upload a receipt file for a reimbursement
   */
  async uploadReceipt(id: string, file: File): Promise<{ receipt_url: string }> {
    const formData = new FormData();
    formData.append('receipt', file);

    const axios = apiClient.getAxiosInstance();
    const response = await axios.post(`/reimbursements/${id}/receipt/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }
}

// Export singleton instance
export const reimbursementsService = new ReimbursementsService();
export default reimbursementsService;
