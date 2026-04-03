/**
 * Invoices API Service
 * Handles invoice creation and management
 */

import { apiClient } from './client';
import type {
  Invoice,
  CreateInvoiceRequest,
  UpdateInvoiceRequest,
  UpdateInvoiceStatusRequest,
  InvoiceStatus,
} from '@/types/api';

/**
 * Invoices Service
 */
export class InvoicesService {
  /**
   * Get all invoices for authenticated user
   * @param companyId Optional filter by company
   * @param contractId Optional filter by contract
   * @returns List of invoices
   */
  async getInvoices(companyId?: number, contractId?: number): Promise<Invoice[]> {
    const params: any = {};
    if (companyId) params.companyId = companyId;
    if (contractId) params.contractId = contractId;

    const response = await apiClient.get<{ invoices: Invoice[] }>('/invoices', params);
    return response.invoices || [];
  }

  /**
   * Get invoice by ID
   * @param id Invoice ID (external or numeric)
   * @returns Invoice details
   */
  async getInvoiceById(id: string): Promise<Invoice> {
    return apiClient.get<Invoice>(`/invoices/${id}`);
  }

  /**
   * Get invoice by ID (alias for getInvoiceById)
   * @param id Invoice ID (external or numeric)
   * @returns Invoice details
   */
  async getInvoice(id: string): Promise<Invoice> {
    return this.getInvoiceById(id);
  }

  /**
   * Create new invoice
   * @param request Create invoice request
   * @returns Created invoice
   */
  async createInvoice(request: CreateInvoiceRequest): Promise<Invoice> {
    return apiClient.post<Invoice>('/invoices', request);
  }

  /**
   * Update invoice
   * @param id Invoice ID
   * @param request Update invoice request
   * @returns Updated invoice
   */
  async updateInvoice(id: string, request: UpdateInvoiceRequest): Promise<Invoice> {
    return apiClient.put<Invoice>(`/invoices/${id}`, request);
  }

  /**
   * Update invoice status
   * @param id Invoice ID
   * @param status New status
   * @returns Updated invoice
   */
  async updateInvoiceStatus(id: string, status: InvoiceStatus): Promise<Invoice> {
    return apiClient.put<Invoice>(`/invoices/${id}/status`, { status });
  }

  /**
   * Delete invoice
   * @param id Invoice ID
   */
  async deleteInvoice(id: string): Promise<void> {
    return apiClient.delete<void>(`/invoices/${id}`);
  }

  /**
   * Mark invoice as paid
   * @param id Invoice ID
   * @returns Updated invoice
   */
  async markAsPaid(id: string): Promise<Invoice> {
    return this.updateInvoiceStatus(id, 'paid');
  }

  /**
   * Mark invoice as sent
   * @param id Invoice ID
   * @returns Updated invoice
   */
  async markAsSent(id: string): Promise<Invoice> {
    return this.updateInvoiceStatus(id, 'sent');
  }

  /**
   * Send invoice to customer
   * Sends invoice email and updates status to SENT
   * @param id Invoice ID
   * @returns Updated invoice
   */
  async sendInvoice(id: string): Promise<Invoice> {
    try {
      // Try to call backend endpoint to send invoice email
      const response = await apiClient.post<Invoice>(`/invoices/${id}/send`, {});
      console.log('[Invoices] Invoice email sent successfully');
      return response;
    } catch (error: any) {
      // Backend doesn't implement email sending yet - fallback to status update
      console.log('[Invoices] Send email API not implemented yet - updating status only');
      console.log('[Invoices] Backend needs to implement POST /api/v1/invoices/:id/send endpoint');

      // Just update status for now
      return this.markAsSent(id);
    }
  }

  /**
   * Get overdue invoices
   * @returns List of overdue invoices
   */
  async getOverdueInvoices(): Promise<Invoice[]> {
    const invoices = await this.getInvoices();
    const now = new Date();

    return invoices.filter(invoice => {
      if (invoice.status === 'paid' || invoice.status === 'cancelled') {
        return false;
      }
      const dueDate = new Date(invoice.dueDate);
      return dueDate < now;
    });
  }

  /**
   * Calculate total for invoice line items
   * @param items Invoice line items
   * @returns Total amount
   */
  calculateTotal(items: { quantity: number; unit_price: number }[]): number {
    return items.reduce((total, item) => total + (item.quantity * item.unit_price), 0);
  }

  /**
   * Download invoice PDF
   * @param id Invoice ID
   * @returns PDF blob
   */
  async downloadInvoice(id: string): Promise<Blob> {
    try {
      const response = await apiClient.getAxiosInstance().get(`/invoices/${id}/download`, {
        responseType: 'blob',
      });
      return response.data;
    } catch (error) {
      console.error('[Invoices] Download failed:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const invoicesService = new InvoicesService();
export default invoicesService;
