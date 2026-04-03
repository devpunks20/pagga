'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileText, Plus, Search, Clock, CheckCircle, AlertCircle,
  FileSignature, ArrowRight, Building2, Shield, Zap, Globe, ChevronRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { contractsService, templatesService } from '@/lib/api';
import type { Contract, Template, ContractStatus } from '@/types/api';

export default function LegalPage() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [contractsData, templatesData] = await Promise.all([
          contractsService.getContracts().catch(err => {
            console.warn('Failed to load contracts:', err);
            return [];
          }),
          templatesService.getTemplates().catch(err => {
            console.warn('Failed to load templates:', err);
            return { templates: [] };
          }),
        ]);

        setContracts(contractsData);
        setTemplates(templatesData.templates || templatesData || []);
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  // Filter contracts
  const filteredContracts = Array.isArray(contracts) ? contracts.filter((contract) => {
    const matchesSearch = !searchQuery ||
      contract.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contract.fileData?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contract.parties?.some((p) => p.name?.toLowerCase().includes(searchQuery.toLowerCase()));

    // Match PENDING_SIGNATURE filter to also include READY_FOR_SIGN and PARTIALLY_SIGNED
    const isSigningStatus = (s: string) => ['PENDING_SIGNATURE', 'READY_FOR_SIGN', 'PARTIALLY_SIGNED'].includes(s);
    const matchesStatus = statusFilter === 'ALL' ||
      (statusFilter === 'PENDING_SIGNATURE' ? isSigningStatus(contract.status) : contract.status === statusFilter);

    return matchesSearch && matchesStatus;
  }) : [];

  // Get status badge variant
  const getStatusVariant = (status: ContractStatus): 'error' | 'default' | 'success' | 'warning' | 'info' => {
    switch (status) {
      case 'SIGNED':
      case 'EXECUTED':
        return 'success';
      case 'PENDING_SIGNATURE':
      case 'READY_FOR_SIGN':
      case 'PARTIALLY_SIGNED':
        return 'default';
      case 'DRAFT':
        return 'info';
      default:
        return 'default';
    }
  };

  // Get status icon
  const getStatusIcon = (status: ContractStatus) => {
    switch (status) {
      case 'SIGNED':
      case 'EXECUTED':
        return <CheckCircle className="w-6 h-6" />;
      case 'PENDING_SIGNATURE':
      case 'READY_FOR_SIGN':
      case 'PARTIALLY_SIGNED':
        return <Clock className="w-6 h-6" />;
      case 'DRAFT':
        return <FileText className="w-6 h-6" />;
      case 'EXPIRED':
      case 'TERMINATED':
        return <AlertCircle className="w-6 h-6" />;
      default:
        return <FileText className="w-6 h-6" />;
    }
  };

  // Group contracts by status (count READY_FOR_SIGN and PARTIALLY_SIGNED as PENDING_SIGNATURE)
  const isSigningStatusGlobal = (s: string) => ['PENDING_SIGNATURE', 'READY_FOR_SIGN', 'PARTIALLY_SIGNED'].includes(s);
  const contractsByStatus = {
    DRAFT: Array.isArray(contracts) ? contracts.filter((c) => c.status === 'DRAFT').length : 0,
    PENDING_SIGNATURE: Array.isArray(contracts) ? contracts.filter((c) => isSigningStatusGlobal(c.status)).length : 0,
    SIGNED: Array.isArray(contracts) ? contracts.filter((c) => c.status === 'SIGNED').length : 0,
    EXECUTED: Array.isArray(contracts) ? contracts.filter((c) => c.status === 'EXECUTED').length : 0,
  };

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-white via-purple-200 to-cyan-200 bg-clip-text text-transparent mb-2">
            Legal Documents
          </h1>
          <p className="text-gray-400 text-lg">
            Manage contracts, agreements, and legal documents
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/dashboard/legal/templates">
            <Button variant="secondary" className="bg-white/5 hover:bg-white/10 border-white/10">
              <FileText className="w-4 h-4 mr-2" />
              Browse Templates
            </Button>
          </Link>
          <Link href="/dashboard/legal/create">
            <Button variant="primary" className="bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 shadow-lg shadow-purple-500/50">
              <Plus className="w-4 h-4 mr-2" />
              New Contract
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="relative overflow-hidden border-white/10 bg-gradient-to-br from-purple-500/10 via-purple-500/5 to-transparent hover:from-purple-500/20 transition-all duration-300 group">
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <CardContent className="pt-6 relative z-10">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-400 mb-2 font-medium">Total Contracts</div>
                  <div className="text-4xl font-bold text-white">{contracts.length || 0}</div>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500/20 to-purple-600/20 flex items-center justify-center transition-transform group-hover:rotate-12">
                  <FileText className="w-8 h-8 text-purple-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-white/10 bg-gradient-to-br from-yellow-500/10 via-yellow-500/5 to-transparent hover:from-yellow-500/20 transition-all duration-300 group">
            <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <CardContent className="pt-6 relative z-10">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-400 mb-2 font-medium">Pending Signature</div>
                  <div className="text-4xl font-bold text-white">{contractsByStatus.PENDING_SIGNATURE}</div>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-yellow-500/20 to-orange-600/20 flex items-center justify-center transition-transform group-hover:rotate-12">
                  <Clock className="w-8 h-8 text-yellow-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-white/10 bg-gradient-to-br from-green-500/10 via-green-500/5 to-transparent hover:from-green-500/20 transition-all duration-300 group">
            <div className="absolute inset-0 bg-gradient-to-br from-green-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <CardContent className="pt-6 relative z-10">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-400 mb-2 font-medium">Signed</div>
                  <div className="text-4xl font-bold text-white">{contractsByStatus.SIGNED + contractsByStatus.EXECUTED}</div>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-green-500/20 to-emerald-600/20 flex items-center justify-center transition-transform group-hover:rotate-12">
                  <CheckCircle className="w-8 h-8 text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-white/10 bg-gradient-to-br from-gray-500/10 via-gray-500/5 to-transparent hover:from-gray-500/20 transition-all duration-300 group">
            <div className="absolute inset-0 bg-gradient-to-br from-gray-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <CardContent className="pt-6 relative z-10">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-400 mb-2 font-medium">Drafts</div>
                  <div className="text-4xl font-bold text-white">{contractsByStatus.DRAFT}</div>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gray-500/20 to-gray-600/20 flex items-center justify-center transition-transform group-hover:rotate-12">
                  <FileText className="w-8 h-8 text-gray-400" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Entity Formation ─────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10">
        {/* Background layers */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-purple-950 to-cyan-950" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(139,92,246,0.25),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(6,182,212,0.18),transparent_60%)]" />
        {/* Decorative grid */}
        <div className="absolute inset-0 opacity-[0.04]" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }} />

        <div className="relative p-8 md:p-10">
          {/* Label */}
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-cyan-400" />
            </div>
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-widest">Entity Formation</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end gap-8">
            <div className="flex-1">
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-3 leading-tight">
                Form Your Legal Entity
              </h2>
              <p className="text-gray-300 text-base md:text-lg max-w-xl leading-relaxed">
                Incorporate in the most founder-friendly US jurisdictions — fully managed, AI-assisted, with everything filed in days.
              </p>
            </div>

            {/* Entity Cards */}
            <div className="flex flex-col sm:flex-row gap-4 flex-shrink-0">
              {/* Delaware C-Corp */}
              <Link href="/dashboard/legal/formation?type=c-corp&state=DE">
                <div className="group relative overflow-hidden rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-900/50 to-purple-800/30 hover:border-purple-400/60 hover:from-purple-800/60 hover:to-purple-700/40 transition-all duration-300 p-5 cursor-pointer min-w-[200px]">
                  {/* Hover glow */}
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                    <div className="absolute inset-0 bg-gradient-to-br from-purple-500/15 to-transparent rounded-2xl" />
                  </div>
                  {/* Top badge */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Shield className="w-5 h-5 text-purple-400" />
                    </div>
                    <span className="text-[10px] font-bold text-purple-300 bg-purple-500/20 border border-purple-500/30 px-2 py-0.5 rounded-full uppercase tracking-wider">VC-Ready</span>
                  </div>
                  <h3 className="text-white font-bold text-lg mb-1">Delaware C-Corp</h3>
                  <p className="text-purple-200/70 text-sm mb-4 leading-relaxed">Best for VC funding, equity plans, and global investors</p>
                  <div className="flex items-center gap-1 text-purple-300 text-sm font-semibold group-hover:gap-2 transition-all">
                    Form Now <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>

              {/* Wyoming LLC */}
              <Link href="/dashboard/legal/formation?type=llc&state=WY">
                <div className="group relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-cyan-900/50 to-cyan-800/30 hover:border-cyan-400/60 hover:from-cyan-800/60 hover:to-cyan-700/40 transition-all duration-300 p-5 cursor-pointer min-w-[200px]">
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                    <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/15 to-transparent rounded-2xl" />
                  </div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Globe className="w-5 h-5 text-cyan-400" />
                    </div>
                    <span className="text-[10px] font-bold text-cyan-300 bg-cyan-500/20 border border-cyan-500/30 px-2 py-0.5 rounded-full uppercase tracking-wider">Crypto-Native</span>
                  </div>
                  <h3 className="text-white font-bold text-lg mb-1">Wyoming LLC</h3>
                  <p className="text-cyan-200/70 text-sm mb-4 leading-relaxed">Best for privacy, crypto, and DAOs with legal clarity</p>
                  <div className="flex items-center gap-1 text-cyan-300 text-sm font-semibold group-hover:gap-2 transition-all">
                    Form Now <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>
            </div>
          </div>

          {/* Bottom row */}
          <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex items-center gap-6 text-sm text-gray-400">
              <span className="flex items-center gap-2"><Zap className="w-4 h-4 text-yellow-400" /> Filed in 24–72h</span>
              <span className="flex items-center gap-2"><Shield className="w-4 h-4 text-green-400" /> Registered agent included</span>
              <span className="flex items-center gap-2"><img src="/logo-white.png" alt="" className="w-4 h-4" /> AI-guided process</span>
            </div>
            <Link href="/dashboard/agents/chat?agent=formation" className="sm:ml-auto">
              <Button variant="secondary" className="bg-white/5 hover:bg-white/10 border-white/10 text-white gap-2 text-sm">
                <img src="/logo-white.png" alt="" className="w-4 h-4" />
                Ask Formation Agent
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Search and Filter Tabs */}
      <div className="space-y-5">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <Input
            placeholder="Search contracts by title, party name, or type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-14 h-14 text-base bg-white/5 border-white/10 backdrop-blur-xl rounded-2xl focus:ring-2 focus:ring-purple-500/50 transition-all"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 whitespace-nowrap flex items-center gap-2 ${
              statusFilter === 'ALL'
                ? 'bg-gradient-to-r from-purple-500 via-purple-600 to-cyan-500 text-white shadow-xl shadow-purple-500/50 scale-105'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white hover:scale-105'
            }`}
          >
            All Contracts
            <span className={`px-2 py-0.5 rounded-lg text-xs font-bold ${
              statusFilter === 'ALL' ? 'bg-white/20' : 'bg-white/10'
            }`}>
              {contracts.length}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('PENDING_SIGNATURE')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 whitespace-nowrap flex items-center gap-2 ${
              statusFilter === 'PENDING_SIGNATURE'
                ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white shadow-xl shadow-yellow-500/50 scale-105'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white hover:scale-105'
            }`}
          >
            <Clock className="w-4 h-4" />
            Pending
            <span className={`px-2 py-0.5 rounded-lg text-xs font-bold ${
              statusFilter === 'PENDING_SIGNATURE' ? 'bg-white/20' : 'bg-white/10'
            }`}>
              {contractsByStatus.PENDING_SIGNATURE}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('SIGNED')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 whitespace-nowrap flex items-center gap-2 ${
              statusFilter === 'SIGNED'
                ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-xl shadow-green-500/50 scale-105'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white hover:scale-105'
            }`}
          >
            <CheckCircle className="w-4 h-4" />
            Signed
            <span className={`px-2 py-0.5 rounded-lg text-xs font-bold ${
              statusFilter === 'SIGNED' ? 'bg-white/20' : 'bg-white/10'
            }`}>
              {contractsByStatus.SIGNED + contractsByStatus.EXECUTED}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('DRAFT')}
            className={`px-6 py-3 rounded-xl font-semibold transition-all duration-300 whitespace-nowrap flex items-center gap-2 ${
              statusFilter === 'DRAFT'
                ? 'bg-gradient-to-r from-gray-500 to-gray-600 text-white shadow-xl shadow-gray-500/50 scale-105'
                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white hover:scale-105'
            }`}
          >
            <FileText className="w-4 h-4" />
            Drafts
            <span className={`px-2 py-0.5 rounded-lg text-xs font-bold ${
              statusFilter === 'DRAFT' ? 'bg-white/20' : 'bg-white/10'
            }`}>
              {contractsByStatus.DRAFT}
            </span>
          </button>
        </div>
      </div>

      {/* Contracts List */}
      {loading ? (
        <div className="text-center py-32">
          <div className="relative inline-block">
            <div className="animate-spin w-16 h-16 border-4 border-purple-500/30 border-t-purple-500 rounded-full" />
            <div className="absolute inset-0 animate-ping w-16 h-16 border-4 border-purple-500/20 rounded-full" />
          </div>
          <p className="text-gray-400 text-lg mt-6 font-medium">Loading contracts...</p>
        </div>
      ) : filteredContracts.length === 0 ? (
        <Card className="border-white/10 bg-gradient-to-br from-white/5 to-transparent">
          <CardContent className="py-20">
            <div className="text-center max-w-md mx-auto">
              <div className="w-24 h-24 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-purple-500/20 via-purple-500/10 to-cyan-500/20 flex items-center justify-center">
                <FileText className="w-12 h-12 text-purple-400" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-4">No contracts found</h3>
              <p className="text-gray-400 mb-8 text-lg leading-relaxed">
                {searchQuery || statusFilter !== 'ALL'
                  ? 'Try adjusting your search or filters to find what you\'re looking for'
                  : 'Get started by creating your first legal contract with AI assistance'}
              </p>
              <Link href="/dashboard/legal/create">
                <Button variant="primary" className="bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 shadow-lg shadow-purple-500/50 h-12 px-8">
                  <Plus className="w-5 h-5 mr-2" />
                  Create Your First Contract
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-white">
              {statusFilter === 'ALL' ? 'All Contracts' :
               statusFilter === 'PENDING_SIGNATURE' ? 'Pending Signature' :
               statusFilter === 'SIGNED' ? 'Signed Contracts' : 'Draft Contracts'}
              <span className="ml-3 text-gray-500 text-xl">({filteredContracts.length})</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {filteredContracts.map((contract) => (
              <Link
                key={contract.id}
                href={`/dashboard/legal/contracts/${contract.externalId || contract.external_id}`}
              >
                <div className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] via-white/[0.02] to-transparent hover:from-white/[0.12] hover:via-white/[0.05] hover:border-purple-500/40 transition-all duration-500 cursor-pointer">
                  {/* Animated gradient glow on hover */}
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                    <div className="absolute inset-0 bg-gradient-to-r from-purple-500/10 via-cyan-500/10 to-purple-500/10 animate-pulse" />
                  </div>

                  <div className="relative p-6 flex items-center gap-6">
                    {/* Status Icon with dynamic gradient */}
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 ${
                      isSigningStatusGlobal(contract.status)
                        ? 'bg-gradient-to-br from-yellow-500/30 to-orange-500/30 text-yellow-400 shadow-lg shadow-yellow-500/20'
                        : contract.status === 'SIGNED'
                        ? 'bg-gradient-to-br from-green-500/30 to-emerald-500/30 text-green-400 shadow-lg shadow-green-500/20'
                        : 'bg-gradient-to-br from-purple-500/30 to-cyan-500/30 text-purple-400 shadow-lg shadow-purple-500/20'
                    }`}>
                      {getStatusIcon(contract.status)}
                    </div>

                    {/* Contract Info */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-white text-xl mb-2 truncate group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-purple-400 group-hover:to-cyan-400 group-hover:bg-clip-text transition-all">
                        {contract.title || contract.fileData?.title || 'Untitled Contract'}
                      </h3>

                      <div className="flex items-center gap-3 text-sm mb-3 flex-wrap">
                        <span className="px-3 py-1 rounded-lg bg-purple-500/20 text-purple-300 font-semibold border border-purple-500/30">
                          {contract.contract_type}
                        </span>
                        {contract.parties && contract.parties.length > 0 && (
                          <>
                            <span className="text-gray-600">•</span>
                            <span className="text-gray-400 font-medium truncate">
                              {contract.parties.slice(0, 2).map((p: any) => {
                                const params = p.parameters || {};
                                const entityName = params.entity_name || params.name || p.partyId || 'Unknown';
                                return entityName;
                              }).join(', ')}
                              {contract.parties.length > 2 && ` +${contract.parties.length - 2}`}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          Created {contract.createdAt ? new Date(contract.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
                        </span>
                        {contract.signed_at && (
                          <span className="flex items-center gap-1.5 text-green-400 font-medium">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Signed {new Date(contract.signed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Status Badge and Action */}
                    <div className="flex items-center gap-4 ml-auto">
                      <Badge
                        variant={getStatusVariant(contract.status)}
                        className="px-4 py-2 text-sm font-bold uppercase tracking-wide"
                      >
                        {isSigningStatusGlobal(contract.status) ? 'PENDING SIGNATURE' : contract.status.replace('_', ' ')}
                      </Badge>

                      {isSigningStatusGlobal(contract.status) && (
                        <Button
                          variant="primary"
                          size="sm"
                          className="bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 shadow-xl shadow-purple-500/50 h-10 px-5 group-hover:scale-110 transition-transform"
                        >
                          <FileSignature className="w-4 h-4 mr-2" />
                          Sign Now
                        </Button>
                      )}

                      <ArrowRight className="w-5 h-5 text-gray-600 group-hover:text-purple-400 group-hover:translate-x-1 transition-all" />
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
        <Card className="border-white/10 bg-gradient-to-br from-white/5 to-transparent">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-2xl font-bold">Quick Start Templates</CardTitle>
              <Link href="/dashboard/legal/templates">
                <Button variant="ghost" size="sm" className="text-purple-400 hover:text-purple-300">
                  View All
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {templates.slice(0, 4).map((template) => (
                <Link
                  key={template.id}
                  href={`/dashboard/legal/create?template=${template.externalId || template.external_id}`}
                >
                  <div className="p-5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-purple-500/50 transition-all duration-300 group cursor-pointer">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <FileText className="w-6 h-6 text-purple-400" />
                    </div>
                    <h4 className="font-semibold text-white mb-2 group-hover:text-purple-400 transition-colors">
                      {template.name}
                    </h4>
                    <p className="text-sm text-gray-400 line-clamp-2">
                      {template.description || 'Legal document template'}
                    </p>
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
