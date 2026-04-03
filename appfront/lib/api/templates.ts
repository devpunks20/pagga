/**
 * Templates API Service
 * Handles legal agreement templates (SAFE, NDA, Employment, Consulting, etc.)
 */

import { apiClient } from './client';
import type {
  Template,
  TemplatesResponse,
  CreateTemplateRequest,
  UpdateTemplateRequest,
  TemplateCategory,
} from '@/types/api';

/**
 * Templates Service
 */
export class TemplatesService {
  /**
   * Get all templates
   * @returns List of all templates
   */
  async getTemplates(): Promise<TemplatesResponse> {
    return apiClient.get<TemplatesResponse>('/templates');
  }

  /**
   * Get template by ID
   * @param id Template external ID
   * @returns Template details
   */
  async getTemplateById(id: string): Promise<Template> {
    return apiClient.get<Template>(`/templates/${id}`);
  }

  /**
   * Create new template
   * @param request Create template request
   * @returns Created template
   */
  async createTemplate(request: CreateTemplateRequest): Promise<Template> {
    return apiClient.post<Template>('/templates', request);
  }

  /**
   * Update template
   * @param id Template external ID
   * @param request Update template request
   * @returns Updated template
   */
  async updateTemplate(id: string, request: UpdateTemplateRequest): Promise<Template> {
    return apiClient.put<Template>(`/templates/${id}`, request);
  }

  /**
   * Delete template
   * @param id Template external ID
   */
  async deleteTemplate(id: string): Promise<void> {
    return apiClient.delete<void>(`/templates/${id}`);
  }

  /**
   * Get templates by category
   * @param category Template category
   * @returns Filtered templates
   */
  async getTemplatesByCategory(category: TemplateCategory): Promise<Template[]> {
    const response = await this.getTemplates();
    return response.templates.filter((t) => t.category === category);
  }

  /**
   * Search templates by name or description
   * @param query Search query
   * @returns Matching templates
   */
  async searchTemplates(query: string): Promise<Template[]> {
    const response = await this.getTemplates();
    const lowerQuery = query.toLowerCase();
    return response.templates.filter(
      (t) =>
        t.name.toLowerCase().includes(lowerQuery) ||
        t.description?.toLowerCase().includes(lowerQuery) ||
        t.tags?.some((tag) => tag.toLowerCase().includes(lowerQuery))
    );
  }
}

// Export singleton instance
export const templatesService = new TemplatesService();
export default templatesService;
