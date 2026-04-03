/**
 * Contracts API Service
 * Handles contract creation, signing, sharing, and management
 */

import { apiClient } from './client';
import type {
  Contract,
  CreateContractRequest,
  UpdateContractRequest,
  UpdateContractStatusRequest,
  SignContractRequest,
  ShareContractRequest,
  ShareContractResponse,
  PublicShareResponse,
  SignatureData,
  GetSignaturesResponse,
  ContractStatus,
  ContractSearchParams,
  ContractsByStatusParams,
  ContractsByCategoryParams,
  TemplateCategory,
} from '@/types/api';

/**
 * Contracts Service
 */
export class ContractsService {
  /**
   * Get all contracts for authenticated user
   * @returns List of contracts
   */
  async getContracts(): Promise<Contract[]> {
    const response = await apiClient.get<{ contracts: Contract[] }>('/contracts');
    return response.contracts || [];
  }

  /**
   * Get contract by ID
   * @param id Contract ID (external or numeric)
   * @param inviteToken Optional invite token for auto-binding
   * @param email Optional email for auto-binding
   * @returns Contract details
   */
  async getContractById(
    id: string,
    inviteToken?: string,
    email?: string
  ): Promise<Contract> {
    const params: any = {};
    if (inviteToken) params.invite_token = inviteToken;
    if (email) params.email = email;

    return apiClient.get<Contract>(`/contracts/${id}`, params);
  }

  /**
   * Create new contract
   * @param request Create contract request
   * @returns Created contract
   */
  async createContract(request: CreateContractRequest): Promise<Contract> {
    return apiClient.post<Contract>('/contracts', request);
  }

  /**
   * Update contract
   * @param id Contract ID
   * @param request Update contract request
   * @returns Updated contract
   */
  async updateContract(id: string, request: UpdateContractRequest): Promise<Contract> {
    return apiClient.put<Contract>(`/contracts/${id}`, request);
  }

  /**
   * Delete contract
   * @param id Contract ID
   */
  async deleteContract(id: string): Promise<void> {
    return apiClient.delete<void>(`/contracts/${id}`);
  }

  /**
   * Update contract status
   * @param id Contract ID
   * @param request Status update request
   * @returns Updated contract
   */
  async updateContractStatus(
    id: string,
    request: UpdateContractStatusRequest
  ): Promise<Contract> {
    return apiClient.put<Contract>(`/contracts/${id}/status`, request);
  }

  /**
   * Sign contract
   * @param id Contract ID
   * @param request Sign contract request
   * @returns Signature data
   */
  async signContract(id: string, request: SignContractRequest): Promise<SignatureData> {
    const response = await apiClient.post<GetSignaturesResponse>(`/contracts/${id}/sign`, request);
    // Backend returns { contractId, signatures }, we just need the signatures object
    return response.signatures;
  }

  /**
   * Get contract signatures
   * @param id Contract ID
   * @returns Signatures response
   */
  async getContractSignatures(id: string): Promise<SignatureData> {
    const response = await apiClient.get<GetSignaturesResponse>(`/contracts/${id}/signatures`);
    // Backend returns { contractId, signatures }, we just need the signatures object
    return response.signatures;
  }

  /**
   * Request signatures from unsigned parties
   * @param id Contract ID
   * @returns Response with number of emails sent
   */
  async requestSignatures(id: string): Promise<{ status: string; emails_sent: number; message: string }> {
    return apiClient.post<{ status: string; emails_sent: number; message: string }>(`/contracts/${id}/request-signatures`, {});
  }

  /**
   * Share contract with specific users
   * @param id Contract ID
   * @param request Share request with emails
   * @returns Share response with token and URL
   */
  async shareContract(
    id: string,
    request: ShareContractRequest
  ): Promise<ShareContractResponse> {
    return apiClient.post<ShareContractResponse>(`/contracts/${id}/share`, request);
  }

  /**
   * Create public share link
   * @param id Contract ID
   * @returns Public share response
   */
  async createPublicShare(id: string): Promise<PublicShareResponse> {
    return apiClient.post<PublicShareResponse>(`/contracts/${id}/public-share`);
  }

  /**
   * Get public contract by token
   * @param token Public share token
   * @returns Contract details
   */
  async getPublicContract(token: string): Promise<Contract> {
    return apiClient.get<Contract>(`/contracts/public/${token}`);
  }

  /**
   * Search contracts
   * @param params Search parameters
   * @returns Matching contracts
   */
  async searchContracts(params: ContractSearchParams): Promise<Contract[]> {
    const response = await apiClient.get<{ contracts: Contract[] }>('/contracts/search', params);
    return response.contracts || [];
  }

