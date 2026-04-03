'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, Link as LinkIcon, Building2, CheckCircle, Copy, Send, ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { partnersService } from '@/lib/api/partners';

interface InvitationResult {
  partnerId: string;  // externalId of the created partner
  invitationLink: string;
  companyName: string;
  contactEmail: string;
}

export default function CreatePartnerPage() {
  const router = useRouter();
  const [step, setStep] = useState<'create' | 'invitation'>('create');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    companyName: '',
    contactEmail: '',
  });
  const [invitation, setInvitation] = useState<InvitationResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleInputChange = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value });
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      // Create the partner record in the database
      const partner = await partnersService.createPartner({
        legalName: formData.companyName,
        primaryContactEmail: formData.contactEmail,
        profileCompletionMethod: 'manual',
        isWeb3Native: false,
        hasSmartContracts: false,
      });

      const invitationLink = `${window.location.origin}/invite/${partner.externalId}`;

      setInvitation({
        partnerId: partner.externalId,
        invitationLink,
        companyName: partner.legalName || formData.companyName,
        contactEmail: partner.primaryContactEmail || formData.contactEmail,
      });
      setStep('invitation');
    } catch (err: any) {
      console.error('Error creating partner:', err);
      setError(err?.message || 'Failed to create partner. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    if (invitation) {
      navigator.clipboard.writeText(invitation.invitationLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleSendEmail = async () => {
    if (!invitation) return;

    setIsSubmitting(true);
    setError(null);
    try {
      // Send the real invitation email
      await partnersService.sendInvitation(
        invitation.partnerId,
        invitation.contactEmail,
        invitation.companyName,
      );
      setEmailSent(true);

      setTimeout(() => {
        router.push('/dashboard/partners');
      }, 2000);
    } catch (err: any) {
      console.error('Error sending invitation email:', err);
      setError(err?.message || 'Failed to send email. Copy the link and share it manually.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackToPartners = () => {
    router.push('/dashboard/partners');
  };

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={handleBackToPartners}
            className="text-[#94A3B8] hover:text-[#F1F5F9] mb-4 flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Partners
          </button>
          <h1 className="text-3xl font-bold text-[#F1F5F9] mb-2">
            {step === 'create' ? 'Invite New Partner' : 'Invitation Created'}
          </h1>
          <p className="text-[#94A3B8]">
            {step === 'create'
              ? 'Send an invitation link for a company to join your partner network'
              : 'Share this link with your partner to get them started'
            }
          </p>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-4 bg-red-500/10 border border-red-500/30 rounded-lg p-4">
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {/* Create Partner Form */}
        {step === 'create' && (
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardHeader>
              <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#2DDAB1]" />
                Partner Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePartner} className="space-y-6">
                <div>
                  <Label htmlFor="companyName" className="text-[#F1F5F9] mb-2 block">
                    Company Name <span className="text-red-400">*</span>
                  </Label>
                  <Input
                    id="companyName"
                    type="text"
                    placeholder="Acme Corporation"
                    value={formData.companyName}
                    onChange={(e) => handleInputChange('companyName', e.target.value)}
                    required
                    className="bg-[#0B1426] border-[#1E3A5F] text-[#F1F5F9] placeholder:text-[#64748B]"
                  />
                  <p className="text-xs text-[#64748B] mt-1">
                    The legal name or doing-business-as name of the company
                  </p>
                </div>

                <div>
                  <Label htmlFor="contactEmail" className="text-[#F1F5F9] mb-2 block">
                    Contact Email <span className="text-red-400">*</span>
                  </Label>
                  <Input
                    id="contactEmail"
                    type="email"
                    placeholder="founder@acme.com"
                    value={formData.contactEmail}
                    onChange={(e) => handleInputChange('contactEmail', e.target.value)}
                    required
                    className="bg-[#0B1426] border-[#1E3A5F] text-[#F1F5F9] placeholder:text-[#64748B]"
                  />
                  <p className="text-xs text-[#64748B] mt-1">
                    Primary contact who will receive the invitation and complete the onboarding
                  </p>
                </div>

                <div className="pt-4 border-t border-[#1E3A5F]">
                  <div className="bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 rounded-lg p-4 mb-6">
                    <h3 className="text-sm font-medium text-[#2DDAB1] mb-2">
                      What happens next?
                    </h3>
                    <ul className="text-sm text-[#94A3B8] space-y-1">
                      <li>• Partner is added to your network immediately</li>
                      <li>• They receive an invitation link via email</li>
                      <li>• They sign up and complete their company profile</li>
                      <li>• You can track their progress in your partner dashboard</li>
                    </ul>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting || !formData.companyName || !formData.contactEmail}
                    className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                  >
                    {isSubmitting ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Adding Partner...</>
                    ) : (
                      'Add Partner & Create Invitation'
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Invitation Created */}
        {step === 'invitation' && invitation && (
          <div className="space-y-6">
            {/* Success Message */}
            <Card className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border-green-500/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <CheckCircle className="w-6 h-6 text-green-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[#F1F5F9] mb-1">
                      Partner Added Successfully!
                    </h3>
                    <p className="text-sm text-[#94A3B8]">
                      <span className="text-[#2DDAB1] font-medium">{invitation.companyName}</span> has been added to your partner network. Send them an invitation to get started.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Invitation Link */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                  <LinkIcon className="w-5 h-5 text-[#2DDAB1]" />
                  Invitation Link
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-4">
                    <code className="text-sm text-[#2DDAB1] break-all flex-1">
                      {invitation.invitationLink}
                    </code>
                    <Button
                      onClick={handleCopyLink}
                      variant="outline"
                      size="sm"
                      className="border-[#1E3A5F] text-[#F1F5F9] hover:bg-[#1E3A5F] flex-shrink-0"
                    >
                      {copiedLink ? (
                        <>
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 mr-2" />
                          Copy Link
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <p className="text-sm text-[#64748B]">
                  Share this link with your partner. They&apos;ll use it to sign up and complete their company profile.
                </p>
              </CardContent>
            </Card>

            {/* Send via Email */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                  <Mail className="w-5 h-5 text-[#2DDAB1]" />
                  Send Invitation via Email
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-[#F1F5F9]">
                        {invitation.contactEmail}
                      </p>
                      <p className="text-xs text-[#64748B] mt-1">
                        An email will be sent with the invitation link and instructions
                      </p>
                    </div>
                  </div>
                </div>

                {emailSent ? (
                  <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                    <p className="text-sm text-green-400">
                      Invitation email sent successfully! Redirecting to partners...
                    </p>
                  </div>
                ) : (
                  <Button
                    onClick={handleSendEmail}
                    disabled={isSubmitting}
                    className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                  >
                    {isSubmitting ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending Email...</>
                    ) : (
                      <><Send className="w-4 h-4 mr-2" /> Send Invitation Email</>
                    )}
                  </Button>
                )}

                <Button
                  onClick={handleBackToPartners}
                  variant="outline"
                  className="w-full border-[#1E3A5F] text-[#F1F5F9] hover:bg-[#1E3A5F]"
                  disabled={isSubmitting}
                >
                  Done - Back to Partners
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
