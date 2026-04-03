'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertModal } from '@/components/ui/alert-modal';
import {
  Building2, Plus, Search, FileUp, Edit, Trash2,
  Globe, Mail, TrendingUp, RefreshCw, Loader2, Wallet, User
} from 'lucide-react';
import { partnersService, type Partner } from '@/lib/api/partners';

function getSolanaWallet(p: Partner): string | null {
  if (p.walletAddresses) {
    for (const key of ['solana', 'sol', 'solana-devnet', 'devnet', 'solana-mainnet']) {
      if (p.walletAddresses[key]) return p.walletAddresses[key];
    }
    const found = Object.values(p.walletAddresses).find((a: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a));
    if (found) return found;
  }
  return p.primaryWallet || null;
}

export default function PartnersPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'pending' | 'invited' | 'inactive'>('all');
  const [partners, setPartners] = useState<Partner[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; externalId: string; name: string }>({
    open: false, externalId: '', name: '',
  });

  const confirmDelete = (externalId: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteModal({ open: true, externalId, name });
  };

  const handleDelete = async () => {
    const { externalId } = deleteModal;
    setDeleteModal(s => ({ ...s, open: false }));
    setDeletingId(externalId);
    try {
      await partnersService.deletePartner(externalId);
      setPartners(prev => prev.filter(p => p.externalId !== externalId));
    } catch (err: any) {
      setError(err?.message || 'Failed to delete partner');
    } finally {
      setDeletingId(null);
    }
  };

  const loadPartners = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await partnersService.getPartners();
      setPartners(data);
    } catch (err: any) {
      console.error('Failed to load partners:', err);
      setError(err?.message || 'Failed to load partners from server');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPartners();
  }, []);

  const filteredPartners = partners.filter(partner => {
    const name = (partner.legalName || '').toLowerCase();
    const matchesSearch = name.includes(searchQuery.toLowerCase()) ||
                         (partner.primaryContactEmail?.toLowerCase() || '').includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === 'all' || partner.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: partners.length,
    active: partners.filter(p => p.status === 'active').length,
    invited: partners.filter(p => p.status === 'invited').length,
    pending: partners.filter(p => p.status === 'pending').length,
    web3Native: partners.filter(p => p.isWeb3Native).length,
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-accent-purple"></div>
          <p className="text-[var(--text-secondary)]">Loading partners...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Partners</h1>
          <p className="text-[var(--text-secondary)]">
            Manage your business partners and client relationships
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={loadPartners} className="transition-all hover:scale-105">
            <RefreshCw className="w-5 h-5 mr-2" />
            Refresh
          </Button>
          <Button variant="secondary" onClick={() => router.push('/dashboard/partners/create')} className="transition-all hover:scale-105">
            <FileUp className="w-5 h-5 mr-2" />
            Import Partners
          </Button>
          <Button onClick={() => router.push('/dashboard/partners/create')} className="transition-all hover:scale-105">
            <Plus className="w-5 h-5 mr-2" />
            Add Partner
          </Button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center justify-between">
          <p className="text-red-400 text-sm">{error}</p>
          <Button variant="secondary" size="sm" onClick={loadPartners}>
            Retry
          </Button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 animate-in fade-in duration-300">
        <Card className="transition-all hover:scale-105 hover:shadow-lg hover:border-accent-purple/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-[var(--text-secondary)] mb-1">Total Partners</p>
                <p className="text-3xl font-bold text-[var(--text-primary)]">{stats.total}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-accent-purple/20 to-accent-purple/10 flex items-center justify-center transition-transform hover:rotate-12">
                <Building2 className="w-6 h-6 text-accent-purple" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="transition-all hover:scale-105 hover:shadow-lg hover:border-green-500/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-[var(--text-secondary)] mb-1">Active</p>
                <p className="text-3xl font-bold text-[var(--text-primary)]">{stats.active}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-500/20 to-green-500/10 flex items-center justify-center transition-transform hover:rotate-12">
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="transition-all hover:scale-105 hover:shadow-lg hover:border-blue-500/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-[var(--text-secondary)] mb-1">Invited</p>
                <p className="text-3xl font-bold text-[var(--text-primary)]">{stats.invited}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500/20 to-blue-500/10 flex items-center justify-center transition-transform hover:rotate-12">
                <Mail className="w-6 h-6 text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="transition-all hover:scale-105 hover:shadow-lg hover:border-accent-cyan/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-[var(--text-secondary)] mb-1">Web3 Native</p>
                <p className="text-3xl font-bold text-[var(--text-primary)]">{stats.web3Native}</p>
              </div>
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-accent-cyan/20 to-accent-cyan/10 flex items-center justify-center transition-transform hover:rotate-12">
                <img src="/logo-white.png" alt="Pagga" className="w-6 h-6 object-contain" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card className="transition-all hover:shadow-md">
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[var(--text-tertiary)] transition-colors peer-focus:text-accent-purple" />
              <input
                type="text"
                placeholder="Search partners by name or email..."
                className="peer w-full pl-10 pr-4 py-2 bg-black/30 border border-white/20 rounded-lg focus:border-accent-purple focus:ring-2 focus:ring-accent-purple/20 focus:outline-none transition-all"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant={filterStatus === 'all' ? 'primary' : 'secondary'}
                onClick={() => setFilterStatus('all')}
                size="sm"
                className="transition-all hover:scale-105"
              >
                All
              </Button>
              <Button
                variant={filterStatus === 'active' ? 'primary' : 'secondary'}
                onClick={() => setFilterStatus('active')}
                size="sm"
                className="transition-all hover:scale-105"
              >
                Active
              </Button>
              <Button
                variant={filterStatus === 'pending' ? 'primary' : 'secondary'}
                onClick={() => setFilterStatus('pending')}
                size="sm"
                className="transition-all hover:scale-105"
              >
                Pending
              </Button>
              <Button
                variant={filterStatus === 'invited' ? 'primary' : 'secondary'}
                onClick={() => setFilterStatus('invited')}
                size="sm"
                className="transition-all hover:scale-105"
              >
                Invited
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Partners List */}
      <div className="grid grid-cols-1 gap-4 animate-in fade-in duration-500">
        {filteredPartners.map((partner, index) => (
          <Card key={partner.id} className="hover:border-accent-purple/50 hover:shadow-lg transition-all cursor-pointer group" onClick={() => router.push(`/dashboard/partners/${partner.externalId}`)} style={{ animationDelay: `${index * 50}ms` }}>
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 flex-1">
                  {/* Logo/Icon */}
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-accent-purple to-accent-cyan flex items-center justify-center text-2xl font-bold text-black shadow-md transition-transform group-hover:scale-110 group-hover:rotate-3">
                    {(partner.legalName || '?').charAt(0)}
                  </div>

                  {/* Info */}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-xl font-semibold text-[var(--text-primary)] group-hover:text-accent-purple transition-colors">
                        {partner.legalName}
                      </h3>
                      {partner.dba && (
                        <span className="text-sm text-[var(--text-secondary)]">({partner.dba})</span>
                      )}
                      <Badge variant={
                        partner.status === 'active' ? 'success' :
                        partner.status === 'invited' ? 'info' :
                        'warning'
                      }>
                        {partner.status === 'invited' ? 'Invited' : partner.status.charAt(0).toUpperCase() + partner.status.slice(1)}
                      </Badge>
                      {partner.isWeb3Native && (
                        <Badge variant="info">
                          <img src="/logo-white.png" alt="Pagga" className="w-3 h-3 object-contain mr-1" />
                          Web3
                        </Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
                      {(partner.industry || partner.businessType) && (
                        <div className="flex items-center gap-2 text-sm">
                          <Building2 className="w-4 h-4 text-[var(--text-tertiary)] flex-shrink-0" />
                          <span className="text-[var(--text-secondary)] truncate">
                            {[partner.industry, partner.businessType].filter(Boolean).join(' • ')}
                          </span>
                        </div>
                      )}
                      {(partner.primaryContactName || partner.primaryContactEmail) && (
                        <div className="flex items-center gap-2 text-sm">
                          <User className="w-4 h-4 text-[var(--text-tertiary)] flex-shrink-0" />
                          <div className="min-w-0">
                            {partner.primaryContactName && (
                              <span className="text-[var(--text-secondary)] font-medium">{partner.primaryContactName}</span>
                            )}
                            {partner.primaryContactRole && (
                              <span className="text-[var(--text-tertiary)] ml-1 text-xs">· {partner.primaryContactRole}</span>
                            )}
                            {partner.primaryContactEmail && (
                              <div className="flex items-center gap-1 text-xs text-[var(--text-tertiary)] truncate">
                                <Mail className="w-3 h-3 flex-shrink-0" />
                                <span className="truncate">{partner.primaryContactEmail}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      {partner.website && (
                        <div className="flex items-center gap-2 text-sm">
                          <Globe className="w-4 h-4 text-[var(--text-tertiary)] flex-shrink-0" />
                          <a
                            href={partner.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-accent-cyan hover:underline truncate"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {partner.website.replace(/^https?:\/\//, '')}
                          </a>
                        </div>
                      )}
                      {(() => {
                        const wallet = getSolanaWallet(partner);
                        return wallet ? (
                          <div className="flex items-center gap-2 text-sm md:col-span-2 lg:col-span-1">
                            <Wallet className="w-4 h-4 text-purple-400 flex-shrink-0" />
                            <span className="font-mono text-xs text-purple-300">
                              {wallet.slice(0, 6)}…{wallet.slice(-4)}
                            </span>
                            <span className="text-xs text-[var(--text-tertiary)]">Solana</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-sm">
                            <Wallet className="w-4 h-4 text-[var(--text-tertiary)] flex-shrink-0" />
                            <span className="text-xs text-amber-400">No wallet</span>
                          </div>
                        );
                      })()}
                    </div>

                    {partner.isWeb3Native && partner.blockchains && partner.blockchains.length > 0 && (
                      <div className="mt-3 flex items-center gap-2">
                        <span className="text-sm text-[var(--text-tertiary)]">Blockchains:</span>
                        <div className="flex gap-2">
                          {partner.blockchains.map((chain) => (
                            <span
                              key={chain}
                              className="px-2 py-1 text-xs bg-accent-purple/20 text-accent-purple rounded"
                            >
                              {chain}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-4 text-sm text-[var(--text-tertiary)]">
                      {partner.employeeCount && <span>{partner.employeeCount} employees</span>}
                      {partner.employeeCount && partner.annualRevenue && <span>•</span>}
                      {partner.annualRevenue && <span>{partner.annualRevenue} revenue</span>}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push(`/dashboard/partners/${partner.externalId}/edit`)}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={deletingId === partner.externalId}
                    onClick={(e) => confirmDelete(partner.externalId, partner.legalName, e)}
                  >
                    {deletingId === partner.externalId
                      ? <Loader2 className="w-4 h-4 animate-spin text-accent-red" />
                      : <Trash2 className="w-4 h-4 text-accent-red" />
                    }
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {filteredPartners.length === 0 && !error && (
          <Card className="animate-in fade-in duration-300">
            <CardContent className="pt-12 pb-12 text-center">
              <Building2 className="w-16 h-16 text-[var(--text-tertiary)] mx-auto mb-4 animate-pulse" />
              <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
                No partners found
              </h3>
              <p className="text-[var(--text-secondary)] mb-6">
                {searchQuery ? 'Try adjusting your search' : 'Get started by adding your first partner'}
              </p>
              {!searchQuery && (
                <Button onClick={() => router.push('/dashboard/partners/create')} className="transition-all hover:scale-105">
                  <Plus className="w-5 h-5 mr-2" />
                  Add Partner
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Delete confirmation modal */}
      <AlertModal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal(s => ({ ...s, open: false }))}
        type="danger"
        title="Delete Partner"
        message={`"${deleteModal.name}" will be permanently removed. All associated data will be lost. This cannot be undone.`}
        confirmText="Delete Partner"
        cancelText="Keep Partner"
        onConfirm={handleDelete}
      />
    </div>
  );
}
