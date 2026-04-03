/**
 * Partners API Service
 * Handles partner profile management operations
 */

import { apiClient } from './client';

/**
 * Partner Types
 */
export interface Partner {
  id: number;
  externalId: string;
  legalName: string;
  dba?: string;
  industry?: string;
  businessType?: string;
  einTin?: string;
  incorporationDate?: string;
  incorporationState?: string;
  businessAddress?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  isWeb3Native: boolean;
  blockchains?: string[];
  walletAddresses?: Record<string, string>;
  primaryTokens?: string[];
  hasSmartContracts: boolean;
  contractAddresses?: string[];
  employeeCount?: string;
  annualRevenue?: string;
  fundingStage?: string;
  fundingTotal?: string;
  primaryGoals?: string[];
  complianceNeeds?: string[];
  paymentProcessing?: boolean;
  multiCurrencySupport?: boolean;
  preferredCurrencies?: string[];
  automationPriorities?: string[];
  primaryContactName?: string;
  primaryContactEmail?: string;
  primaryContactPhone?: string;
  primaryContactRole?: string;
  primaryWallet?: string;
  techContactEmail?: string;
  financeContactEmail?: string;
  website?: string;
  linkedinUrl?: string;
  logoUrl?: string;
  profileCompletionMethod: 'questionnaire' | 'file_upload' | 'manual';
  status: 'active' | 'inactive' | 'pending' | 'invited' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface CreatePartnerRequest {
  legalName: string;
  dba?: string;
  industry?: string;
  businessType?: string;
  einTin?: string;
  incorporationDate?: string;
  incorporationState?: string;
  businessAddress?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  isWeb3Native: boolean;
  blockchains?: string[];
  walletAddresses?: Record<string, string>;
  primaryTokens?: string[];
  hasSmartContracts: boolean;
  contractAddresses?: string[];
  employeeCount?: string;
  annualRevenue?: string;
  fundingStage?: string;
  fundingTotal?: string;
  primaryGoals?: string[];
  complianceNeeds?: string[];
  paymentProcessing?: boolean;
  multiCurrencySupport?: boolean;
  preferredCurrencies?: string[];
  automationPriorities?: string[];
  primaryContactName?: string;
  primaryContactEmail?: string;
  primaryContactPhone?: string;
  techContactEmail?: string;
  financeContactEmail?: string;
  website?: string;
  linkedinUrl?: string;
  logoUrl?: string;
  profileCompletionMethod: 'questionnaire' | 'file_upload' | 'manual';
}

export interface UpdatePartnerRequest extends Partial<CreatePartnerRequest> {
  status?: 'active' | 'inactive' | 'pending' | 'archived';
}

export interface ImportPartnersRequest {
  file: File;
  format: 'json' | 'csv';
}

export interface ImportPartnersResponse {
  imported: number;
  failed: number;
  errors?: Array<{
    row: number;
    error: string;
  }>;
  partners: Partner[];
}

/**
 * Normalize a raw backend partner object (snake_case) into the Partner interface (camelCase)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizePartner(raw: any): Partner {
  return {
    id: raw.id ?? raw.ID,
    externalId: raw.external_id ?? raw.externalId ?? '',
    legalName: raw.legal_name ?? raw.legalName ?? '',
    dba: raw.dba,
    industry: raw.industry,
    businessType: raw.business_type ?? raw.businessType,
    einTin: raw.ein_tin ?? raw.einTin,
    incorporationDate: raw.incorporation_date ?? raw.incorporationDate,
    incorporationState: raw.incorporation_state ?? raw.incorporationState,
    businessAddress: raw.business_address ?? raw.businessAddress,
    isWeb3Native: raw.is_web3_native ?? raw.isWeb3Native ?? false,
    blockchains: raw.blockchains,
    walletAddresses: (() => {
      const wa = raw.wallet_addresses ?? raw.walletAddresses;
      if (!wa) return undefined;
      if (typeof wa === 'string') { try { return JSON.parse(wa); } catch { return undefined; } }
      return wa;
    })(),
    primaryTokens: raw.primary_tokens ?? raw.primaryTokens,
    hasSmartContracts: raw.has_smart_contracts ?? raw.hasSmartContracts ?? false,
    contractAddresses: raw.contract_addresses ?? raw.contractAddresses,
    employeeCount: raw.employee_count ?? raw.employeeCount,
    annualRevenue: raw.annual_revenue ?? raw.annualRevenue,
    fundingStage: raw.funding_stage ?? raw.fundingStage,
    fundingTotal: raw.funding_total ?? raw.fundingTotal,
    primaryGoals: raw.primary_goals ?? raw.primaryGoals,
    complianceNeeds: raw.compliance_needs ?? raw.complianceNeeds,
    paymentProcessing: raw.payment_processing ?? raw.paymentProcessing,
    multiCurrencySupport: raw.multi_currency_support ?? raw.multiCurrencySupport,
    preferredCurrencies: raw.preferred_currencies ?? raw.preferredCurrencies,
    automationPriorities: raw.automation_priorities ?? raw.automationPriorities,
    primaryContactName: raw.primary_contact_name ?? raw.primaryContactName,
    primaryContactEmail: raw.primary_contact_email ?? raw.primaryContactEmail,
    primaryContactPhone: raw.primary_contact_phone ?? raw.primaryContactPhone,
    primaryContactRole: raw.primary_contact_role ?? raw.primaryContactRole,
    primaryWallet: raw.primary_wallet ?? raw.primaryWallet,
    techContactEmail: raw.tech_contact_email ?? raw.techContactEmail,
    financeContactEmail: raw.finance_contact_email ?? raw.financeContactEmail,
    website: raw.website,
    linkedinUrl: raw.linkedin_url ?? raw.linkedinUrl,
    logoUrl: raw.logo_url ?? raw.logoUrl,
    profileCompletionMethod: raw.profile_completion_method ?? raw.profileCompletionMethod ?? 'manual',
    status: raw.status ?? 'pending',
    createdAt: raw.created_at ?? raw.createdAt ?? '',
    updatedAt: raw.updated_at ?? raw.updatedAt ?? '',
  };
}

/**
 * Partners Service
 */
export class PartnersService {
  /**
   * Get all partners for authenticated user
   * @returns List of partners
   */
  async getPartners(): Promise<Partner[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const response = await apiClient.get<{ partners: any[] }>('/partners');
    return (response.partners || []).map(normalizePartner);
  }

