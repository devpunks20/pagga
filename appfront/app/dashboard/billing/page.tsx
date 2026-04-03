'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Receipt, DollarSign, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { invoicesService } from '@/lib/api/invoices';
import type { Invoice, InvoiceStatus } from '@/types/api';

const statusVariant: Record<string, 'success' | 'error' | 'warning' | 'default'> = {
  paid: 'success',
  overdue: 'error',
  sent: 'warning',
  draft: 'default',
  cancelled: 'default',
};

export default function BillingPage() {
  const router = useRouter();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    invoicesService.getInvoices()
      .then(setInvoices)
      .catch(() => setInvoices([]))
      .finally(() => setIsLoading(false));
  }, []);

  const unpaid = invoices.filter((inv) => inv.status !== 'paid' && inv.status !== 'cancelled');
  const overdue = invoices.filter((inv) => {
    if (inv.status === 'paid' || inv.status === 'cancelled') return false;
    return new Date(inv.dueDate) < new Date();
  });
  const paidThisMonth = invoices.filter((inv) => {
    if (inv.status !== 'paid' || !inv.paidAt) return false;
    const paid = new Date(inv.paidAt);
    const now = new Date();
    return paid.getMonth() === now.getMonth() && paid.getFullYear() === now.getFullYear();
  });
  const thisMonth = invoices.filter((inv) => {
    const issued = new Date(inv.issueDate || inv.createdAt);
    const now = new Date();
    return issued.getMonth() === now.getMonth() && issued.getFullYear() === now.getFullYear();
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-accent-purple mx-auto" />
          <p className="text-[var(--text-secondary)]">Loading billing...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Billing</h1>
          <p className="text-[var(--text-secondary)]">Invoices & accounts payable</p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={() => router.push('/dashboard/billing/reimbursements')}
          >
            <DollarSign className="w-4 h-4 mr-2" />
            Reimbursements
          </Button>
          <Button
            variant="primary"
            onClick={() => router.push('/dashboard/invoices/new')}
          >
            <Plus className="w-4 h-4 mr-2" />
            New Invoice
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          label="Unpaid"
          value={formatCurrency(unpaid.reduce((sum, inv) => sum + inv.amount, 0))}
          subValue={`${unpaid.length} invoice${unpaid.length !== 1 ? 's' : ''}`}
        />
        <StatsCard
          label="Overdue"
          value={formatCurrency(overdue.reduce((sum, inv) => sum + inv.amount, 0))}
          subValue={`${overdue.length} invoice${overdue.length !== 1 ? 's' : ''}`}
        />
        <StatsCard
          label="Paid This Month"
          value={formatCurrency(paidThisMonth.reduce((sum, inv) => sum + inv.amount, 0))}
          subValue={`${paidThisMonth.length} paid`}
        />
        <StatsCard
          label="This Month"
          value={formatCurrency(thisMonth.reduce((sum, inv) => sum + inv.amount, 0))}
          subValue={`${thisMonth.length} invoice${thisMonth.length !== 1 ? 's' : ''}`}
        />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-subtle)]">
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Invoice
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Customer
                </th>
                <th className="text-right p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Amount
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Due Date
                </th>
                <th className="text-left p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Status
                </th>
                <th className="text-right p-4 text-sm font-semibold text-[var(--text-secondary)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Receipt className="w-12 h-12 text-[var(--text-tertiary)]" />
                      <span className="text-[var(--text-secondary)]">No invoices yet</span>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => router.push('/dashboard/invoices/new')}
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Create your first invoice
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr
                    key={invoice.externalId || invoice.id}
                    className="border-b border-[var(--border-subtle)] hover:bg-white/5 transition-colors cursor-pointer"
                    onClick={() => router.push(`/dashboard/invoices/${invoice.externalId || invoice.id}`)}
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <Receipt className="w-5 h-5 text-[var(--text-tertiary)]" />
                        <div className="flex flex-col">
                          <span className="font-medium text-[var(--text-primary)]">
                            {invoice.invoiceNumber || `INV-${invoice.id}`}
                          </span>
                          {invoice.notes && (
                            <span className="text-xs text-[var(--text-tertiary)] truncate max-w-[200px]">
                              {invoice.notes}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-sm text-[var(--text-primary)]">
                        {invoice.customerName}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {formatCurrency(invoice.amount)}
                      </span>
                      {invoice.currency && invoice.currency !== 'USD' && (
                        <span className="text-xs text-[var(--text-tertiary)] ml-1">
                          {invoice.currency}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <span className="text-sm text-[var(--text-secondary)]">
                        {new Date(invoice.dueDate).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="p-4">
                      <Badge variant={statusVariant[invoice.status] || 'default'}>
                        {invoice.status}
                      </Badge>
                    </td>
                    <td className="p-4 text-right">
                      {invoice.status === 'draft' && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            invoicesService.sendInvoice(invoice.externalId || String(invoice.id))
                              .then(() => invoicesService.getInvoices().then(setInvoices))
                              .catch(() => {});
                          }}
                        >
                          Send
                        </Button>
                      )}
                      {(invoice.status === 'sent' || invoice.status === 'overdue') && (
                        <Button
                          variant="success"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            invoicesService.markAsPaid(invoice.externalId || String(invoice.id))
                              .then(() => invoicesService.getInvoices().then(setInvoices))
                              .catch(() => {});
                          }}
                        >
                          Mark Paid
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
