'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Download, Send, Edit, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { Badge } from '@/components/ui/badge';
import { invoicesService } from '@/lib/api';
import type { Invoice } from '@/types/api';

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (id) {
      loadInvoice();
    }
  }, [id]);

  const loadInvoice = async () => {
    try {
      setLoading(true);
      const data = await invoicesService.getInvoice(id);
      setInvoice(data);
    } catch (error) {
      console.error('Error loading invoice:', error);
      alert('Failed to load invoice');
      router.push('/dashboard/invoices');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (!invoice) return;

    try {
      setSending(true);
      await invoicesService.sendInvoice(invoice.externalId);
      alert('Invoice sent successfully!');
      await loadInvoice();
    } catch (error: any) {
      alert(error.message || 'Failed to send invoice');
    } finally {
      setSending(false);
    }
  };

  const handleDownload = async () => {
    if (!invoice) return;

    try {
      setDownloading(true);
      await invoicesService.downloadInvoice(invoice.externalId);
    } catch (error: any) {
      alert(error.message || 'Failed to download invoice');
    } finally {
      setDownloading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'PAID':
        return 'bg-green-500/10 text-green-400 border-green-500/30';
      case 'SENT':
        return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30';
      case 'OVERDUE':
        return 'bg-red-500/10 text-red-400 border-red-500/30';
      case 'DRAFT':
        return 'bg-gray-500/10 text-gray-400 border-gray-500/30';
      case 'CANCELLED':
        return 'bg-gray-500/10 text-gray-400 border-gray-500/30';
      default:
        return 'bg-gray-500/10 text-gray-400 border-gray-500/30';
    }
  };

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const calculateSubtotal = () => {
    if (!invoice?.items) return 0;
    return invoice.items.reduce((sum, item) => sum + item.amount, 0);
  };

  const calculateTax = () => {
    const subtotal = calculateSubtotal();
    if (!invoice?.amount) return 0;
    return invoice.amount - subtotal;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white mb-2">Invoice not found</h2>
          <Button onClick={() => router.push('/dashboard/invoices')} className="bg-purple-600 hover:bg-purple-700">
            Back to Invoices
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-white">
              Invoice #{invoice.invoiceNumber}
            </h1>
            <p className="text-gray-400 mt-1">{invoice.company?.name || invoice.customerName}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Badge className={`${getStatusColor(invoice.status)} border text-sm px-4 py-2`}>
            {invoice.status}
          </Badge>

          {invoice.status === 'draft' && (
            <Button
              variant="ghost"
              onClick={() => router.push(`/dashboard/invoices/${invoice.externalId}/edit`)}
              className="border border-white/10 hover:bg-white/5"
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </Button>
          )}

          <Button
            variant="secondary"
            onClick={handleDownload}
            disabled={downloading}
            className="border border-white/10 hover:bg-white/5"
          >
            {downloading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            Download PDF
          </Button>

          {invoice.status === 'draft' && (
            <Button
              variant="primary"
              onClick={handleSend}
              disabled={sending}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              {sending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send Invoice
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Invoice Details */}
          <GlassCard gradient className="p-8">
            <h2 className="text-xl font-semibold text-white mb-6">Invoice Details</h2>

            <div className="grid grid-cols-2 gap-6 mb-6">
              <div>
                <div className="text-sm text-gray-400 mb-1">Issue Date</div>
                <div className="text-white">{formatDate(invoice.issueDate)}</div>
              </div>
              <div>
                <div className="text-sm text-gray-400 mb-1">Due Date</div>
                <div className="text-white">{formatDate(invoice.dueDate)}</div>
              </div>
              {invoice.customerEmail && (
                <div className="col-span-2">
                  <div className="text-sm text-gray-400 mb-1">Customer Email</div>
                  <div className="text-white">{invoice.customerEmail}</div>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Line Items */}
          <GlassCard gradient className="p-8">
            <h2 className="text-xl font-semibold text-white mb-6">Line Items</h2>

            <div className="space-y-4">
              <div className="grid grid-cols-12 gap-4 text-sm text-gray-400 pb-3 border-b border-white/10">
                <div className="col-span-5">Description</div>
                <div className="col-span-2 text-right">Quantity</div>
                <div className="col-span-2 text-right">Price</div>
                <div className="col-span-3 text-right">Amount</div>
              </div>

              {invoice.items?.map((item, index) => (
                <div key={index} className="grid grid-cols-12 gap-4 text-sm py-3 border-b border-white/10 last:border-0">
                  <div className="col-span-5 text-white">{item.description}</div>
                  <div className="col-span-2 text-right text-gray-300">{item.quantity}</div>
                  <div className="col-span-2 text-right text-gray-300">
                    {formatCurrency(item.unit_price, invoice.currency)}
                  </div>
                  <div className="col-span-3 text-right text-white font-semibold">
                    {formatCurrency(item.amount, invoice.currency)}
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-6 pt-6 border-t border-white/10 space-y-3">
              <div className="flex justify-between text-gray-400">
                <span>Subtotal:</span>
                <span className="text-white">{formatCurrency(calculateSubtotal(), invoice.currency)}</span>
              </div>

              {calculateTax() > 0 && (
                <div className="flex justify-between text-gray-400">
                  <span>Tax:</span>
                  <span className="text-white">{formatCurrency(calculateTax(), invoice.currency)}</span>
                </div>
              )}

              <div className="flex justify-between text-xl font-semibold pt-3 border-t border-white/10">
                <span className="text-white">Total:</span>
                <span className="text-white">{formatCurrency(invoice.amount, invoice.currency)}</span>
              </div>
            </div>
          </GlassCard>

          {/* Notes */}
          {invoice.notes && (
            <GlassCard gradient className="p-8">
              <h2 className="text-xl font-semibold text-white mb-4">Notes</h2>
              <p className="text-gray-300 whitespace-pre-wrap">{invoice.notes}</p>
            </GlassCard>
          )}
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-1">
          <GlassCard gradient className="p-6 sticky top-8">
            <h2 className="text-lg font-semibold text-white mb-4">Summary</h2>

            <div className="space-y-4 mb-6">
              <div>
                <div className="text-sm text-gray-400 mb-1">Total Amount</div>
                <div className="text-2xl font-bold text-white">
                  {formatCurrency(invoice.amount, invoice.currency)}
                </div>
              </div>

              <div>
                <div className="text-sm text-gray-400 mb-1">Status</div>
                <Badge className={`${getStatusColor(invoice.status)} border`}>
                  {invoice.status}
                </Badge>
              </div>

              <div>
                <div className="text-sm text-gray-400 mb-1">Created</div>
                <div className="text-white text-sm">{formatDate(invoice.createdAt)}</div>
              </div>

              {invoice.updatedAt !== invoice.createdAt && (
                <div>
                  <div className="text-sm text-gray-400 mb-1">Last Updated</div>
                  <div className="text-white text-sm">{formatDate(invoice.updatedAt)}</div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 space-y-2">
              <Button
                variant="ghost"
                onClick={() => router.push('/dashboard/invoices')}
                className="w-full"
              >
                Back to Invoices
              </Button>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
