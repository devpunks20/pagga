import { apiClient } from './client';

export interface KBDocument {
  id: string;
  company_id: string;
  title: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  file_key: string;
  status: 'processing' | 'indexed' | 'error';
  error_msg?: string;
  page_count: number;
  chunk_count: number;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}

export interface KBChunk {
  id: string;
  document_id: string;
  company_id: string;
  chunk_index: number;
  content: string;
  token_count: number;
  created_at: string;
}

class KnowledgeBaseService {
  async uploadDocument(
    file: File,
    title?: string
  ): Promise<{ document: KBDocument }> {
    const formData = new FormData();
    formData.append('file', file);
    if (title) {
      formData.append('title', title);
    }

    const axios = apiClient.getAxiosInstance();
    const response = await axios.post('/knowledge-base/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return response.data;
  }

  async listDocuments(params?: {
    limit?: number;
    offset?: number;
  }): Promise<{
    documents: KBDocument[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const query = new URLSearchParams();
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    const qs = query.toString();
    return apiClient.get(`/knowledge-base${qs ? `?${qs}` : ''}`);
  }

  async getDocument(id: string): Promise<{ document: KBDocument }> {
    return apiClient.get(`/knowledge-base/${id}`);
  }

  async deleteDocument(id: string): Promise<void> {
    return apiClient.delete(`/knowledge-base/${id}`);
  }

  async listChunks(
    docId: string,
    params?: { limit?: number; offset?: number }
  ): Promise<{ chunks: KBChunk[]; total: number }> {
    const query = new URLSearchParams();
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    const qs = query.toString();
    return apiClient.get(
      `/knowledge-base/${docId}/chunks${qs ? `?${qs}` : ''}`
    );
  }
}

export const knowledgeBaseService = new KnowledgeBaseService();
export default knowledgeBaseService;
