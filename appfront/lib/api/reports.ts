import { apiClient } from './client';

export interface ReportSummary {
  id: string;
  title: string;
  type: string;
  status: 'draft' | 'published' | 'archived';
  period_label: string;
  version: number;
  generated_by: string;
  chat_message_id?: string;
  template_id?: string;
  schedule_id?: string;
  created_at: string;
  updated_at: string;
}

export interface ReportDetail extends ReportSummary {
  raw_markdown: string;
  parsed_data: Record<string, any>;
  generation_meta: Record<string, any>;
  period_start?: string;
  period_end?: string;
}

export interface ReportTemplate {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  agent_id: string;
  sort_order: number;
  is_active: boolean;
}

export interface ReportSchedule {
  id: string;
  company_id: string;
  template_id: string;
  frequency: string;
  next_run_at: string;
  last_run_at?: string;
  enabled: boolean;
  template?: ReportTemplate;
}

class ReportsService {
  async listReports(params?: {
    type?: string;
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ reports: ReportSummary[]; total: number; limit: number; offset: number }> {
    const query = new URLSearchParams();
    if (params?.type) query.set('type', params.type);
    if (params?.status) query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    const qs = query.toString();
    return apiClient.get(`/reports${qs ? `?${qs}` : ''}`);
  }

  async getReport(id: string): Promise<{ report: ReportDetail }> {
    return apiClient.get(`/reports/${id}`);
  }

  async generateReport(templateSlug: string, periodLabel?: string): Promise<{ report: ReportDetail }> {
    return apiClient.post('/reports/generate', {
      template_slug: templateSlug,
      period_label: periodLabel,
    });
  }

  async updateReportStatus(id: string, status: string): Promise<void> {
    return apiClient.put(`/reports/${id}/status`, { status });
  }

  async deleteReport(id: string): Promise<void> {
    return apiClient.delete(`/reports/${id}`);
  }

  async getReportHistory(type: string, periodLabel?: string): Promise<{ reports: ReportSummary[] }> {
    const query = new URLSearchParams({ type });
    if (periodLabel) query.set('period_label', periodLabel);
    return apiClient.get(`/reports/history?${query.toString()}`);
  }

  async listTemplates(): Promise<{ templates: ReportTemplate[] }> {
    return apiClient.get('/reports/templates');
  }

  async createSchedule(templateId: string, frequency: string): Promise<{ schedule: ReportSchedule }> {
    return apiClient.post('/reports/schedules', { template_id: templateId, frequency });
  }

  async listSchedules(): Promise<{ schedules: ReportSchedule[] }> {
    return apiClient.get('/reports/schedules');
  }

  async updateSchedule(id: string, data: { enabled?: boolean; frequency?: string }): Promise<void> {
    return apiClient.put(`/reports/schedules/${id}`, data);
  }

  async deleteSchedule(id: string): Promise<void> {
    return apiClient.delete(`/reports/schedules/${id}`);
  }
}

export const reportsService = new ReportsService();
export default reportsService;
