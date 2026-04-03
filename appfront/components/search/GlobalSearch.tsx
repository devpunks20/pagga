'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, FileText, Receipt, Building2, CreditCard, X, ArrowRight, Loader2, Home, Scale, TrendingUp, Users, DollarSign, Shield, Briefcase } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { contractsService, invoicesService, companiesService } from '@/lib/api';

interface SearchResult {
  id: string;
  title: string;
  subtitle?: string;
  type: 'contract' | 'invoice' | 'company' | 'transaction' | 'page' | 'agent';
  url: string;
}

interface QuickLink {
  id: string;
  title: string;
  subtitle: string;
  icon: any;
  type: 'page' | 'agent';
  url: string;
  color: string;
}

interface GlobalSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GlobalSearch({ isOpen, onClose }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();

  // Quick links for empty state
  const quickLinks: QuickLink[] = [
    // Pages
    { id: 'dashboard', title: 'Dashboard', subtitle: 'Overview & Analytics', icon: Home, type: 'page', url: '/dashboard', color: 'from-blue-500/20 to-blue-500/10 border-blue-500/30 text-blue-400' },
    { id: 'legal', title: 'Legal Contracts', subtitle: 'Manage agreements', icon: FileText, type: 'page', url: '/dashboard/legal', color: 'from-purple-500/20 to-purple-500/10 border-purple-500/30 text-purple-400' },
    { id: 'companies', title: 'Companies', subtitle: 'Partners & clients', icon: Building2, type: 'page', url: '/dashboard/companies', color: 'from-cyan-500/20 to-cyan-500/10 border-cyan-500/30 text-cyan-400' },
    { id: 'invoices', title: 'Invoices', subtitle: 'Billing & payments', icon: Receipt, type: 'page', url: '/dashboard/invoices', color: 'from-green-500/20 to-green-500/10 border-green-500/30 text-green-400' },
    { id: 'team', title: 'Team', subtitle: 'Manage members', icon: Users, type: 'page', url: '/dashboard/team', color: 'from-orange-500/20 to-orange-500/10 border-orange-500/30 text-orange-400' },

    // AI Agents
    { id: 'ai-chat', title: 'Pagga AI', subtitle: 'Multi-agent chat', icon: () => <img src="/logo-white.png" alt="" className="w-5 h-5" />, type: 'agent', url: '/dashboard/chat', color: 'from-purple-500/20 to-purple-500/10 border-purple-500/30 text-purple-400' },
    { id: 'agent-formation', title: 'Formation Agent', subtitle: 'Incorporation', icon: Building2, type: 'agent', url: '/dashboard/agents/chat?agent=formation', color: 'from-blue-500/20 to-blue-500/10 border-blue-500/30 text-blue-400' },
    { id: 'agent-legal', title: 'Legal Agent', subtitle: 'Contracts & equity', icon: Scale, type: 'agent', url: '/dashboard/agents/chat?agent=legal', color: 'from-purple-500/20 to-purple-500/10 border-purple-500/30 text-purple-400' },
    { id: 'agent-cfo', title: 'CFO Agent', subtitle: 'Finance & treasury', icon: DollarSign, type: 'agent', url: '/dashboard/agents/chat?agent=cfo', color: 'from-green-500/20 to-green-500/10 border-green-500/30 text-green-400' },
    { id: 'agent-analytics', title: 'Analytics Agent', subtitle: 'Data insights', icon: TrendingUp, type: 'agent', url: '/dashboard/agents/chat?agent=analytics', color: 'from-orange-500/20 to-orange-500/10 border-orange-500/30 text-orange-400' },
    { id: 'agent-compliance', title: 'Compliance Agent', subtitle: 'KYC/AML', icon: Shield, type: 'agent', url: '/dashboard/agents/chat?agent=compliance', color: 'from-yellow-500/20 to-yellow-500/10 border-yellow-500/30 text-yellow-400' },
  ];

  // Search function
  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }

    setLoading(true);
    const allResults: SearchResult[] = [];
    const query = searchQuery.toLowerCase();

    try {
      // Search contracts (by title, type, ID, party names/emails/entities, signatories, wallet addresses, jurisdiction)
      try {
        const contracts = await contractsService.getContracts();
        const contractResults = contracts
          .filter(c => {
            // Search in contract fields
            const titleMatch = c.title?.toLowerCase().includes(query);
            const typeMatch = c.contract_type?.toLowerCase().includes(query);
            const idMatch = c.externalId?.toLowerCase().includes(query);
            const keyMatch = c.contractKey?.toLowerCase().includes(query);
            const jurisdictionMatch = c.jurisdiction?.toLowerCase().includes(query);

            // Search in parties (employee names, emails, entity names, wallet addresses)
            const partyMatch = c.parties?.some(p =>
              p.name?.toLowerCase().includes(query) ||
              p.email?.toLowerCase().includes(query) ||
              p.entity_name?.toLowerCase().includes(query) ||
              p.wallet_address?.toLowerCase().includes(query) ||
              (typeof p.role === 'string' && p.role.toLowerCase().includes(query))
            );

          // Search in signatories
          const signatoriesMatch = c.signatoriesIds?.some(id =>
            id.toLowerCase().includes(query)
          );

          // Search in creator ID
          const creatorMatch = c.creatorId?.toLowerCase().includes(query);

          // Search in parameters (additional contract data)
          const paramsMatch = c.parameters && typeof c.parameters === 'object' &&
            JSON.stringify(c.parameters).toLowerCase().includes(query);

          // Search in fileData if it contains party info
          const fileDataMatch = c.fileData && typeof c.fileData === 'object' &&
            JSON.stringify(c.fileData).toLowerCase().includes(query);

          // Search in metadata
          const metadataMatch = c.metadata && typeof c.metadata === 'object' &&
            JSON.stringify(c.metadata).toLowerCase().includes(query);

          return titleMatch || typeMatch || idMatch || keyMatch ||
                 jurisdictionMatch || partyMatch || signatoriesMatch || creatorMatch ||
                 paramsMatch || fileDataMatch || metadataMatch;
        })
        .slice(0, 10) // Increased limit
        .map(c => {
          // Find matching party for subtitle
          const matchingParty = c.parties?.find(p =>
            p.name?.toLowerCase().includes(query) ||
            p.email?.toLowerCase().includes(query) ||
            p.entity_name?.toLowerCase().includes(query)
          );

          let subtitle = '';
          if (matchingParty) {
            // Show matching party name or email
            subtitle = `${c.contract_type || 'Contract'} • ${matchingParty.name || matchingParty.email}`;
          } else if (c.jurisdiction?.toLowerCase().includes(query)) {
            subtitle = `${c.contract_type || 'Contract'} • ${c.jurisdiction}`;
          } else {
            subtitle = `${c.contract_type || 'Contract'} • ${c.status}`;
          }

          return {
            id: c.externalId,
            title: c.title || c.fileData?.title || 'Untitled Contract',
            subtitle,
            type: 'contract' as const,
            url: `/dashboard/legal/contracts/${c.externalId}`,
          };
        });

        allResults.push(...contractResults);
      } catch (err) {
        console.log('Contract search skipped:', err);
      }

      // Search invoices (by number, emails, names, descriptions, line items, wallet addresses)
      try {
        const invoices = await invoicesService.getInvoices();
        const invoiceResults = invoices
          .filter(i => {
            // Basic invoice fields
            const numberMatch = i.invoiceNumber?.toLowerCase().includes(query);
            const customerMatch = i.customerName?.toLowerCase().includes(query);
            const companyMatch = i.company?.name?.toLowerCase().includes(query);

            // Email searches
            const customerEmailMatch = i.customerEmail?.toLowerCase().includes(query);
            const companyEmailMatch = i.company?.email?.toLowerCase().includes(query);

            // Contact person
            const contactMatch = i.company?.contactPerson?.toLowerCase().includes(query);

            // Phone
            const phoneMatch = i.company?.phone?.includes(query.replace(/\D/g, ''));

            // Line items descriptions
            const lineItemMatch = i.items?.some(item =>
              item.description?.toLowerCase().includes(query)
            );

            // Notes
            const notesMatch = i.notes?.toLowerCase().includes(query);

            return numberMatch || customerMatch || companyMatch ||
                   customerEmailMatch || companyEmailMatch || contactMatch ||
                   phoneMatch || lineItemMatch || notesMatch;
          })
          .slice(0, 8)
          .map(i => ({
            id: i.externalId,
            title: `Invoice #${i.invoiceNumber || i.externalId?.slice(0, 8)}`,
            subtitle: `${i.customerName || i.customerEmail || 'Client'} • $${i.amount || 0}`,
            type: 'invoice' as const,
            url: `/dashboard/invoices/${i.externalId}`,
          }));

        allResults.push(...invoiceResults);
      } catch (err) {
        console.log('Invoice search skipped:', err);
      }

      // Search companies (by name, email, contact person, phone, tax ID, address, registration #)
      try {
        const companies = await companiesService.getCompanies();
        const companyResults = companies
          .filter(c => {
            // Company identifiers
            const nameMatch = c.name?.toLowerCase().includes(query);

            // Contact information
            const emailMatch = c.email?.toLowerCase().includes(query);
            const contactPersonMatch = c.contactPerson?.toLowerCase().includes(query);
            const phoneMatch = c.phone?.includes(query.replace(/\D/g, ''));

            // Tax/business identifiers
            const taxIdMatch = c.taxId?.toLowerCase().includes(query);

            // Address
            const addressMatch = c.address?.toLowerCase().includes(query);

            return nameMatch || emailMatch || contactPersonMatch ||
                   phoneMatch || taxIdMatch || addressMatch;
          })
          .slice(0, 8)
          .map(c => {
            // Show matching field in subtitle
            let subtitle = '';
            if (c.email?.toLowerCase().includes(query)) {
              subtitle = `${c.email} • Company`;
            } else if (c.contactPerson?.toLowerCase().includes(query)) {
              subtitle = `Contact: ${c.contactPerson}`;
            } else {
              subtitle = c.taxId || 'Company';
            }

            return {
              id: c.externalId,
              title: c.name,
              subtitle,
              type: 'company' as const,
              url: `/dashboard/companies/${c.externalId}`,
            };
          });

        allResults.push(...companyResults);
      } catch (err) {
        console.log('Company search skipped:', err);
      }

      setResults(allResults);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch(query);
    }, 300);

    return () => clearTimeout(timer);
  }, [query, performSearch]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % results.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + results.length) % results.length);
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        handleSelectResult(results[selectedIndex]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, results, selectedIndex, onClose]);

  // Reset state when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setResults([]);
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const handleSelectResult = (result: SearchResult) => {
    router.push(result.url);
    onClose();
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'contract':
        return <FileText className="w-5 h-5" />;
      case 'invoice':
        return <Receipt className="w-5 h-5" />;
      case 'company':
        return <Building2 className="w-5 h-5" />;
      case 'transaction':
        return <CreditCard className="w-5 h-5" />;
      case 'page':
        return <Home className="w-5 h-5" />;
      case 'agent':
        return <img src="/logo-white.png" alt="" className="w-5 h-5" />;
      default:
        return <Search className="w-5 h-5" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'contract':
        return 'from-purple-500/20 to-purple-500/10 border-purple-500/30 text-purple-400';
      case 'invoice':
        return 'from-green-500/20 to-green-500/10 border-green-500/30 text-green-400';
      case 'company':
        return 'from-blue-500/20 to-blue-500/10 border-blue-500/30 text-blue-400';
      case 'transaction':
        return 'from-cyan-500/20 to-cyan-500/10 border-cyan-500/30 text-cyan-400';
      default:
        return 'from-gray-500/20 to-gray-500/10 border-gray-500/30 text-gray-400';
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99998]"
        onClick={onClose}
      />

      {/* Search Modal */}
      <div className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-2xl z-[99999] px-4">
        <div className="bg-gradient-to-br from-gray-900 via-gray-900 to-gray-800 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
          {/* Search Input */}
          <div className="flex items-center gap-3 p-4 border-b border-white/10">
            <Search className="w-5 h-5 text-gray-400 flex-shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search: names, emails, invoices, companies, contract parties, phone numbers..."
              className="flex-1 bg-transparent text-white placeholder-gray-500 outline-none text-lg"
              autoFocus
            />
            {loading && <Loader2 className="w-5 h-5 text-purple-400 animate-spin" />}
            <button
              onClick={onClose}
              className="p-1 hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>
          </div>

          {/* Results */}
          <div className="max-h-[400px] overflow-y-auto">
            {query && results.length === 0 && !loading && (
              <div className="p-12 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center">
                  <Search className="w-8 h-8 text-purple-400" />
                </div>
                <p className="text-gray-400 font-medium">No results found</p>
                <p className="text-sm text-gray-500 mt-1">Try searching for something else</p>
              </div>
            )}

            {!query && (
              <div>
                {/* Quick Links - Pages */}
                <div>
                  <div className="px-4 py-2 bg-white/5 border-b border-white/5">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      Quick Navigation
                    </span>
                  </div>
                  <div className="divide-y divide-white/5">
                    {quickLinks.filter(link => link.type === 'page').map((link) => {
                      const Icon = link.icon;
                      return (
                        <button
                          key={link.id}
                          onClick={() => {
                            router.push(link.url);
                            onClose();
                          }}
                          className="w-full p-4 flex items-center gap-4 text-left transition-all hover:bg-white/5"
                        >
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br border ${link.color}`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-white mb-1">{link.title}</div>
                            <div className="text-sm text-gray-400 truncate">{link.subtitle}</div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-gray-600 flex-shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Links - AI Agents */}
                <div>
                  <div className="px-4 py-2 bg-white/5 border-b border-white/5">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      AI Specialists
                    </span>
                  </div>
                  <div className="divide-y divide-white/5">
                    {quickLinks.filter(link => link.type === 'agent').map((link) => {
                      const Icon = link.icon;
                      return (
                        <button
                          key={link.id}
                          onClick={() => {
                            router.push(link.url);
                            onClose();
                          }}
                          className="w-full p-4 flex items-center gap-4 text-left transition-all hover:bg-white/5"
                        >
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br border ${link.color}`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-white mb-1">{link.title}</div>
                            <div className="text-sm text-gray-400 truncate">{link.subtitle}</div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-gray-600 flex-shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Keyboard shortcuts hint */}
                <div className="p-4 border-t border-white/10 bg-white/5 text-center">
                  <p className="text-gray-500 text-xs mb-3">Start typing to search...</p>
                  <div className="flex items-center justify-center gap-4 text-xs text-gray-600">
                    <span className="flex items-center gap-1">
                      <kbd className="px-2 py-1 bg-white/5 rounded border border-white/10">↑↓</kbd>
                      Navigate
                    </span>
                    <span className="flex items-center gap-1">
                      <kbd className="px-2 py-1 bg-white/5 rounded border border-white/10">Enter</kbd>
                      Select
                    </span>
                    <span className="flex items-center gap-1">
                      <kbd className="px-2 py-1 bg-white/5 rounded border border-white/10">Esc</kbd>
                      Close
                    </span>
                  </div>
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div>
                {/* Group results by type - Companies first, then Invoices (employees/customers), then Contracts (agreements) */}
                {['company', 'invoice', 'contract', 'transaction'].map(type => {
                  const typeResults = results.filter(r => r.type === type);
                  if (typeResults.length === 0) return null;

                  return (
                    <div key={type}>
                      {/* Section Header */}
                      <div className="px-4 py-2 bg-white/5 border-b border-white/5">
                        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                          {type}s ({typeResults.length})
                        </span>
                      </div>

                      {/* Results in this section */}
                      <div className="divide-y divide-white/5">
                        {typeResults.map((result) => {
                          const index = results.indexOf(result);
                          return (
                            <button
                              key={result.id}
                              onClick={() => handleSelectResult(result)}
                              className={`w-full p-4 flex items-center gap-4 text-left transition-all ${
                                index === selectedIndex
                                  ? 'bg-gradient-to-r from-purple-500/10 to-cyan-500/10'
                                  : 'hover:bg-white/5'
                              }`}
                            >
                              {/* Icon */}
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br border ${getTypeColor(result.type)}`}>
                                {getIcon(result.type)}
                              </div>

                              {/* Content */}
                              <div className="flex-1 min-w-0">
                                <div className="font-semibold text-white mb-1">{result.title}</div>
                                {result.subtitle && (
                                  <div className="text-sm text-gray-400 truncate">{result.subtitle}</div>
                                )}
                              </div>

                              {/* Arrow */}
                              <ArrowRight className="w-4 h-4 text-gray-600 flex-shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {results.length > 0 && (
            <div className="p-3 border-t border-white/10 bg-white/5 text-center text-xs text-gray-500">
              Found {results.length} result{results.length !== 1 ? 's' : ''}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
