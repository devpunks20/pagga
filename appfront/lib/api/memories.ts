import { apiClient } from './client';

export interface CompanyMemory {
  id: string;
  company_id: string;
  agent_id: string;
  category: 'preference' | 'decision' | 'pattern' | 'correction' | 'fact';
  topic: string;
  content: string;
  confidence: number;
  shared: boolean;
  source: string;
  source_message_id?: string;
  last_used_at?: string;
  use_count: number;
  created_at: string;
  updated_at: string;
}

class MemoriesService {
  async listMemories(params?: {
    limit?: number;
    offset?: number;
  }): Promise<{ memories: CompanyMemory[]; total: number; limit: number; offset: number }> {
    const query = new URLSearchParams();
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    const qs = query.toString();
    return apiClient.get(`/memories${qs ? `?${qs}` : ''}`);
  }

  async getMemory(id: string): Promise<{ memory: CompanyMemory }> {
    return apiClient.get(`/memories/${id}`);
  }

  async getStats(): Promise<{ count: number }> {
    return apiClient.get('/memories/stats');
  }

  async updateMemory(id: string, data: { content?: string; confidence?: number }): Promise<{ memory: CompanyMemory }> {
    return apiClient.patch(`/memories/${id}`, data);
  }

  async deleteMemory(id: string): Promise<void> {
    return apiClient.delete(`/memories/${id}`);
  }

  async createMemory(data: {
    category?: string;
    topic: string;
    content: string;
    agent_id?: string;
    shared?: boolean;
    confidence?: number;
  }): Promise<{ memory: CompanyMemory }> {
    return apiClient.post('/memories', data);
  }

  async exportMemories(): Promise<Blob> {
    const ax = apiClient.getAxiosInstance();
    const response = await ax.get('/memories/export', { responseType: 'blob' });
    return response.data;
  }
}

export const memoriesService = new MemoriesService();
export default memoriesService;
