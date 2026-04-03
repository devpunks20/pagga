'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Edit, Mail, Phone, MapPin, FileText, Receipt, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { Badge } from '@/components/ui/badge';
import { companiesService, contractsService, invoicesService } from '@/lib/api';
import type { Company, Contract, Invoice } from '@/types/api';

export default function CompanyDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [company, setCompany] = useState<Company | null>(null);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingContracts, setLoadingContracts] = useState(true);
  const [loadingInvoices, setLoadingInvoices] = useState(true);

  useEffect(() => {
    if (id) {
      loadCompany();
      loadRelatedData();
    }
  }, [id]);

  const loadCompany = async () => {
    try {
      setLoading(true);
      const data = await companiesService.getCompany(id);
      setCompany(data);
    } catch (error) {
      console.error('Error loading company:', error);
      alert('Failed to load company');
      router.push('/dashboard/companies');
    } finally {
      setLoading(false);
    }
  };

  const loadRelatedData = async () => {
    try {
      // Load contracts - TODO: filter by company when backend supports it
      const allContracts = await contractsService.getContracts();
      setContracts(allContracts);
      setLoadingContracts(false);
    } catch (error) {
      console.error('Error loading contracts:', error);
      setLoadingContracts(false);
    }

    try {
      // Load invoices - TODO: filter by company when backend supports it
      const allInvoices = await invoicesService.getInvoices();
      setInvoices(allInvoices);
      setLoadingInvoices(false);
    } catch (error) {
      console.error('Error loading invoices:', error);
      setLoadingInvoices(false);
    }
  };

  const getStatusColor = (status: string) => {
    const statusUpper = status.toUpperCase();
    if (statusUpper.includes('SIGNED') || statusUpper.includes('PAID')) {
      return 'bg-green-500/10 text-green-400 border-green-500/30';
    } else if (statusUpper.includes('PENDING') || statusUpper.includes('SENT')) {
      return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30';
    } else if (statusUpper.includes('REJECT') || statusUpper.includes('OVERDUE')) {
      return 'bg-red-500/10 text-red-400 border-red-500/30';
    } else {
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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white mb-2">Company not found</h2>
          <Button onClick={() => router.push('/dashboard/companies')} className="bg-purple-600 hover:bg-purple-700">
            Back to Companies
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-white font-bold text-2xl flex-shrink-0">
              {company.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">
                {company.name}
              </h1>
              {company.contactPerson && (
                <p className="text-gray-400 mt-1">{company.contactPerson}</p>
              )}
            </div>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={() => router.push(`/dashboard/companies/${company.externalId}/edit`)}
          className="bg-purple-600 hover:bg-purple-700 text-white"
        >
          <Edit className="w-4 h-4 mr-2" />
          Edit Company
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Company Information */}
        <div className="lg:col-span-1">
          <GlassCard gradient className="p-6">
            <h2 className="text-xl font-semibold text-white mb-6">Contact Information</h2>

            <div className="space-y-4">
              {company.email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div className="flex-1">
                    <div className="text-sm text-gray-400 mb-1">Email</div>
                    <a href={`mailto:${company.email}`} className="text-white hover:text-purple-400 transition-colors">
                      {company.email}
                    </a>
                  </div>
                </div>
              )}

              {company.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div className="flex-1">
                    <div className="text-sm text-gray-400 mb-1">Phone</div>
                    <a href={`tel:${company.phone}`} className="text-white hover:text-purple-400 transition-colors">
                      {company.phone}
                    </a>
                  </div>
                </div>
              )}

              {company.address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div className="flex-1">
                    <div className="text-sm text-gray-400 mb-1">Address</div>
                    <div className="text-white">{company.address}</div>
                  </div>
                </div>
              )}

              {company.taxId && (
                <div className="pt-4 border-t border-white/10">
                  <div className="text-sm text-gray-400 mb-1">Tax ID / EIN</div>
                  <div className="text-white font-mono">{company.taxId}</div>
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-white/10 mt-6 space-y-2">
              <div className="text-sm text-gray-400">Created</div>
              <div className="text-white text-sm">{formatDate(company.createdAt)}</div>
            </div>
          </GlassCard>
        </div>

        {/* Related Data */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contracts */}
          <GlassCard gradient className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-white">Contracts ({contracts.length})</h2>
              <Button
                variant="secondary"
                onClick={() => router.push(`/dashboard/legal/create?company=${company.externalId}`)}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Contract
              </Button>
            </div>

            {loadingContracts ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full" />
              </div>
            ) : contracts.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="w-12 h-12 text-gray-500 mx-auto mb-3" />
                <p className="text-gray-400">No contracts yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {contracts.map((contract) => (
                  <div
                    key={contract.id}
                    onClick={() => router.push(`/dashboard/legal/contracts/${contract.externalId}`)}
                    className="p-4 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-all cursor-pointer group"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="text-white font-semibold mb-1">{contract.title}</div>
                        <div className="text-sm text-gray-400">
                          Created {formatDate(contract.createdAt)}
                        </div>
                      </div>
                      <Badge className={`${getStatusColor(contract.status)} border`}>
                        {contract.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Invoices */}
          <GlassCard gradient className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-white">Invoices ({invoices.length})</h2>
              <Button
                variant="secondary"
                onClick={() => router.push(`/dashboard/invoices/new?company=${company.externalId}`)}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Invoice
              </Button>
            </div>

            {loadingInvoices ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full" />
              </div>
            ) : invoices.length === 0 ? (
              <div className="text-center py-12">
                <Receipt className="w-12 h-12 text-gray-500 mx-auto mb-3" />
                <p className="text-gray-400">No invoices yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {invoices.map((invoice) => (
                  <div
                    key={invoice.id}
                    onClick={() => router.push(`/dashboard/invoices/${invoice.externalId}`)}
                    className="p-4 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-all cursor-pointer group"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="text-white font-semibold mb-1">
                          Invoice #{invoice.invoiceNumber}
                        </div>
                        <div className="text-sm text-gray-400">
                          Due {formatDate(invoice.dueDate)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-white font-semibold mb-1">
                          {formatCurrency(invoice.amount, invoice.currency)}
                        </div>
                        <Badge className={`${getStatusColor(invoice.status)} border text-xs`}>
                          {invoice.status}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