  /**
   * Get contracts by status
   * @param status Contract status
   * @returns Filtered contracts
   */
  async getContractsByStatus(status: ContractStatus): Promise<Contract[]> {
    const response = await apiClient.get<{ contracts: Contract[] }>('/contracts/by-status', { status });
    return response.contracts || [];
  }

  /**
   * Get contracts by category
   * @param category Template category (optional)
   * @returns Filtered contracts
   */
  async getContractsByCategory(category?: TemplateCategory): Promise<Contract[]> {
    const response = await apiClient.get<any>('/contracts/by-category', {
      category: category || '',
    });

    // Backend returns different formats:
    // - With category: { contracts: [...] }
    // - Without category: { drafts: [...], onSigning: [...], signed: [...], archived: [...] }
    if (response.contracts) {
      return response.contracts;
    } else if (response.drafts || response.onSigning || response.signed || response.archived) {
      return [
        ...(response.drafts || []),
        ...(response.onSigning || []),
        ...(response.signed || []),
        ...(response.archived || []),
      ];
    }
    return [];
  }

  /**
   * Get pending contracts
   * @returns Contracts pending signature
   */
  async getPendingContracts(): Promise<Contract[]> {
    const response = await apiClient.get<{
      contracts: Array<{
        contract: Contract;
        token: string;
        sharedAt: string;
        expiresAt: string;
      }>;
      count: number;
    }>('/contracts/pending');

    // Backend returns { contracts: [{ contract, token, sharedAt, expiresAt }, ...], count }
    // Extract just the contract objects
    return (response.contracts || []).map(item => item.contract);
  }

  /**
   * Get contracts by template
   * @param templateId Template external ID
   * @returns Contracts created from this template
   */
  async getContractsByTemplate(templateId: string): Promise<Contract[]> {
    const response = await apiClient.get<{ contracts: Contract[] }>(`/contracts/template/${templateId}`);
    return response.contracts || [];
  }

  /**
   * Check if contract is signed
   * @param id Contract ID
   * @returns True if contract is fully signed
   */
  async isContractSigned(id: string): Promise<boolean> {
    try {
      const contract = await this.getContractById(id);
      return contract.status === 'SIGNED' || contract.status === 'EXECUTED';
    } catch (error) {
      return false;
    }
  }

  /**
   * Get contract signing progress
   * @param id Contract ID
   * @returns Signing progress (e.g., "2/3 signatures")
   */
  async getSigningProgress(id: string): Promise<{
    signed: number;
    total: number;
    percentage: number;
  }> {
    try {
      const contract = await this.getContractById(id);
      const totalSigners = contract.parties?.filter((p) => p.is_required !== false).length || 0;
      const signedCount = contract.signatures?.length || 0;

      return {
        signed: signedCount,
        total: totalSigners,
        percentage: totalSigners > 0 ? (signedCount / totalSigners) * 100 : 0,
      };
    } catch (error) {
      return { signed: 0, total: 0, percentage: 0 };
    }
  }

  /**
   * Get contracts expiring soon
   * @param daysThreshold Number of days threshold (default: 7)
   * @returns Contracts expiring within threshold
   */
  async getContractsExpiringSoon(daysThreshold: number = 7): Promise<Contract[]> {
    const allContracts = await this.getContracts();
    const now = new Date();
    const thresholdDate = new Date(now.getTime() + daysThreshold * 24 * 60 * 60 * 1000);

    return allContracts.filter((contract) => {
      if (!contract.expires_at) return false;
      const expiryDate = new Date(contract.expires_at);
      return expiryDate >= now && expiryDate <= thresholdDate;
    });
  }

  /**
   * Get contract statistics
   * @returns Contract statistics by status and type
   */
  async getContractStatistics(): Promise<{
    total: number;
    byStatus: Record<ContractStatus, number>;
    byType: Record<TemplateCategory, number>;
  }> {
    const contracts = await this.getContracts();

    const byStatus: Record<string, number> = {};
    const byType: Record<string, number> = {};

    contracts.forEach((contract) => {
      // Count by status
      byStatus[contract.status] = (byStatus[contract.status] || 0) + 1;
      // Count by type
      if (contract.contract_type) {
        byType[contract.contract_type] = (byType[contract.contract_type] || 0) + 1;
      }
    });

    return {
      total: contracts.length,
      byStatus: byStatus as Record<ContractStatus, number>,
      byType: byType as Record<TemplateCategory, number>,
    };
  }
}

// Export singleton instance
export const contractsService = new ContractsService();
export default contractsService;
