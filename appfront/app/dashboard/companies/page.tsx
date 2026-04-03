'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Edit, Trash2, Search, AlertCircle, X, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { companiesService } from '@/lib/api';
import type { Company } from '@/types/api';

export default function CompaniesPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    loadCompanies();
  }, [isAuthenticated]);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const data = await companiesService.getCompanies();
      setCompanies(data);
    } catch (error) {
      console.error('Error loading companies:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this company?')) return;

    try {
      setError(null);
      await companiesService.deleteCompany(id);
      await loadCompanies();
    } catch (error: any) {
      console.error('Error deleting company:', error);
      setError(error.message || 'Failed to delete company');
    }
  };

  const filteredCompanies = companies.filter(company =>
    company.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    company.email?.toLowerCase().includes(searchQuery.toLowerCase())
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
            Companies
          </h1>
          <p className="text-gray-400 mt-1">Manage your business partners and clients</p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={() => router.push('/dashboard/team')}
          >
            <Users className="w-4 h-4 mr-2" />
            Manage Team
          </Button>
          <Button
            variant="primary"
            onClick={() => router.push('/dashboard/companies/new')}
            className="bg-purple-600 hover:bg-purple-700 text-white"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Company
          </Button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-red-400">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-red-400 hover:text-red-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        <Input
          placeholder="Search companies..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-12 bg-white/5 border-white/10 backdrop-blur-xl"
        />
      </div>

      {/* Companies Grid */}
      {filteredCompanies.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <h3 className="text-xl font-semibold mb-2 text-white">No companies yet</h3>
          <p className="text-gray-400 mb-6">
            {searchQuery ? 'No companies match your search.' : 'Add your first company to get started.'}
          </p>
          {!searchQuery && (
            <Button
              variant="primary"
              onClick={() => router.push('/dashboard/companies/new')}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Company
            </Button>
          )}
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCompanies.map((company) => (
            <div
              key={company.id}
              className="card p-6 cursor-pointer group hover:border-accent-purple/50 transition-all"
              onClick={() => router.push(`/dashboard/companies/${company.externalId}`)}
            >
              <div className="flex items-start gap-4 mb-4">
                {/* Company Avatar */}
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-white font-bold text-xl flex-shrink-0">
                  {company.name.charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-semibold text-white truncate">{company.name}</h3>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/dashboard/companies/${company.externalId}/edit`);
                        }}
                        className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                      >
                        <Edit className="w-4 h-4 text-gray-400" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(company.externalId);
                        }}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  {company.contactPerson && (
                    <div className="text-sm text-gray-400 mt-1">{company.contactPerson}</div>
                  )}
                </div>
              </div>

              <div className="space-y-2 text-sm">
                {company.email && (
                  <div className="text-gray-400 truncate">{company.email}</div>
                )}
                {company.phone && (
                  <div className="text-gray-400">{company.phone}</div>
                )}
                {company.address && (
                  <div className="text-gray-400 truncate text-xs">{company.address}</div>
                )}
              </div>

              {company.taxId && (
                <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between">
                  <span className="text-xs text-gray-500">Tax ID</span>
                  <span className="text-xs text-gray-300 font-mono">{company.taxId}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
