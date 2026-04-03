'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Building2, Mail, Globe, MapPin, Edit, ArrowLeft,
  FileText, CheckCircle, Send, Loader2, Wallet, Copy, Save, X,
  FileSignature, Zap, ArrowUpRight,
} from 'lucide-react';
import partnersService from '@/lib/api/partners';
import { useToast } from '@/components/ui/toast';
import { SendMoneyModal, RequestModal } from '@/components/dashboard/FinancialModals';

// Map backend Partner type to frontend interface
interface PartnerDisplay {
  id: string;
  externalId: string;
  legalName: string;
  dba?: string;
  industry?: string;
  businessType?: string;
  isWeb3Native: boolean;
  blockchains?: string[];
  walletAddresses?: Record<string, string>;
  employeeCount?: string;
  annualRevenue?: string;
  primaryContactEmail?: string;
  website?: string;
  status: 'active' | 'inactive' | 'pending' | 'invited' | 'archived';
  hasEntity?: boolean;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export default function PartnerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const partnerId = resolvedParams.id;
  const router = useRouter();
  const { showToast } = useToast();
  const [partner, setPartner] = useState<PartnerDisplay | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSendingInvite, setIsSendingInvite] = useState(false);
  const [inviteStatus, setInviteStatus] = useState<'idle' | 'sent' | 'error'>('idle');

  // Wallet address editing state
  const [walletInput, setWalletInput] = useState('');
  const [isEditingWallet, setIsEditingWallet] = useState(false);
  const [isSavingWallet, setIsSavingWallet] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);

  // Quick Actions: use polished FinancialModals
  const [showSendModal, setShowSendModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  const solanaAddress = partner?.walletAddresses?.solana
    ?? partner?.walletAddresses?.['solana-devnet']
    ?? partner?.walletAddresses?.sol
    ?? Object.values(partner?.walletAddresses ?? {}).find(a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a))
    ?? null;

  const handleSaveWallet = async () => {
    if (!walletInput.trim() || !partner) return;
    const addr = walletInput.trim();
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) {
      showToast('Invalid Solana address format.', 'error');
      return;
    }
    setIsSavingWallet(true);
    try {
      const updated = await partnersService.updatePartner(partner.externalId, {
        walletAddresses: { ...partner.walletAddresses, solana: addr },
      });
      setPartner(prev => prev ? { ...prev, walletAddresses: updated.walletAddresses } : prev);
      setIsEditingWallet(false);
      setWalletInput('');
      showToast('Wallet address saved!', 'success');
    } catch {
      showToast('Failed to save wallet address.', 'error');
    } finally {
      setIsSavingWallet(false);
    }
  };

  const handleCopyWallet = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopiedWallet(true);
    setTimeout(() => setCopiedWallet(false), 2000);
  };

  const handleSendInvitation = async () => {
    if (!partner?.primaryContactEmail) {
      showToast('No contact email on file for this partner. Please edit the partner profile first.', 'error');
      return;
    }
    if (!partner?.legalName) return;

    setIsSendingInvite(true);
    setInviteStatus('idle');
    try {
      const result = await partnersService.sendInvitation(
        partner.externalId,
        partner.primaryContactEmail,
        partner.legalName,
      );
      setInviteStatus('sent');
      showToast(`Invitation sent to ${partner.primaryContactEmail}`, 'success');
      // Update local partner status to reflect the invitation was sent
      if (result.partnerStatus) {
        setPartner(prev => prev ? { ...prev, status: result.partnerStatus as PartnerDisplay['status'] } : prev);
      }
    } catch (err: any) {
      setInviteStatus('error');
      const msg = err?.message || err?.code || 'Failed to send invitation. Please try again.';
      showToast(`Invitation failed: ${msg}`, 'error');
      setTimeout(() => setInviteStatus('idle'), 5000);
    } finally {
      setIsSendingInvite(false);
    }
  };

  useEffect(() => {
    loadPartner();
  }, [partnerId]);

  const loadPartner = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await partnersService.getPartnerById(partnerId);

      // Map backend snake_case to frontend camelCase
      const mappedPartner: PartnerDisplay = {
        id: response.id?.toString() || partnerId,
        externalId: response.externalId,
        legalName: response.legalName,
        dba: response.dba,
        industry: response.industry || 'Not specified',
        businessType: response.businessType || 'Not Yet Formed',
        isWeb3Native: response.isWeb3Native || false,
        blockchains: response.blockchains || [],
        walletAddresses: response.walletAddresses,
        employeeCount: response.employeeCount,
        annualRevenue: response.annualRevenue,
        primaryContactEmail: response.primaryContactEmail || '',
        website: response.website,
        status: response.status,
        hasEntity: (response.businessAddress && response.businessAddress.street) ? true : false, // hasEntity if has address
        address: response.businessAddress?.street,
        city: response.businessAddress?.city,
        state: response.businessAddress?.state,
        postalCode: response.businessAddress?.zipCode,
        country: response.businessAddress?.country,
      };

      setPartner(mappedPartner);
    } catch (err) {
      console.error('Failed to load partner:', err);
      setError('Failed to load partner. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#2DDAB1] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[#94A3B8]">Loading partner profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg text-red-400 mb-4">{error}</p>
          <div className="flex gap-4 justify-center">
            <Button onClick={loadPartner} className="bg-[#2DDAB1] text-[#0B1426] hover:bg-[#26C4A0]">
              Retry
            </Button>
            <Button
              onClick={() => router.push('/dashboard/partners')}
              variant="outline"
              className="border-[#1E3A5F] text-[#F1F5F9]"
            >
              Back to Partners
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!partner) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg text-[#F1F5F9] mb-4">Partner not found</p>
          <Button onClick={() => router.push('/dashboard/partners')}>
            Back to Partners
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      {/* Polished Send Money modal — pre-filled with partner's wallet */}
      {showSendModal && (
        <SendMoneyModal
          onClose={() => setShowSendModal(false)}
          treasury={null}
          defaultAddress={solanaAddress ?? undefined}
          defaultLabel={partner.legalName}
          onSuccess={() => setShowSendModal(false)}
        />
      )}

      {/* Polished Request Payment modal — pre-filled with @partner's name */}
      {showInvoiceModal && (
        <RequestModal
          onClose={() => setShowInvoiceModal(false)}
          defaultPartner={`@${partner.legalName}`}
        />
      )}

      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => router.push('/dashboard/partners')}
            className="text-[#94A3B8] hover:text-[#F1F5F9] mb-4 flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Partners
          </button>

          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-[#F1F5F9]">
                  {partner.legalName}
                </h1>
                <Badge
                  variant="outline"
                  className={
                    partner.status === 'active'
                      ? 'bg-[#2DDAB1]/10 text-[#2DDAB1] border-[#2DDAB1]/30'
                      : partner.status === 'invited'
                      ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                      : partner.status === 'inactive' || partner.status === 'archived'
                      ? 'bg-gray-500/10 text-gray-400 border-gray-500/30'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  }
                >
                  {partner.status === 'invited' ? 'Invited' : partner.status}
                </Badge>
              </div>
              {partner.dba && (
                <p className="text-sm text-[#64748B]">DBA: {partner.dba}</p>
              )}
            </div>
            <Button
              onClick={() => router.push(`/dashboard/partners/${partnerId}/edit`)}
              className="bg-[#1A2742] border border-[#1E3A5F] text-[#F1F5F9] hover:bg-[#2A3752]"
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit Profile
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Company Details */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#2DDAB1]" />
                  Company Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-[#64748B]">Industry:</span>
                    <p className="text-[#F1F5F9] mt-1">{partner.industry}</p>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Business Type:</span>
                    <p className="text-[#F1F5F9] mt-1">{partner.businessType}</p>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Employee Count:</span>
                    <p className="text-[#F1F5F9] mt-1">{partner.employeeCount || 'Not specified'}</p>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Annual Revenue:</span>
                    <p className="text-[#F1F5F9] mt-1">{partner.annualRevenue || 'Not specified'}</p>
                  </div>
                  {partner.isWeb3Native && partner.blockchains && (
                    <div className="col-span-2">
                      <span className="text-[#64748B]">Blockchains:</span>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {partner.blockchains.map((chain) => (
                          <Badge
                            key={chain}
                            variant="outline"
                            className="bg-[#2DDAB1]/10 text-[#2DDAB1] border-[#2DDAB1]/30"
                          >
                            {chain}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Address - Only show if entity exists */}
            {partner.hasEntity && (
              <Card className="bg-[#111B2E] border-[#1E3A5F]">
                <CardHeader>
                  <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-[#2DDAB1]" />
                    Address
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-[#F1F5F9]">
                    {partner.address || 'No address on file'}
                    {partner.city && partner.state && (
                      <>
                        <br />
                        {partner.city}, {partner.state} {partner.postalCode}
                      </>
                    )}
                    {partner.country && (
                      <>
                        <br />
                        {partner.country}
                      </>
                    )}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Contracts & Activity */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#2DDAB1]" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#64748B]">No contracts or activity yet.</p>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader className="pb-3">
                <CardTitle className="text-[#F1F5F9] flex items-center gap-2 text-sm">
                  <Zap className="w-4 h-4 text-[#2DDAB1]" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {/* Create Invoice */}
                <button
                  onClick={() => setShowInvoiceModal(true)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#0B1426] border border-[#1E3A5F] hover:border-[#2DDAB1]/40 hover:bg-[#2DDAB1]/5 transition-all group text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#2DDAB1]/10 flex items-center justify-center flex-shrink-0 group-hover:bg-[#2DDAB1]/20 transition-colors">
                    <FileText className="w-4 h-4 text-[#2DDAB1]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#F1F5F9]">Create Invoice</p>
                    <p className="text-xs text-[#64748B] truncate">Bill {partner.legalName}</p>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#64748B] group-hover:text-[#2DDAB1] transition-colors flex-shrink-0" />
                </button>

                {/* Send Money */}
                <button
                  onClick={() => setShowSendModal(true)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#0B1426] border border-[#1E3A5F] hover:border-purple-500/40 hover:bg-purple-500/5 transition-all group text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-purple-500/20 transition-colors">
                    <ArrowUpRight className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#F1F5F9]">Send Money</p>
                    <p className="text-xs text-[#64748B] truncate">
                      {solanaAddress
                        ? `→ ${solanaAddress.slice(0, 6)}...${solanaAddress.slice(-4)}`
                        : 'No wallet on file'}
                    </p>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#64748B] group-hover:text-purple-400 transition-colors flex-shrink-0" />
                </button>

                {/* New Agreement */}
                <button
                  onClick={() => router.push(
                    `/dashboard/contracts/create?party=${encodeURIComponent(partner.legalName)}&email=${encodeURIComponent(partner.primaryContactEmail || '')}`
                  )}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#0B1426] border border-[#1E3A5F] hover:border-blue-500/40 hover:bg-blue-500/5 transition-all group text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-500/20 transition-colors">
                    <FileSignature className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#F1F5F9]">New Agreement</p>
                    <p className="text-xs text-[#64748B] truncate">Create a contract</p>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#64748B] group-hover:text-blue-400 transition-colors flex-shrink-0" />
                </button>
              </CardContent>
            </Card>

            {/* Contact Information */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9]">Contact Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#64748B] mt-1" />
                  <div>
                    <p className="text-xs text-[#64748B]">Email</p>
                    <a
                      href={`mailto:${partner.primaryContactEmail}`}
                      className="text-sm text-[#2DDAB1] hover:underline"
                    >
                      {partner.primaryContactEmail}
                    </a>
                  </div>
                </div>

                {partner.primaryContactEmail && (
                  <div className="pt-2">
                    {partner.status === 'invited' && inviteStatus !== 'sent' ? (
                      <div className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-blue-500/10 border border-blue-500/30">
                        <CheckCircle className="w-4 h-4 text-blue-400" />
                        <span className="text-sm text-blue-400">Invitation sent</span>
                      </div>
                    ) : (
                      <Button
                        onClick={handleSendInvitation}
                        disabled={isSendingInvite || inviteStatus === 'sent'}
                        className={`w-full gap-2 text-sm ${
                          inviteStatus === 'sent'
                            ? 'bg-green-600/20 text-green-400 border border-green-500/30 hover:bg-green-600/20'
                            : inviteStatus === 'error'
                            ? 'bg-red-600/20 text-red-400 border border-red-500/30 hover:bg-red-600/20'
                            : 'bg-[#1A2742] border border-[#2DDAB1]/40 text-[#2DDAB1] hover:bg-[#2DDAB1]/10'
                        }`}
                      >
                        {isSendingInvite ? (
                          <><Loader2 className="w-4 h-4 animate-spin" /> Sending...</>
                        ) : inviteStatus === 'sent' ? (
                          <><CheckCircle className="w-4 h-4" /> Invitation Sent!</>
                        ) : inviteStatus === 'error' ? (
                          <><Send className="w-4 h-4" /> Failed — Retry</>
                        ) : (
                          <><Send className="w-4 h-4" /> Send Invitation Email</>
                        )}
                      </Button>
                    )}
                    {inviteStatus === 'sent' && (
                      <p className="text-xs text-green-400 mt-1 text-center">
                        Invitation sent to {partner.primaryContactEmail}
                      </p>
                    )}
                  </div>
                )}
                {partner.website && (
                  <div className="flex items-start gap-3">
                    <Globe className="w-4 h-4 text-[#64748B] mt-1" />
                    <div>
                      <p className="text-xs text-[#64748B]">Website</p>
                      <a
                        href={partner.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-[#2DDAB1] hover:underline"
                      >
                        {partner.website}
                      </a>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Solana Wallet */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-purple-400" />
                    Solana Wallet
                  </CardTitle>
                  {solanaAddress && !isEditingWallet && (
                    <button
                      onClick={() => { setWalletInput(solanaAddress); setIsEditingWallet(true); }}
                      className="text-xs text-[#64748B] hover:text-white transition-colors flex items-center gap-1"
                    >
                      <Edit className="w-3 h-3" /> Edit
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {isEditingWallet ? (
                  <div className="space-y-2">
                    <input
                      className="w-full bg-[#0B1426] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-[#F1F5F9] font-mono placeholder:text-[#475569] focus:outline-none focus:border-purple-500/60"
                      placeholder="Solana address (base58)"
                      value={walletInput}
                      onChange={e => setWalletInput(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveWallet}
                        disabled={isSavingWallet || !walletInput.trim()}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs bg-purple-600 hover:bg-purple-700 text-white rounded-lg disabled:opacity-50 transition-colors"
                      >
                        {isSavingWallet ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                        Save
                      </button>
                      <button
                        onClick={() => { setIsEditingWallet(false); setWalletInput(''); }}
                        className="px-3 py-1.5 text-xs border border-[#1E3A5F] rounded-lg text-[#64748B] hover:text-white transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ) : solanaAddress ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 bg-[#0B1426] rounded-xl px-3 py-2">
                      <code className="flex-1 text-xs font-mono text-[#94A3B8] break-all">
                        {solanaAddress.slice(0, 8)}…{solanaAddress.slice(-6)}
                      </code>
                      <button
                        onClick={() => handleCopyWallet(solanaAddress)}
                        className="text-[#64748B] hover:text-white transition-colors flex-shrink-0"
                        title="Copy full address"
                      >
                        {copiedWallet
                          ? <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                          : <Copy className="w-3.5 h-3.5" />
                        }
                      </button>
                    </div>
                    <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/30 text-xs">
                      Solana Devnet
                    </Badge>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-[#64748B]">No wallet address on file.</p>
                    {!isEditingWallet && (
                      <button
                        onClick={() => setIsEditingWallet(true)}
                        className="w-full py-2 text-xs border border-dashed border-purple-500/40 rounded-xl text-purple-400 hover:border-purple-500/70 hover:bg-purple-500/5 transition-all"
                      >
                        + Add Solana wallet address
                      </button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9]">Quick Stats</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#64748B]" />
                    <span className="text-sm text-[#64748B]">Contracts</span>
                  </div>
                  <span className="text-lg font-semibold text-[#F1F5F9]">0</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-[#64748B]" />
                    <span className="text-sm text-[#64748B]">Completed</span>
                  </div>
                  <span className="text-lg font-semibold text-[#F1F5F9]">0</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
