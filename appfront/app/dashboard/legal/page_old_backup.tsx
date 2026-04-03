'use client';

import { useEffect, useState } from 'react';
import {
  Scale, FileText, Plus, Search, Filter, Download,
  Share2, CheckCircle, Clock, AlertCircle, FileSignature
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { templatesService, contractsService } from '@/lib/api';
import type { Template, Contract, ContractStatus } from '@/types/api';
import Link from 'next/link';

export default function LegalPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ContractStatus | 'ALL'>('ALL');

  // Load templates and contracts
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);

        // Load templates and contracts in parallel
        const [templatesData, contractsData, statsData] = await Promise.all([
          templatesService.getTemplates().catch(err => {
            console.warn('Failed to load templates:', err);
            return { templates: [] };
          }),
          contractsService.getContracts().catch(err => {
            console.warn('Failed to load contracts:', err);
            return [];
          }),
          contractsService.getContractStatistics().catch(err => {
            console.warn('Failed to load stats:', err);
            return { total: 0 };
          }),
        ]);

        console.log('Loaded legal data:', {
          templates: templatesData,
          contracts: contractsData,
          stats: statsData,
        });

        setTemplates(Array.isArray(templatesData?.templates) ? templatesData.templates : []);
        setContracts(Array.isArray(contractsData) ? contractsData : []);
        setStats(statsData || { total: 0 });
      } catch (error) {
        console.error('Error loading legal data:', error);
        // Don't fail - just show empty state
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  // Filter contracts
  const filteredContracts = Array.isArray(contracts) ? contracts.filter((contract) => {
    // If no search query, match all contracts
    const matchesSearch = !searchQuery ||
      contract.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contract.fileData?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contract.parties?.some((p) => p.name?.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || contract.status === statusFilter;

    return matchesSearch && matchesStatus;
  }) : [];

  // Get status badge variant
  const getStatusVariant = (status: ContractStatus): 'error' | 'default' | 'success' | 'warning' | 'info' => {
    switch (status) {
      case 'SIGNED':
      case 'EXECUTED':
        return 'success';
      case 'PENDING_SIGNATURE':
        return 'default';
      case 'DRAFT':
        return 'info';
      case 'EXPIRED':
      case 'TERMINATED':
        return 'error';
      default:
        return 'default';
    }
  };

  // Get status icon
  const getStatusIcon = (status: ContractStatus) => {
    switch (status) {
      case 'SIGNED':
      case 'EXECUTED':
        return <CheckCircle className="w-4 h-4" />;
      case 'PENDING_SIGNATURE':
        return <Clock className="w-4 h-4" />;
      case 'DRAFT':
        return <FileText className="w-4 h-4" />;
      case 'EXPIRED':
      case 'TERMINATED':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  // Group contracts by status
  const contractsByStatus = {
    DRAFT: Array.isArray(contracts) ? contracts.filter((c) => c.status === 'DRAFT').length : 0,
    PENDING_SIGNATURE: Array.isArray(contracts) ? contracts.filter((c) => c.status === 'PENDING_SIGNATURE').length : 0,
    SIGNED: Array.isArray(contracts) ? contracts.filter((c) => c.status === 'SIGNED').length : 0,
    EXECUTED: Array.isArray(contracts) ? contracts.filter((c) => c.status === 'EXECUTED').length : 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
            Legal Documents
          </h1>
          <p className="text-[var(--text-secondary)]">
            Manage contracts, agreements, and legal documents
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/legal/templates">
            <Button variant="secondary">
              <FileText className="w-4 h-4" />
              Browse Templates
            </Button>
          </Link>
          <Link href="/dashboard/legal/create">
            <Button variant="primary">
              <Plus className="w-4 h-4" />
              New Contract
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      {!loading && stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border-l-4 border-l-purple-500">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-400 mb-1">Total Contracts</div>
                  <div className="text-3xl font-bold">{stats.total || 0}</div>
                </div>
                <FileText className="w-10 h-10 text-purple-400 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-yellow-500">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-400 mb-1">Pending Signature</div>
                  <div className="text-3xl font-bold">{contractsByStatus.PENDING_SIGNATURE}</div>
                </div>
                <Clock className="w-10 h-10 text-yellow-400 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-green-500">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-400 mb-1">Signed</div>
                  <div className="text-3xl font-bold">{contractsByStatus.SIGNED}</div>
                </div>
                <CheckCircle className="w-10 h-10 text-green-400 opacity-50" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-gray-500">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-400 mb-1">Drafts</div>
                  <div className="text-3xl font-bold">{contractsByStatus.DRAFT}</div>
                </div>
                <FileText className="w-10 h-10 text-gray-400 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Search and Filter Tabs */}
      <div className="space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <Input
            placeholder="Search contracts by title or party name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 h-12 text-base bg-white/5 border-white/10 backdrop-blur-xl"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
              statusFilter === 'ALL'
                ? 'bg-gradient-to-r from-purple-500 to-cyan-500 text-white shadow-lg shadow-purple-500/50'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            All Contracts ({contractsByStatus.DRAFT + contractsByStatus.PENDING_SIGNATURE + contractsByStatus.SIGNED + contractsByStatus.EXECUTED})
          </button>
          <button
            onClick={() => setStatusFilter('PENDING_SIGNATURE')}
            className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
              statusFilter === 'PENDING_SIGNATURE'
                ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white shadow-lg shadow-yellow-500/50'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Clock className="w-4 h-4 inline mr-2" />
            Pending ({contractsByStatus.PENDING_SIGNATURE})
          </button>
          <button
            onClick={() => setStatusFilter('SIGNED')}
            className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
              statusFilter === 'SIGNED'
                ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg shadow-green-500/50'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            <CheckCircle className="w-4 h-4 inline mr-2" />
            Signed ({contractsByStatus.SIGNED})
          </button>
          <button
            onClick={() => setStatusFilter('DRAFT')}
            className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
              statusFilter === 'DRAFT'
                ? 'bg-gradient-to-r from-gray-500 to-gray-600 text-white shadow-lg shadow-gray-500/50'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4 inline mr-2" />
            Drafts ({contractsByStatus.DRAFT})
          </button>
        </div>
      </div>

      {/* Contracts List */}
      {loading ? (
        <div className="text-center py-20">
          <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-6" />
          <p className="text-gray-400 text-lg">Loading contracts...</p>
        </div>
      ) : filteredContracts.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center">
                <FileText className="w-10 h-10 text-purple-400" />
              </div>
              <h3 className="text-xl font-semibold text-white mb-3">No contracts found</h3>
              <p className="text-gray-400 mb-8 max-w-md mx-auto">
                {searchQuery || statusFilter !== 'ALL'
                  ? 'Try adjusting your search or filters to find what you\'re looking for'
                  : 'Get started by creating your first contract'}
              </p>
              <Link href="/dashboard/legal/create">
                <Button variant="primary" className="bg-gradient-to-r from-purple-500 to-cyan-500 hover:from-purple-600 hover:to-cyan-600 shadow-lg shadow-purple-500/50">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Your First Contract
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-white">
              {statusFilter === 'ALL' ? 'All Contracts' : statusFilter === 'PENDING_SIGNATURE' ? 'Pending Signature' : statusFilter === 'SIGNED' ? 'Signed Contracts' : 'Draft Contracts'}
              <span className="ml-2 text-gray-500 text-base">({filteredContracts.length})</span>
            </h2>
          </div>
          <div className="space-y-3">
            {filteredContracts.map((contract) => (
                <Link
                  key={contract.id}
                  href={`/dashboard/legal/contracts/${contract.externalId || contract.external_id}`}
                >
                  <div className="group relative overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-white/5 via-white/[0.02] to-transparent hover:from-white/10 hover:via-white/5 hover:border-purple-500/30 transition-all duration-300 cursor-pointer">
                    {/* Animated gradient border on hover */}
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 via-cyan-500/20 to-purple-500/20 animate-pulse" />
                    </div>

                    <div className="relative p-5 flex items-center justify-between">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        {/* Status Icon with gradient */}
                        <div className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110 ${
                          contract.status === 'PENDING_SIGNATURE'
                            ? 'bg-gradient-to-br from-yellow-500/20 to-orange-500/20 text-yellow-400'
                            : contract.status === 'SIGNED'
                            ? 'bg-gradient-to-br from-green-500/20 to-emerald-500/20 text-green-400'
                            : 'bg-gradient-to-br from-purple-500/20 to-cyan-500/20 text-purple-400'
                        }`}>
                          {getStatusIcon(contract.status)}
                        </div>

                        {/* Contract Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-white text-lg truncate">
                              {contract.title || contract.fileData?.title || 'Untitled Contract'}
                            </h3>
                          </div>

                          <div className="flex items-center gap-2 text-sm text-gray-400 mb-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-300 font-medium">
                              {contract.contract_type}
                            </span>
                            {contract.parties && contract.parties.length > 0 && (
                              <>
                                <span>•</span>
                                <span className="truncate">
                                  {contract.parties.map((p) => p.name).join(', ')}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs text-gray-500">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Created {contract.createdAt ? new Date(contract.createdAt).toLocaleDateString() : 'N/A'}
                            </span>
                            {contract.signed_at && (
                              <span className="flex items-center gap-1 text-green-400">
                                <CheckCircle className="w-3 h-3" />
                                Signed {new Date(contract.signed_at).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Status Badge and Action */}
                      <div className="flex items-center gap-3 ml-4">
                        <Badge
                          variant={getStatusVariant(contract.status)}
                          className="px-3 py-1 text-xs font-semibold"
                        >
                          {contract.status.replace('_', ' ')}
                        </Badge>
                        {contract.status === 'PENDING_SIGNATURE' && (
                          <Button
                            variant="primary"
                            size="sm"
                            className="bg-gradient-to-r from-purple-500 to-cyan-500 hover:from-purple-600 hover:to-cyan-600 shadow-lg shadow-purple-500/50"
                          >
                            <FileSignature className="w-4 h-4 mr-2" />
                            Sign
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      )}

      {/* Templates Section */}
      {!loading && templates.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Quick Start Templates</CardTitle>
              <Link href="/dashboard/legal/templates">
                <Button variant="ghost" size="sm">
                  View All
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {templates.slice(0, 4).map((template) => (
                <Link
                  key={template.id}
                  href={`/dashboard/legal/create?template=${template.externalId || template.external_id}`}
                >
                  <div className="p-4 rounded-lg border border-white/10 hover:border-purple-500/50 transition-all cursor-pointer group">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                        <FileText className="w-5 h-5 text-purple-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-white mb-1">{template.name}</div>
                        <div className="text-xs text-gray-400 line-clamp-2">
                          {template.description || 'Legal agreement template'}
                        </div>
                        <Badge variant="default" className="mt-2">
                          {template.category}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
