'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, Download, Send, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { invoicesService } from '@/lib/api';
import type { Invoice } from '@/types/api';

export default function InvoicesPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    loadInvoices();
  }, [isAuthenticated]);

  const loadInvoices = async () => {
    try {
      setLoading(true);
      const data = await invoicesService.getInvoices();
      setInvoices(data);
    } catch (error) {
      console.error('Error loading invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await invoicesService.sendInvoice(id);
      alert('Invoice sent successfully!');
      await loadInvoices();
    } catch (error: any) {
      alert(error.message || 'Failed to send invoice');
    }
  };

  const handleDownload = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await invoicesService.downloadInvoice(id);
    } catch (error: any) {
      alert(error.message || 'Failed to download invoice');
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
      month: 'short',
      day: 'numeric',
    });
  };

  const filteredInvoices = invoices.filter(invoice =>
    invoice.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    invoice.customerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    invoice.company?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto p-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">
            Invoices
          </h1>
          <p className="text-gray-400 mt-1">Manage and track your invoices</p>
        </div>
        <Button
          variant="primary"
          onClick={() => router.push('/dashboard/invoices/new')}
          className="bg-purple-600 hover:bg-purple-700 text-white"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Invoice
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        <Input
          placeholder="Search invoices..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-12 bg-white/5 border-white/10 backdrop-blur-xl"
        />
      </div>

      {/* Invoices Grid */}
      {filteredInvoices.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <h3 className="text-xl font-semibold mb-2 text-white">No invoices yet</h3>
          <p className="text-gray-400 mb-6">
            {searchQuery ? 'No invoices match your search.' : 'Create your first invoice to get started.'}
          </p>
          {!searchQuery && (
            <Button
              variant="primary"
              onClick={() => router.push('/dashboard/invoices/new')}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Invoice
            </Button>
          )}
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredInvoices.map((invoice) => (
            <div
              key={invoice.id}
              className="card p-6 cursor-pointer group hover:border-accent-purple/50 transition-all"
              onClick={() => router.push(`/dashboard/invoices/${invoice.externalId}`)}
            >
              {/* Invoice Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="text-sm text-gray-400 mb-1">Invoice #{invoice.invoiceNumber}</div>
                  <div className="text-lg font-semibold text-white">{invoice.company?.name || invoice.customerName}</div>
                </div>
                <Badge className={`${getStatusColor(invoice.status)} border`}>
                  {invoice.status}
                </Badge>
              </div>

              {/* Amount */}
              <div className="mb-4">
                <div className="text-3xl font-bold text-white">
                  {formatCurrency(invoice.amount, invoice.currency)}
                </div>
                {invoice.items && invoice.items.length > 0 && (
                  <div className="text-sm text-gray-400 mt-1">
                    {invoice.items.length} {invoice.items.length === 1 ? 'item' : 'items'}
                  </div>
                )}
              </div>

              {/* Dates */}
              <div className="space-y-2 text-sm mb-4">
                <div className="flex justify-between text-gray-400">
                  <span>Issue Date:</span>
                  <span className="text-gray-300">{formatDate(invoice.issueDate)}</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Due Date:</span>
                  <span className="text-gray-300">{formatDate(invoice.dueDate)}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-4 border-t border-white/10 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/dashboard/invoices/${invoice.externalId}`);
                  }}
                  className="flex-1 p-2 rounded-lg hover:bg-white/10 transition-colors flex items-center justify-center gap-2 text-gray-400 hover:text-white"
                  title="View"
                >
                  <Eye className="w-4 h-4" />
                  <span className="text-xs">View</span>
                </button>
                {invoice.status === 'draft' && (
                  <button
                    onClick={(e) => handleSend(invoice.externalId, e)}
                    className="flex-1 p-2 rounded-lg hover:bg-purple-500/20 transition-colors flex items-center justify-center gap-2 text-purple-400 hover:text-purple-300"
                    title="Send"
                  >
                    <Send className="w-4 h-4" />
                    <span className="text-xs">Send</span>
                  </button>
                )}
                <button
                  onClick={(e) => handleDownload(invoice.externalId, e)}
                  className="flex-1 p-2 rounded-lg hover:bg-white/10 transition-colors flex items-center justify-center gap-2 text-gray-400 hover:text-white"
                  title="Download"
                >
                  <Download className="w-4 h-4" />
                  <span className="text-xs">PDF</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