  /**
   * Get partner by ID
   * @param id Partner ID (external or numeric)
   * @returns Partner details
   */
  async getPartnerById(id: string): Promise<Partner> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiClient.get<any>(`/partners/${id}`);
    return normalizePartner(raw);
  }

  /**
   * Create new partner
   * @param request Create partner request
   * @returns Created partner
   */
  async createPartner(request: CreatePartnerRequest): Promise<Partner> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiClient.post<any>('/partners', request);
    return normalizePartner(raw);
  }

  /**
   * Update partner
   * @param id Partner ID
   * @param request Update partner request
   * @returns Updated partner
   */
  async updatePartner(id: string, request: UpdatePartnerRequest): Promise<Partner> {
    // Translate camelCase frontend fields to snake_case backend fields
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: Record<string, any> = { ...request };
    if ('walletAddresses' in body) {
      body['wallet_addresses'] = body['walletAddresses'];
      delete body['walletAddresses'];
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await apiClient.patch<any>(`/partners/${id}`, body);
    return normalizePartner(raw);
  }

  /**
   * Delete partner
   * @param id Partner ID
   */
  async deletePartner(id: string): Promise<void> {
    return apiClient.delete<void>(`/partners/${id}`);
  }

  /**
   * Import partners from file
   * @param file File to import (JSON or CSV)
   * @param format File format
   * @returns Import results
   */
  async importPartners(file: File, format: 'json' | 'csv'): Promise<ImportPartnersResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('format', format);

    const response = await apiClient.getAxiosInstance().post<ImportPartnersResponse>(
      '/partners/import',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return response.data;
  }

  /**
   * Get partner statistics
   * @returns Partner statistics
   */
  async getPartnerStatistics(): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byIndustry: Record<string, number>;
    web3Native: number;
    traditional: number;
  }> {
    const partners = await this.getPartners();

    const byStatus: Record<string, number> = {};
    const byIndustry: Record<string, number> = {};
    let web3Native = 0;
    let traditional = 0;

    partners.forEach((partner) => {
      // Count by status
      byStatus[partner.status] = (byStatus[partner.status] || 0) + 1;

      // Count by industry
      if (partner.industry) {
        byIndustry[partner.industry] = (byIndustry[partner.industry] || 0) + 1;
      }

      // Count Web3 vs traditional
      if (partner.isWeb3Native) {
        web3Native++;
      } else {
        traditional++;
      }
    });

    return {
      total: partners.length,
      byStatus,
      byIndustry,
      web3Native,
      traditional,
    };
  }

  /**
   * Send a partner invitation email
   * @param partnerExternalId Partner external ID
   * @param recipientEmail Email to invite
   * @param partnerName Company name of the partner
   * @param inviterName Name of the person sending the invite
   * @returns Invitation token and recipient email
   */
  async sendInvitation(
    partnerExternalId: string,
    recipientEmail: string,
    partnerName: string,
    inviterName?: string,
  ): Promise<{ invitationToken: string; recipientEmail: string; partnerStatus: string }> {
    return apiClient.post<{ invitationToken: string; recipientEmail: string; partnerStatus: string }>(
      '/partners/invite',
      {
        partnerId: partnerExternalId,
        partnerName,
        recipientEmail,
        inviterName: inviterName || 'Pagga',
      },
    );
  }

  /**
   * Search partners
   * @param query Search query
   * @returns Matching partners
   */
  async searchPartners(query: string): Promise<Partner[]> {
    const response = await apiClient.get<{ partners: Partner[] }>('/partners/search', {
      q: query,
    });
    return response.partners || [];
  }
}

// Export singleton instance
export const partnersService = new PartnersService();
export default partnersService;
