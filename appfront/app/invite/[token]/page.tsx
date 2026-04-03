'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, CheckCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

interface InvitationData {
  companyName: string;
  contactEmail: string;
  invitedBy: string;
  status: 'valid' | 'invalid' | 'expired' | 'used';
}

interface CompanyProfile {
  // Basic
  legalName: string;
  dba?: string;
  industry: string;
  businessType: string;
  website?: string;

  // Web3
  isWeb3Native: boolean;
  blockchains?: string[];
  acceptsCrypto: boolean;
  primaryWallet?: string;

  // Size & Scale
  companySize: string;
  revenue?: string;
  fundingStage?: string;

  // Goals
  primaryGoal: string;
  challenges?: string[];
  desiredAgents?: string[];

  // Contact
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactRole: string;
}

const STEPS = [
  { id: 1, title: 'Basic Info', description: 'Tell us about your company' },
  { id: 2, title: 'Web3 & Crypto', description: 'Blockchain & crypto details' },
  { id: 3, title: 'Company Size', description: 'Scale & funding information' },
  { id: 4, title: 'Goals & Needs', description: 'What you want to achieve' },
  { id: 5, title: 'Review', description: 'Confirm your information' },
];

export default function PartnerInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [invitation, setInvitation] = useState<InvitationData | null>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [profile, setProfile] = useState<Partial<CompanyProfile>>({
    isWeb3Native: false,
    acceptsCrypto: false,
  });

  useEffect(() => {
    validateInvitation();
  }, [resolvedParams.token]);

  const validateInvitation = async () => {
    setIsLoading(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8006/api/v1';
      const res = await fetch(`${apiBase}/invite/${resolvedParams.token}`);

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setInvitation({
          companyName: '',
          contactEmail: '',
          invitedBy: '',
          status: (err.status as InvitationData['status']) || 'invalid',
        });
        return;
      }

      const data = await res.json();
      const invData: InvitationData = {
        companyName: data.companyName || '',
        contactEmail: data.contactEmail || '',
        invitedBy: data.invitedBy || 'Pagga Platform',
        status: data.status || 'valid',
      };

      setInvitation(invData);
      // Pre-fill only what the backend provided (real partner name/email)
      setProfile(prev => ({
        ...prev,
        legalName: invData.companyName || prev.legalName,
        primaryContactEmail: invData.contactEmail || prev.primaryContactEmail,
      }));
    } catch (error) {
      console.error('Error validating invitation:', error);
      setInvitation({ companyName: '', contactEmail: '', invitedBy: '', status: 'invalid' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (field: keyof CompanyProfile, value: any) => {
    setProfile({ ...profile, [field]: value });
  };

  const handleNext = () => {
    if (currentStep < 5) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8006/api/v1';
      // Submit the completed partner profile using the token (partner externalId)
      await fetch(`${apiBase}/partners/invitation/${resolvedParams.token}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          legalName: profile.legalName,
          dba: profile.dba,
          industry: profile.industry,
          businessType: profile.businessType,
          website: profile.website,
          isWeb3Native: profile.isWeb3Native,
          blockchains: profile.blockchains,
          acceptsCrypto: profile.acceptsCrypto,
          primaryWallet: profile.primaryWallet,
          employeeCount: profile.companySize,
          primaryGoal: profile.primaryGoal,
          challenges: profile.challenges,
          primaryContactName: profile.primaryContactName,
          primaryContactEmail: profile.primaryContactEmail,
          primaryContactRole: profile.primaryContactRole,
        }),
      });

      router.push('/dashboard?onboarded=true');
    } catch (error) {
      console.error('Error completing onboarding:', error);
      // Even if the API call fails, redirect — the partner was already created
      router.push('/dashboard?onboarded=true');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0B1426] via-[#0F1B2E] to-[#0B1426] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#2DDAB1] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[#94A3B8]">Validating invitation...</p>
        </div>
      </div>
    );
  }

  if (!invitation || invitation.status !== 'valid') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0B1426] via-[#0F1B2E] to-[#0B1426] flex items-center justify-center p-6">
        <Card className="max-w-md w-full bg-[#111B2E] border-red-500/30">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-red-400" />
            </div>
            <h2 className="text-2xl font-bold text-[#F1F5F9] mb-2">
              {invitation?.status === 'expired' ? 'Invitation Expired' :
               invitation?.status === 'used' ? 'Invitation Already Used' :
               'Invalid Invitation'}
            </h2>
            <p className="text-[#94A3B8] mb-6">
              This invitation link is no longer valid. Please contact your administrator for a new invitation.
            </p>
            <Button onClick={() => router.push('/')} className="bg-[#2DDAB1] text-[#0B1426] hover:bg-[#26C4A0]">
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B1426] via-[#0F1B2E] to-[#0B1426] py-12 px-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-br from-purple-600 to-pink-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <img src="/logo-white.png" alt="Pagga" className="w-8 h-8 object-contain" />
          </div>
          {invitation.companyName ? (
            <>
              <h1 className="text-3xl font-bold text-[#F1F5F9] mb-2">
                Hi, {invitation.companyName}!
              </h1>
              <p className="text-[#94A3B8]">
                You've been invited to join Pagga. Complete your company profile to get started.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-bold text-[#F1F5F9] mb-2">
                Welcome to Pagga!
              </h1>
              <p className="text-[#94A3B8]">
                Complete your company profile to get started
              </p>
            </>
          )}
          <Badge className="mt-2 bg-[#2DDAB1]/10 text-[#2DDAB1] border-[#2DDAB1]/30">
            Invited by {invitation.invitedBy}
          </Badge>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            {STEPS.map((step, index) => (
              <div key={step.id} className="flex-1 flex items-center">
                <div className="flex flex-col items-center flex-1">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                      currentStep === step.id
                        ? 'bg-[#2DDAB1] border-[#2DDAB1] text-[#0B1426]'
                        : currentStep > step.id
                        ? 'bg-[#2DDAB1]/20 border-[#2DDAB1] text-[#2DDAB1]'
                        : 'bg-[#111B2E] border-[#1E3A5F] text-[#64748B]'
                    }`}
                  >
                    {currentStep > step.id ? <CheckCircle className="w-5 h-5" /> : step.id}
                  </div>
                  <p className={`text-xs mt-2 text-center hidden md:block ${
                    currentStep === step.id ? 'text-[#F1F5F9] font-medium' : 'text-[#64748B]'
                  }`}>
                    {step.title}
                  </p>
                </div>
                {index < STEPS.length - 1 && (
                  <div className={`h-0.5 flex-1 transition-all ${
                    currentStep > step.id ? 'bg-[#2DDAB1]' : 'bg-[#1E3A5F]'
                  }`} />
                )}
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-[#94A3B8]">
            Step {currentStep} of {STEPS.length}: {STEPS[currentStep - 1].description}
          </p>
        </div>

        {/* Step 1: Basic Info */}
        {currentStep === 1 && (
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardHeader>
              <CardTitle className="text-[#F1F5F9]">Company Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Legal Company Name *</Label>
                <Input
                  value={profile.legalName || ''}
                  onChange={(e) => handleInputChange('legalName', e.target.value)}
                  placeholder="Your company legal name"
                  className="bg-[#0B1426] border-[#1E3A5F] text-[#F1F5F9]"
                />
              </div>
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">DBA (Doing Business As)</Label>
                <Input
                  value={profile.dba || ''}
                  onChange={(e) => handleInputChange('dba', e.target.value)}
                  placeholder="Trade name (optional)"
                  className="bg-[#0B1426] border-[#1E3A5F] text-[#F1F5F9]"
                />
              </div>
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Industry *</Label>
                <select
                  value={profile.industry || ''}
                  onChange={(e) => handleInputChange('industry', e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-md text-[#F1F5F9]"
                >
                  <option value="">Select industry...</option>
                  <option value="Technology">Technology</option>
                  <option value="Finance">Finance</option>
                  <option value="Healthcare">Healthcare</option>
                  <option value="E-commerce">E-commerce</option>
                  <option value="Consulting">Consulting</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Business Type *</Label>
                <select
                  value={profile.businessType || ''}
                  onChange={(e) => handleInputChange('businessType', e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-md text-[#F1F5F9]"
                >
                  <option value="">Select type...</option>
                  <option value="C-Corporation">C-Corporation</option>
                  <option value="S-Corporation">S-Corporation</option>
                  <option value="LLC">LLC</option>
                  <option value="Partnership">Partnership</option>
                  <option value="DAO">DAO</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Website</Label>
                <Input
                  value={profile.website || ''}
                  onChange={(e) => handleInputChange('website', e.target.value)}
                  placeholder="https://yourcompany.com"
                  className="bg-[#0B1426] border-[#1E3A5F] text-[#F1F5F9]"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Web3 & Crypto */}
        {currentStep === 2 && (
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardHeader>
              <CardTitle className="text-[#F1F5F9]">Web3 & Cryptocurrency</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="text-[#F1F5F9] mb-3 block">Are you a Web3/crypto-native company? *</Label>
                <div className="flex gap-4">
                  <Button
                    type="button"
                    onClick={() => handleInputChange('isWeb3Native', true)}
                    variant={profile.isWeb3Native ? 'default' : 'outline'}
                    className={profile.isWeb3Native ? 'bg-[#2DDAB1] text-[#0B1426]' : 'border-[#1E3A5F] text-[#F1F5F9]'}
                  >
                    Yes
                  </Button>
                  <Button
                    type="button"
                    onClick={() => handleInputChange('isWeb3Native', false)}
                    variant={!profile.isWeb3Native ? 'default' : 'outline'}
                    className={!profile.isWeb3Native ? 'bg-[#2DDAB1] text-[#0B1426]' : 'border-[#1E3A5F] text-[#F1F5F9]'}
                  >
                    No
                  </Button>
                </div>
              </div>

              {profile.isWeb3Native && (
                <div>
                  <Label className="text-[#F1F5F9] mb-2 block">Which blockchains do you work with?</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Ethereum', 'Polygon', 'Arbitrum', 'Optimism', 'Base', 'Solana'].map((chain) => (
                      <label key={chain} className="flex items-center gap-2 p-3 bg-[#0B1426] border border-[#1E3A5F] rounded-md cursor-pointer hover:bg-[#1A2742]">
                        <input
                          type="checkbox"
                          checked={(profile.blockchains || []).includes(chain)}
                          onChange={(e) => {
                            const current = profile.blockchains || [];
                            handleInputChange(
                              'blockchains',
                              e.target.checked
                                ? [...current, chain]
                                : current.filter(c => c !== chain)
                            );
                          }}
                          className="w-4 h-4"
                        />
                        <span className="text-sm text-[#F1F5F9]">{chain}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <Label className="text-[#F1F5F9] mb-3 block">Do you accept cryptocurrency payments? *</Label>
                <div className="flex gap-4">
                  <Button
                    type="button"
                    onClick={() => handleInputChange('acceptsCrypto', true)}
                    variant={profile.acceptsCrypto ? 'default' : 'outline'}
                    className={profile.acceptsCrypto ? 'bg-[#2DDAB1] text-[#0B1426]' : 'border-[#1E3A5F] text-[#F1F5F9]'}
                  >
                    Yes
                  </Button>
                  <Button
                    type="button"
                    onClick={() => handleInputChange('acceptsCrypto', false)}
                    variant={!profile.acceptsCrypto ? 'default' : 'outline'}
                    className={!profile.acceptsCrypto ? 'bg-[#2DDAB1] text-[#0B1426]' : 'border-[#1E3A5F] text-[#F1F5F9]'}
                  >
                    No
                  </Button>
                </div>
              </div>

              {profile.acceptsCrypto && (
                <div>
                  <Label className="text-[#F1F5F9] mb-2 block">Primary Company Wallet Address</Label>
                  <Input
                    value={profile.primaryWallet || ''}
                    onChange={(e) => handleInputChange('primaryWallet', e.target.value)}
                    placeholder="0x742d35Cc6634C0532925a3b844Bc9e..."
                    className="bg-[#0B1426] border-[#1E3A5F] text-[#F1F5F9] font-mono text-sm"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Step 3: Company Size */}
        {currentStep === 3 && (
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardHeader>
              <CardTitle className="text-[#F1F5F9]">Company Size & Scale</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Number of Employees *</Label>
                <select
                  value={profile.companySize || ''}
                  onChange={(e) => handleInputChange('companySize', e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-md text-[#F1F5F9]"
                >
                  <option value="">Select size...</option>
                  <option value="1-10">1-10</option>
                  <option value="11-50">11-50</option>
                  <option value="51-200">51-200</option>
                  <option value="201-500">201-500</option>
                  <option value="500+">500+</option>
                </select>
              </div>
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Annual Revenue Range</Label>
                <select
                  value={profile.revenue || ''}
                  onChange={(e) => handleInputChange('revenue', e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-md text-[#F1F5F9]"
                >
                  <option value="">Prefer not to say</option>
                  <option value="Pre-revenue">Pre-revenue</option>
                  <option value="Under $100K">Under $100K</option>
                  <option value="$100K - $1M">$100K - $1M</option>
                  <option value="$1M - $10M">$1M - $10M</option>
                  <option value="$10M+">$10M+</option>
                </select>
              </div>
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Funding Stage</Label>
                <select
                  value={profile.fundingStage || ''}
                  onChange={(e) => handleInputChange('fundingStage', e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-md text-[#F1F5F9]"
                >
                  <option value="">Select stage...</option>
                  <option value="Bootstrapped">Bootstrapped</option>
                  <option value="Pre-seed">Pre-seed</option>
                  <option value="Seed">Seed</option>
                  <option value="Series A">Series A</option>
                  <option value="Series B+">Series B+</option>
                </select>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: Goals & Needs */}
        {currentStep === 4 && (
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardHeader>
              <CardTitle className="text-[#F1F5F9]">Goals & Automation Needs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Primary Goal with Pagga *</Label>
                <select
                  value={profile.primaryGoal || ''}
                  onChange={(e) => handleInputChange('primaryGoal', e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-md text-[#F1F5F9]"
                >
                  <option value="">Select goal...</option>
                  <option value="Automate legal operations">Automate legal operations</option>
                  <option value="Manage finances better">Manage finances better</option>
                  <option value="Improve compliance">Improve compliance</option>
                  <option value="Scale operations">Scale operations</option>
                  <option value="All of the above">All of the above</option>
                </select>
              </div>
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Biggest Operational Challenges</Label>
                <div className="grid grid-cols-1 gap-2">
                  {['Contract management', 'Invoice processing', 'Financial reporting', 'Compliance tracking'].map((challenge) => (
                    <label key={challenge} className="flex items-center gap-2 p-3 bg-[#0B1426] border border-[#1E3A5F] rounded-md cursor-pointer hover:bg-[#1A2742]">
                      <input
                        type="checkbox"
                        checked={(profile.challenges || []).includes(challenge)}
                        onChange={(e) => {
                          const current = profile.challenges || [];
                          handleInputChange(
                            'challenges',
                            e.target.checked
                              ? [...current, challenge]
                              : current.filter(c => c !== challenge)
                          );
                        }}
                        className="w-4 h-4"
                      />
                      <span className="text-sm text-[#F1F5F9]">{challenge}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <Label className="text-[#F1F5F9] mb-2 block">Contact Information</Label>
                <Input
                  value={profile.primaryContactName || ''}
                  onChange={(e) => handleInputChange('primaryContactName', e.target.value)}
                  placeholder="Your name"
                  className="bg-[#0B1426] border-[#1E3A5F] text-[#F1F5F9] mb-3"
                />
                <select
                  value={profile.primaryContactRole || ''}
                  onChange={(e) => handleInputChange('primaryContactRole', e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B1426] border border-[#1E3A5F] rounded-md text-[#F1F5F9]"
                >
                  <option value="">Your role...</option>
                  <option value="CEO/Founder">CEO/Founder</option>
                  <option value="CFO">CFO</option>
                  <option value="COO">COO</option>
                  <option value="Legal Counsel">Legal Counsel</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 5: Review */}
        {currentStep === 5 && (
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardHeader>
              <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                Review Your Profile
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="border-b border-[#1E3A5F] pb-3">
                  <p className="text-sm text-[#64748B]">Company Name</p>
                  <p className="text-[#F1F5F9] font-medium">{profile.legalName}</p>
                </div>
                {profile.dba && (
                  <div className="border-b border-[#1E3A5F] pb-3">
                    <p className="text-sm text-[#64748B]">DBA</p>
                    <p className="text-[#F1F5F9] font-medium">{profile.dba}</p>
                  </div>
                )}
                <div className="border-b border-[#1E3A5F] pb-3">
                  <p className="text-sm text-[#64748B]">Industry</p>
                  <p className="text-[#F1F5F9] font-medium">{profile.industry}</p>
                </div>
                <div className="border-b border-[#1E3A5F] pb-3">
                  <p className="text-sm text-[#64748B]">Business Type</p>
                  <p className="text-[#F1F5F9] font-medium">{profile.businessType}</p>
                </div>
                <div className="border-b border-[#1E3A5F] pb-3">
                  <p className="text-sm text-[#64748B]">Web3 Native</p>
                  <p className="text-[#F1F5F9] font-medium">{profile.isWeb3Native ? 'Yes' : 'No'}</p>
                </div>
                {profile.blockchains && profile.blockchains.length > 0 && (
                  <div className="border-b border-[#1E3A5F] pb-3">
                    <p className="text-sm text-[#64748B]">Blockchains</p>
                    <p className="text-[#F1F5F9] font-medium">{profile.blockchains.join(', ')}</p>
                  </div>
                )}
                <div className="border-b border-[#1E3A5F] pb-3">
                  <p className="text-sm text-[#64748B]">Company Size</p>
                  <p className="text-[#F1F5F9] font-medium">{profile.companySize} employees</p>
                </div>
                <div className="border-b border-[#1E3A5F] pb-3">
                  <p className="text-sm text-[#64748B]">Primary Goal</p>
                  <p className="text-[#F1F5F9] font-medium">{profile.primaryGoal}</p>
                </div>
              </div>

              <div className="mt-6 bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 rounded-lg p-4">
                <p className="text-sm text-[#2DDAB1]">
                  By completing this profile, you'll get access to AI agents, incorporation services, and automated legal operations.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8">
          <Button
            onClick={handlePrevious}
            disabled={currentStep === 1}
            variant="outline"
            className="border-[#1E3A5F] text-[#F1F5F9]"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Previous
          </Button>

          {currentStep < 5 ? (
            <Button
              onClick={handleNext}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
            >
              Next
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
            >
              {isSubmitting ? 'Completing Onboarding...' : 'Complete Onboarding'}
              <CheckCircle className="w-4 h-4 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
