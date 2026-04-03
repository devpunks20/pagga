// API client for incorporation endpoints

import apiClient from './client';
import type {
  Incorporation,
  IncorporationDocument,
  StartIncorporationRequest,
  StartIncorporationResponse,
  UpdateIncorporationRequest,
  SignIncorporationRequest,
  SignIncorporationResponse,
} from '../types/incorporation';

const incorporationApi = {
  // Start a new incorporation
  start: async (partnerId: string, data: StartIncorporationRequest): Promise<StartIncorporationResponse> => {
    const response = await apiClient.post(`/partners/${partnerId}/incorporate`, data);
    return response.data;
  },

  // Get existing incorporation for partner
  get: async (partnerId: string): Promise<Incorporation> => {
    const response = await apiClient.get(`/partners/${partnerId}/incorporate`);
    return response.data;
  },

  // Update incorporation (auto-save)
  update: async (partnerId: string, data: UpdateIncorporationRequest): Promise<{ status: string }> => {
    const response = await apiClient.put(`/partners/${partnerId}/incorporate`, data);
    return response.data;
  },

  // Sign and generate documents
  sign: async (partnerId: string, data: SignIncorporationRequest): Promise<SignIncorporationResponse> => {
    const response = await apiClient.post(`/partners/${partnerId}/incorporate/sign`, data);
    return response.data;
  },

  // Get all documents
  getDocuments: async (partnerId: string): Promise<{ documents: IncorporationDocument[] }> => {
    const response = await apiClient.get(`/partners/${partnerId}/incorporate/documents`);
    return response.data;
  },

  // Download a specific document
  downloadDocument: async (partnerId: string, docId: string): Promise<Blob> => {
    const response = await apiClient.get(
      `/partners/${partnerId}/incorporate/documents/${docId}/download`,
      { responseType: 'blob' }
    );
    return response.data;
  },

  // Get document preview (HTML)
  previewDocument: async (partnerId: string, docType: string): Promise<string> => {
    const response = await apiClient.get(
      `/partners/${partnerId}/incorporate/documents/preview`,
      { params: { docType } }
    );
    return response.data;
  },

  // Alias for getDocumentPreview
  getDocumentPreview: async (partnerId: string, docType: string): Promise<string> => {
    const response = await apiClient.get(
      `/partners/${partnerId}/incorporate/documents/preview`,
      { params: { docType } }
    );
    return response.data;
  },

  // Helper: Download all documents as individual files
  downloadAllDocuments: async (partnerId: string): Promise<void> => {
    const { documents } = await incorporationApi.getDocuments(partnerId);

    for (const doc of documents) {
      const blob = await incorporationApi.downloadDocument(partnerId, doc.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    }
  },
};

export default incorporationApi;
