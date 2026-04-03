'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  FileSignature, Plus, Search, Filter, FileText,
  Clock, CheckCircle, Users, AlertCircle, Loader2
} from 'lucide-react';
import { contractsService } from '@/lib/api/contracts';
import type { Contract } from '@/types/api';
import { useToast } from '@/components/ui/toast';

export default function ContractsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    loadContracts();
  }, []);

  const loadContracts = async () => {
    try {
      setIsLoading(true);
      const data = await contractsService.getContracts();
      setContracts(data);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to load contracts';
      showToast(`Error: ${msg}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { label: string; className: string; icon: any }> = {
      DRAFT: {
        label: 'Draft',
        className: 'bg-gray-500/10 text-gray-400 border-gray-500/30',
        icon: FileText,
      },
      PENDING_SIGNATURE: {
        label: 'Pending Signature',
        className: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
        icon: Clock,
      },
      SIGNED: {
        label: 'Signed',
        className: 'bg-green-500/10 text-green-400 border-green-500/30',
        icon: CheckCircle,
      },
      EXECUTED: {
        label: 'Executed',
        className: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
        icon: CheckCircle,
      },
      EXPIRED: {
        label: 'Expired',
        className: 'bg-red-500/10 text-red-400 border-red-500/30',
        icon: AlertCircle,
      },
      TERMINATED: {
        label: 'Terminated',
        className: 'bg-red-500/10 text-red-400 border-red-500/30',
        icon: AlertCircle,
      },
    };

    const config = statusMap[status] || statusMap.DRAFT;
    const Icon = config.icon;

    return (
      <Badge variant="outline" className={`${config.className} flex items-center gap-1`}>
        <Icon className="w-3 h-3" />
        {config.label}
      </Badge>
    );
  };

  const filteredContracts = contracts.filter(contract => {
    const matchesSearch =
      !searchQuery ||
      contract.contractKey?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contract.title?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || contract.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const statusCounts = {
    all: contracts.length,
    DRAFT: contracts.filter(c => c.status === 'DRAFT').length,
    PENDING_SIGNATURE: contracts.filter(c => c.status === 'PENDING_SIGNATURE').length,
    SIGNED: contracts.filter(c => c.status === 'SIGNED').length,
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 text-[#2DDAB1] animate-spin" />
          <p className="text-sm text-[#94A3B8]">Loading contracts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-xl flex items-center justify-center">
                <FileSignature className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-[#F1F5F9]">Agreements</h1>
            </div>
            <Button
              onClick={() => router.push('/dashboard/contracts/create')}
              className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              New Agreement
            </Button>
          </div>
          <p className="text-[#64748B]">Manage your contracts and agreements</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'All', count: statusCounts.all, value: 'all' },
            { label: 'Drafts', count: statusCounts.DRAFT, value: 'DRAFT' },
            { label: 'Pending', count: statusCounts.PENDING_SIGNATURE, value: 'PENDING_SIGNATURE' },
            { label: 'Signed', count: statusCounts.SIGNED, value: 'SIGNED' },
          ].map((stat) => (
            <button
              key={stat.value}
              onClick={() => setStatusFilter(stat.value)}
              className={`p-4 rounded-xl border transition-all text-left ${
                statusFilter === stat.value
                  ? 'bg-[#111B2E] border-blue-500/60'
                  : 'bg-[#111B2E] border-[#1E3A5F] hover:border-[#2A4A6F]'
              }`}
            >
              <p className="text-sm text-[#64748B]">{stat.label}</p>
              <p className="text-2xl font-bold text-[#F1F5F9]">{stat.count}</p>
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="flex gap-3 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search contracts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] text-sm placeholder:text-[#475569] focus:outline-none focus:border-blue-500/60"
            />
          </div>
          <Button
            variant="outline"
            className="border-[#1E3A5F] text-[#F1F5F9] hover:bg-[#1A2742]"
          >
            <Filter className="w-4 h-4 mr-2" />
            Filters
          </Button>
        </div>

        {/* Contracts List */}
        {filteredContracts.length === 0 ? (
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardContent className="py-12 text-center">
              <FileSignature className="w-12 h-12 text-[#475569] mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[#F1F5F9] mb-2">
                {searchQuery || statusFilter !== 'all'
                  ? 'No contracts found'
                  : 'No contracts yet'}
              </h3>
              <p className="text-sm text-[#64748B] mb-4">
                {searchQuery || statusFilter !== 'all'
                  ? 'Try adjusting your search or filters'
                  : 'Create your first contract to get started'}
              </p>
              {!searchQuery && statusFilter === 'all' && (
                <Button
                  onClick={() => router.push('/dashboard/contracts/create')}
                  className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Agreement
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredContracts.map((contract) => (
              <Card
                key={contract.externalId}
                className="bg-[#111B2E] border-[#1E3A5F] hover:border-blue-500/40 transition-all cursor-pointer group"
                onClick={() => router.push(`/dashboard/contracts/${contract.externalId}`)}
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-[#F1F5F9] group-hover:text-blue-400 transition-colors truncate">
                          {contract.contractKey || contract.title || 'Untitled Contract'}
                        </h3>
                        {getStatusBadge(contract.status)}
                      </div>

                      <div className="flex items-center gap-4 text-sm text-[#64748B]">
                        {contract.contract_type && (
                          <span className="flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            {contract.contract_type}
                          </span>
                        )}
                        {contract.parties && contract.parties.length > 0 && (
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {contract.parties.length} {contract.parties.length === 1 ? 'party' : 'parties'}
                          </span>
                        )}
                        {contract.createdAt && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(contract.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
