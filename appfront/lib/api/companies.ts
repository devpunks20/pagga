/**
 * Companies API Service
 * Handles company management operations
 */

import { apiClient } from './client';
import type {
  Company,
  CreateCompanyRequest,
  UpdateCompanyRequest,
} from '@/types/api';

/**
 * Companies Service
 */
export class CompaniesService {
  /**
   * Get all companies for authenticated user
   * @returns List of companies
   */
  async getCompanies(): Promise<Company[]> {
    const response = await apiClient.get<{ companies: Company[] }>('/companies');
    return response.companies || [];
  }

  /**
   * Get company by ID
   * @param id Company ID (external or numeric)
   * @returns Company details
   */
  async getCompanyById(id: string): Promise<Company> {
    return apiClient.get<Company>(`/companies/${id}`);
  }

  /**
   * Get company by ID (alias for getCompanyById)
   * @param id Company ID (external or numeric)
   * @returns Company details
   */
  async getCompany(id: string): Promise<Company> {
    return this.getCompanyById(id);
  }

  /**
   * Create new company
   * @param request Create company request
   * @returns Created company
   */
  async createCompany(request: CreateCompanyRequest): Promise<Company> {
    return apiClient.post<Company>('/companies', request);
  }

  /**
   * Update company
   * @param id Company ID
   * @param request Update company request
   * @returns Updated company
   */
  async updateCompany(id: string, request: UpdateCompanyRequest): Promise<Company> {
    return apiClient.put<Company>(`/companies/${id}`, request);
  }

  /**
   * Delete company
   * @param id Company ID
   */
  async deleteCompany(id: string): Promise<void> {
    return apiClient.delete<void>(`/companies/${id}`);
  }
}

// Export singleton instance
export const companiesService = new CompaniesService();
export default companiesService;
