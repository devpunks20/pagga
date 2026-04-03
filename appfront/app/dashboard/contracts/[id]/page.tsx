'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft, Edit, Send, Loader2, CheckCircle,
  AlertCircle, FileText, Users, Clock, Copy, Download,
  RefreshCw, Wand2, MessageSquare, Trash2, X, Eye, Share2, FileCheck
} from 'lucide-react';
import { contractsService } from '@/lib/api/contracts';
import type { Contract } from '@/types/api';
import { useToast } from '@/components/ui/toast';

export default function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const contractId = resolvedParams.id;
  const router = useRouter();
  const { showToast } = useToast();

  const [contract, setContract] = useState<Contract | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<Array<{ id: string; text: string; clause: string; applied: boolean }>>([]);
  const [showAiPanel, setShowAiPanel] = useState(true);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [contentRef, setContentRef] = useState<HTMLTextAreaElement | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    loadContract();
  }, [contractId]);

  const loadContract = async () => {
    try {
      setIsLoading(true);
      const data = await contractsService.getContractById(contractId);
      setContract(data);

      // Initialize edited content with contract content or a default template
      if (data.content) {
        setEditedContent(data.content);
      } else {
        // Generate default content from parameters
        const defaultContent = generateDefaultContent(data);
        setEditedContent(defaultContent);

        // Auto-save the default content to the backend
        try {
          await contractsService.updateContract(data.externalId, {
            content: defaultContent,
          });
        } catch (saveErr) {
          console.warn('Failed to auto-save default content:', saveErr);
        }
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to load contract';
      showToast(`Error: ${msg}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const generateDefaultContent = (contract: Contract): string => {
    const contractName = contract.contractKey || contract.title || 'Untitled Agreement';
    const createdDate = new Date(contract.createdAt || Date.now()).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    return `# ${contractName}

**Date:** ${createdDate}
**Status:** ${contract.status}

## Parties

[Party information will be populated here]

${contract.parties && contract.parties.length > 0
  ? contract.parties.map((party, idx) => `${idx + 1}. **${party.name}** (${party.email || 'No email'})`).join('\n')
  : '_No parties specified yet_'
}

## Terms and Conditions

This agreement is created on ${createdDate} between the parties listed above.

### 1. Scope of Agreement

[Define the scope and purpose of this agreement]

### 2. Obligations

**Party A shall:**
- [Obligation 1]
- [Obligation 2]

**Party B shall:**
- [Obligation 1]
- [Obligation 2]

### 3. Payment Terms

[Specify payment terms, schedules, and methods]

### 4. Term and Termination

This agreement shall commence on the date first written above and continue for [duration].

### 5. Confidentiality

[Define confidentiality obligations]

### 6. Governing Law

This agreement shall be governed by and construed in accordance with the laws of [jurisdiction].

---

**Note:** This is a draft contract. Please review carefully and consult with legal counsel before signing.
`;
  };

  const handleGenerateAiSuggestions = async () => {
    setIsGeneratingSuggestions(true);
    setShowAiPanel(true);

    // Simulate AI agent analyzing the contract
    // TODO: Replace with actual AI agent API call
    setTimeout(() => {
      const suggestions = [
        {
          id: 'force-majeure',
          text: 'Add a "Force Majeure" clause to protect both parties from unforeseeable circumstances',
          clause: `

### 7. Force Majeure

Neither party shall be liable for any failure or delay in performing their obligations under this Agreement where such failure or delay results from Force Majeure events. Force Majeure events include, but are not limited to:

- Acts of God (earthquakes, floods, storms, etc.)
- War, terrorism, or civil unrest
- Government actions or restrictions
- Pandemics or epidemics
- Strikes or labor disputes
- Failure of utilities or telecommunications

The affected party must notify the other party within 7 days of the Force Majeure event and make reasonable efforts to mitigate its effects.`,
          applied: false,
        },
        {
          id: 'deliverables',
          text: 'Include specific deliverables and acceptance criteria in the Scope section',
          clause: `

### 1.1 Deliverables and Acceptance Criteria

The following deliverables shall be provided under this Agreement:

1. **[Deliverable Name]**
   - Description: [Details]
   - Due Date: [Date]
   - Acceptance Criteria: [Specific criteria]

2. **[Deliverable Name]**
   - Description: [Details]
   - Due Date: [Date]
   - Acceptance Criteria: [Specific criteria]

All deliverables must be approved in writing within 5 business days. If no feedback is provided within this period, the deliverable shall be deemed accepted.`,
          applied: false,
        },
        {
          id: 'ip-rights',
          text: 'Specify intellectual property ownership rights for any work product created',
          clause: `

### 8. Intellectual Property Rights

**Ownership:** All intellectual property created, developed, or delivered under this Agreement shall be owned by [Party Name].

**License:** The other party is granted a [exclusive/non-exclusive] license to use the intellectual property for [specified purposes].

**Pre-existing IP:** Each party retains ownership of any intellectual property that existed prior to this Agreement.

**Moral Rights:** To the extent permitted by law, the creating party waives all moral rights in the work product.`,
          applied: false,
        },
        {
          id: 'dispute-resolution',
          text: 'Add a dispute resolution clause (e.g., arbitration or mediation)',
          clause: `

### 9. Dispute Resolution

**Negotiation:** The parties agree to first attempt to resolve any dispute through good faith negotiations.

**Mediation:** If negotiation fails within 30 days, the parties shall engage in mediation with a mutually agreed mediator.

**Arbitration:** If mediation fails, disputes shall be resolved through binding arbitration under the rules of [Arbitration Body].

**Jurisdiction:** Any legal proceedings shall be conducted in [Jurisdiction].`,
          applied: false,
        },
        {
          id: 'milestones',
          text: 'Define clear milestones and deadlines for key deliverables',
          clause: `

### 2.1 Project Milestones

| Milestone | Description | Due Date | Payment Trigger |
|-----------|-------------|----------|-----------------|
| Milestone 1 | [Description] | [Date] | [Amount/Percentage] |
| Milestone 2 | [Description] | [Date] | [Amount/Percentage] |
| Milestone 3 | [Description] | [Date] | [Amount/Percentage] |

Late completion of milestones may result in [penalties/adjustments] as specified in Section 3.`,
          applied: false,
        },
        {
          id: 'late-payment',
          text: 'Include late payment penalties and interest rates',
          clause: `

### 3.1 Late Payment Terms

**Payment Due:** Invoices are due within [number] days of receipt.

**Late Fee:** Payments received after the due date shall incur a late fee of [X]% of the outstanding amount.

**Interest:** Outstanding balances shall accrue interest at a rate of [X]% per month (or the maximum rate permitted by law, whichever is lower).

**Suspension of Services:** [Party] reserves the right to suspend services if payment is more than [number] days overdue.`,
          applied: false,
        },
        {
          id: 'data-protection',
          text: 'Add data protection and GDPR compliance clauses if applicable',
          clause: `

### 10. Data Protection and Privacy

**Compliance:** Both parties shall comply with all applicable data protection laws, including GDPR where applicable.

**Data Processing:** Personal data shall be processed only for the purposes specified in this Agreement.

**Security:** Each party shall implement appropriate technical and organizational measures to protect personal data.

**Data Breach:** Any data breach must be reported to the other party within 72 hours of discovery.

**Rights:** Data subjects' rights (access, rectification, erasure, etc.) shall be honored in accordance with applicable law.`,
          applied: false,
        },
        {
          id: 'notice-requirements',
          text: 'Specify notice requirements and communication procedures',
          clause: `

### 11. Notices and Communications

**Method:** All notices under this Agreement shall be in writing and delivered via:
- Email to the addresses specified below
- Registered mail
- Hand delivery with receipt

**Contact Information:**
- Party A: [Email/Address]
- Party B: [Email/Address]

**Effective Date:** Notices shall be deemed received:
- Email: Upon confirmation of delivery
- Mail: 5 business days after posting
- Hand delivery: Upon receipt

**Changes:** Either party may update their contact information by providing written notice.`,
          applied: false,
        },
      ];

      setAiSuggestions(suggestions);
      setIsGeneratingSuggestions(false);
      showToast('AI legal suggestions generated!', 'success');
    }, 2000);
  };

  const handleApplySuggestion = async (suggestionId: string) => {
    const suggestion = aiSuggestions.find(s => s.id === suggestionId);
    if (!suggestion || suggestion.applied) return;

    // Enable edit mode if not already enabled
    if (!isEditing) {
      setIsEditing(true);
      await new Promise(resolve => setTimeout(resolve, 100)); // Wait for edit mode transition
    }

    setApplyingId(suggestionId);

    // Smooth animation delay
    setTimeout(async () => {
      // Insert the clause into the document
      const newContent = editedContent + '\n' + suggestion.clause;
      setEditedContent(newContent);

      // Mark suggestion as applied
      setAiSuggestions(prev =>
        prev.map(s => s.id === suggestionId ? { ...s, applied: true } : s)
      );

      // Auto-save the content to backend immediately
      try {
        if (contract) {
          await contractsService.updateContract(contract.externalId, {
            content: newContent,
          });
        }
      } catch (err) {
        console.error('Failed to auto-save AI suggestion:', err);
        showToast('Applied suggestion but failed to save. Please save manually.', 'error');
      }

      // Scroll to bottom smoothly to show new content
      setTimeout(() => {
        if (contentRef) {
          contentRef.scrollTo({
            top: contentRef.scrollHeight,
            behavior: 'smooth'
          });
        }
      }, 100);

      setApplyingId(null);
      showToast(`✅ ${suggestion.text.split(' ').slice(0, 4).join(' ')}... added and saved`, 'success');
    }, 600);
  };

  const handleSaveContent = async () => {
    if (!contract) return;

    setIsSaving(true);
    try {
      await contractsService.updateContract(contract.externalId, {
        content: editedContent,
      });
      showToast('Contract updated successfully!', 'success');
      setIsEditing(false);
      loadContract(); // Reload to get updated data
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to save contract';
      showToast(`Error: ${msg}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendForSignature = async () => {
    if (!contract) return;

    try {
      // Step 1: Get stored parties from parameters (if created without parties)
      const storedParties = contract.parameters?.stored_parties;
      const counterpartyEmail = contract.parameters?.counterparty_email;

      // Step 2: Build parties array
      let parties: any[] = contract.parties || [];

      // If no parties exist yet, create from stored data
      if (parties.length === 0) {
        if (storedParties) {
          // Parse stored parties from legal create page
          const parsedParties = JSON.parse(storedParties);
          parties = parsedParties.map((party: any, index: number) => ({
            partyId: party.email,
            roleName: party.role,
            role: index,
            type: party.role === 'COMPANY' ? 'company' : 'individual',
            parameters: {
              name: party.name,
              email: party.email,
              entity_name: party.entity_name,
              signature_order: party.signature_order,
              is_required: party.is_required,
            },
          }));
        } else if (counterpartyEmail) {
          // Create from simple contract create page
          parties = [{
            partyId: counterpartyEmail,
            roleName: 'COUNTERPARTY',
            parameters: {
              name: contract.parameters?.counterparty_name || 'Counterparty',
              email: counterpartyEmail,
            },
          }];
        }
      }

      // Step 3: Update contract with parties (this adds them to the contract but doesn't send emails yet)
      if (parties.length > 0) {
        await contractsService.updateContract(contract.externalId, {
          parties,
        });
      }

      // Step 4: Update status to PENDING_SIGNATURE
      await contractsService.updateContractStatus(contract.externalId, {
        status: 'PENDING_SIGNATURE',
      });

      // Step 5: NOW send signature request emails (this is the only time emails are sent!)
      await contractsService.requestSignatures(contract.externalId);

      showToast('Contract sent for signature!', 'success');
      loadContract();
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to send contract';
      showToast(`Error: ${msg}`, 'error');
    }
  };

  const handleDeleteContract = async () => {
    if (!contract) return;

    setIsDeleting(true);
    try {
      await contractsService.deleteContract(contract.externalId);
      showToast('Contract deleted successfully', 'success');

      // Redirect to contracts list after short delay
      setTimeout(() => {
        router.push('/dashboard/contracts');
      }, 1000);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to delete contract';
      showToast(`Error: ${msg}`, 'error');
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 text-[#2DDAB1] animate-spin" />
          <p className="text-sm text-[#94A3B8]">Loading contract...</p>
        </div>
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg text-red-400 mb-4">Contract not found</p>
          <Button onClick={() => router.push('/dashboard/contracts')}>
            Back to Contracts
          </Button>
        </div>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    DRAFT: 'bg-gray-500/10 text-gray-400 border-gray-500/30',
    PENDING_SIGNATURE: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    READY_FOR_SIGN: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    PARTIALLY_SIGNED: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    SIGNED: 'bg-green-500/10 text-green-400 border-green-500/30',
    EXECUTED: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  };

  // Normalize status for display
  const displayStatus = (status: string): string => {
    if (status === 'PARTIALLY_SIGNED' || status === 'READY_FOR_SIGN') return 'PENDING SIGNATURE';
    return status.replace(/_/g, ' ');
  };

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => router.push('/dashboard/contracts')}
            className="text-[#94A3B8] hover:text-[#F1F5F9] mb-4 flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Contracts
          </button>

          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-[#F1F5F9]">
                  {contract.contractKey || contract.title || 'Untitled Contract'}
                </h1>
                <Badge variant="outline" className={statusColors[contract.status] || statusColors.DRAFT}>
                  {displayStatus(contract.status)}
                </Badge>
              </div>
              <div className="flex items-center gap-4 text-sm text-[#64748B]">
                {contract.contract_type && (
                  <span className="flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    {contract.contract_type}
                  </span>
                )}
                {contract.createdAt && (
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Created {new Date(contract.createdAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              {contract.status === 'DRAFT' && (
                <>
                  {/* Preview Document Button */}
                  <Button
                    variant="outline"
                    className="border-purple-500/40 text-purple-400 hover:bg-purple-500/10"
                    onClick={() => setShowPreview(true)}
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    Preview Document
                  </Button>

                  {/* Export PDF Button */}
                  <Button
                    variant="outline"
                    className="border-green-500/40 text-green-400 hover:bg-green-500/10"
                    onClick={() => router.push(`/dashboard/legal/contracts/${contract.externalId}`)}
                  >
                    <FileCheck className="w-4 h-4 mr-2" />
                    View Signature Ready
                  </Button>

                  {/* Edit Button */}
                  <Button
                    variant="outline"
                    className="border-[#1E3A5F] text-[#F1F5F9]"
                    onClick={() => setIsEditing(!isEditing)}
                  >
                    <Edit className="w-4 h-4 mr-2" />
                    {isEditing ? 'Cancel Edit' : 'Edit'}
                  </Button>

                  {/* Send for Signature Button */}
                  <Button
                    className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white"
                    onClick={handleSendForSignature}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    Send for Signature
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Contract Content */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-[#F1F5F9]">Contract Content</CardTitle>
                {isEditing && (
                  <Button
                    size="sm"
                    onClick={handleSaveContent}
                    disabled={isSaving}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                    Save Changes
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {isEditing ? (
                  <div className="relative">
                    <textarea
                      ref={setContentRef}
                      value={editedContent}
                      onChange={(e) => setEditedContent(e.target.value)}
                      className="w-full h-[600px] bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4 text-[#F1F5F9] text-sm font-mono placeholder:text-[#475569] focus:outline-none focus:border-blue-500/60 resize-none scroll-smooth transition-all duration-300"
                      placeholder="Enter contract content..."
                      style={{ scrollBehavior: 'smooth' }}
                    />
                  </div>
                ) : (
                  <div className="prose prose-invert max-w-none">
                    <div className="relative">
                      <pre className="whitespace-pre-wrap text-sm text-[#E2E8F0] bg-[#0B1426] p-4 rounded-xl border border-[#1E3A5F] font-sans leading-relaxed max-h-[600px] overflow-y-auto scroll-smooth">
                        {editedContent || 'No content available. Click Edit to add content.'}
                      </pre>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Floating notification for AI suggestions being applied */}
          {applyingId && (
            <div className="fixed top-24 right-8 z-[100] flex items-center gap-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white px-5 py-3 rounded-2xl shadow-2xl animate-in fade-in slide-in-from-top-4 duration-500 border border-purple-400/30">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <div>
                <p className="text-sm font-semibold">Adding AI Suggestion</p>
                <p className="text-xs text-white/80">Updating contract with legal clause...</p>
              </div>
              <img src="/logo-white.png" alt="Pagga" className="w-5 h-5 object-contain animate-pulse" />
            </div>
          )}

          {/* Sidebar */}
          <div className="space-y-6">
            {/* AI Legal Agent */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                  <img src="/logo-white.png" alt="Pagga" className="w-5 h-5 object-contain" />
                  AI Legal Assistant
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-[#64748B]">
                  Get AI-powered suggestions to improve your contract
                </p>

                <Button
                  variant="outline"
                  className="w-full border-purple-500/40 text-purple-400 hover:bg-purple-500/10"
                  onClick={handleGenerateAiSuggestions}
                  disabled={isGeneratingSuggestions}
                >
                  {isGeneratingSuggestions ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing...</>
                  ) : (
                    <><Wand2 className="w-4 h-4 mr-2" /> Generate Suggestions</>
                  )}
                </Button>

                {aiSuggestions.length > 0 && (
                  <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs text-[#64748B] uppercase tracking-wide font-medium">
                        Suggestions ({aiSuggestions.filter(s => !s.applied).length} pending)
                      </p>
                      {aiSuggestions.some(s => s.applied) && (
                        <Badge className="bg-green-500/10 text-green-400 border-green-500/30 text-xs">
                          {aiSuggestions.filter(s => s.applied).length} applied
                        </Badge>
                      )}
                    </div>
                    {aiSuggestions.map((suggestion) => (
                      <button
                        key={suggestion.id}
                        onClick={() => handleApplySuggestion(suggestion.id)}
                        disabled={suggestion.applied || applyingId === suggestion.id}
                        className={`w-full p-3 rounded-xl text-sm text-left transition-all duration-300 ${
                          suggestion.applied
                            ? 'bg-green-500/5 border border-green-500/30 opacity-60'
                            : applyingId === suggestion.id
                            ? 'bg-purple-500/20 border border-purple-500/60 scale-[1.02]'
                            : 'bg-[#0B1426] border border-purple-500/20 hover:border-purple-500/60 hover:bg-purple-500/5 hover:scale-[1.01] active:scale-[0.99]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {suggestion.applied ? (
                            <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                          ) : applyingId === suggestion.id ? (
                            <Loader2 className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5 animate-spin" />
                          ) : (
                            <img src="/logo-white.png" alt="Pagga" className="w-4 h-4 object-contain flex-shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm leading-relaxed ${
                              suggestion.applied ? 'text-green-400/80' : 'text-[#E2E8F0]'
                            }`}>
                              {suggestion.text}
                            </p>
                            {suggestion.applied && (
                              <p className="text-xs text-green-400/60 mt-1">
                                ✓ Added to contract
                              </p>
                            )}
                            {!suggestion.applied && applyingId !== suggestion.id && (
                              <p className="text-xs text-purple-400/60 mt-1">
                                Click to add →
                              </p>
                            )}
                            {applyingId === suggestion.id && (
                              <p className="text-xs text-purple-400 mt-1 animate-pulse">
                                Adding to contract...
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Parties */}
            {contract.parties && contract.parties.length > 0 && (
              <Card className="bg-[#111B2E] border-[#1E3A5F]">
                <CardHeader>
                  <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#2DDAB1]" />
                    Parties
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {contract.parties.map((party, idx) => {
                    const partyParams = (party as any).parameters || {};
                    const partyName = partyParams.name || party.name || (party as any).partyId || 'Unknown';
                    const partyEmail = partyParams.email || party.email || (party as any).partyId;
                    const partyRole = party.role || (party as any).roleName;

                    return (
                      <div key={idx} className="p-3 bg-[#0B1426] rounded-xl border border-[#1E3A5F]">
                        <p className="text-sm font-medium text-[#F1F5F9]">{partyName}</p>
                        {partyEmail && (
                          <p className="text-xs text-[#64748B]">{partyEmail}</p>
                        )}
                        {partyRole && (
                          <Badge className="mt-2 bg-blue-500/10 text-blue-400 border-blue-500/30 text-xs">
                            {typeof partyRole === 'string' ? partyRole : ''}
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Actions */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9]">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {/* Preview Document */}
                <Button
                  variant="outline"
                  className="w-full border-purple-500/30 text-purple-400 hover:bg-purple-500/10 hover:border-purple-500/60 justify-start"
                  onClick={() => setShowPreview(true)}
                >
                  <Eye className="w-4 h-4 mr-2" />
                  Preview Document
                </Button>

                {/* View Signature Ready */}
                <Button
                  variant="outline"
                  className="w-full border-green-500/30 text-green-400 hover:bg-green-500/10 hover:border-green-500/60 justify-start"
                  onClick={() => router.push(`/dashboard/legal/contracts/${contract.externalId}`)}
                >
                  <FileCheck className="w-4 h-4 mr-2" />
                  View Signature Ready
                </Button>

                {/* Export as PDF */}
                <Button
                  variant="outline"
                  className="w-full border-blue-500/30 text-blue-400 hover:bg-blue-500/10 hover:border-blue-500/60 justify-start"
                  onClick={() => {
                    showToast('PDF export feature coming soon!', 'info');
                  }}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export as PDF
                </Button>

                {/* Share Preview Link */}
                <Button
                  variant="outline"
                  className="w-full border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10 hover:border-cyan-500/60 justify-start"
                  onClick={() => {
                    const previewUrl = `${window.location.origin}/dashboard/legal/contracts/${contract.externalId}`;
                    navigator.clipboard.writeText(previewUrl);
                    showToast('Preview link copied to clipboard!', 'success');
                  }}
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  Share Preview Link
                </Button>

                <div className="border-t border-[#1E3A5F] my-3"></div>

                {/* Duplicate Contract */}
                <Button
                  variant="outline"
                  className="w-full border-[#1E3A5F] text-[#F1F5F9] justify-start"
                  onClick={() => {
                    showToast('Duplicate feature coming soon!', 'info');
                  }}
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Duplicate Contract
                </Button>

                {/* Reload Contract */}
                <Button
                  variant="outline"
                  className="w-full border-[#1E3A5F] text-[#F1F5F9] justify-start"
                  onClick={loadContract}
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Reload Contract
                </Button>

                {/* Delete button - only for draft contracts */}
                {contract.status === 'DRAFT' && (
                  <>
                    <div className="border-t border-[#1E3A5F] my-3"></div>
                    <Button
                      variant="outline"
                      className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/60 justify-start"
                      onClick={() => setShowDeleteConfirm(true)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Contract
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] animate-in fade-in duration-200">
            <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
                  <AlertCircle className="w-6 h-6 text-red-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-[#F1F5F9] mb-2">
                    Delete Contract?
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    Are you sure you want to delete <strong className="text-[#F1F5F9]">"{contract?.contractKey || 'this contract'}"</strong>? This action cannot be undone.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button
                  variant="outline"
                  className="flex-1 border-[#1E3A5F] text-[#F1F5F9]"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
                <button
                  onClick={handleDeleteContract}
                  disabled={isDeleting}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white rounded-xl py-2.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      Delete Contract
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Preview Document Modal - Professional DocuSign-style View */}
        {showPreview && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[200] p-4 animate-in fade-in duration-200 overflow-y-auto">
            <div className="bg-[#0B1426] rounded-2xl max-w-5xl w-full my-8 shadow-2xl border border-[#1E3A5F] animate-in zoom-in-95 duration-200">
              {/* Modal Header */}
              <div className="flex items-center justify-between p-6 border-b border-[#1E3A5F]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl flex items-center justify-center">
                    <Eye className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#F1F5F9]">Document Preview</h2>
                    <p className="text-sm text-[#64748B]">Professional signature-ready view</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPreview(false)}
                  className="w-10 h-10 rounded-xl bg-[#1E3A5F] hover:bg-[#2A4A6F] text-[#F1F5F9] flex items-center justify-center transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Document Preview Content */}
              <div className="p-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                <div className="bg-white rounded-sm shadow-lg border border-gray-300 relative overflow-hidden">
                  {/* Pagga Watermark - only visible online, not in PDF export */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10" style={{ transform: 'rotate(-45deg)' }}>
                    <div className="text-[120px] font-bold text-gray-200 opacity-10 select-none tracking-widest" style={{ fontFamily: 'Arial, sans-serif' }}>
                      PAGGA
                    </div>
                  </div>

                  {/* Document page with proper margins like a real legal document */}
                  <div className="py-16 px-20 min-h-[1100px] relative z-20" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
                    {editedContent.split('\n').map((line, idx) => {
                      // Main title
                      if (line.startsWith('# ')) {
                        return (
                          <div key={idx}>
                            <h1 className="text-2xl font-bold mb-2 text-gray-900 text-center uppercase tracking-wide">
                              {line.substring(2)}
                            </h1>
                            <div className="border-b-4 border-double border-gray-800 my-6" />
                          </div>
                        );
                      }
                      // Section headers (e.g., PARTIES, TERMS AND CONDITIONS)
                      else if (line.startsWith('## ')) {
                        return (
                          <h2 key={idx} className="text-base font-bold mb-4 mt-10 text-gray-900 uppercase tracking-widest text-center">
                            {line.substring(3)}
                          </h2>
                        );
                      }
                      // Subsection headers (e.g., 1. Scope of Agreement)
                      else if (line.startsWith('### ')) {
                        return (
                          <h3 key={idx} className="text-base font-bold mb-3 mt-8 text-gray-900 underline decoration-1 underline-offset-4">
                            {line.substring(4)}
                          </h3>
                        );
                      }
                      // Regular paragraphs with justified text
                      else {
                        return (
                          <p key={idx} className="text-gray-800 leading-loose my-2 text-[14px] text-justify indent-0">
                            {line}
                          </p>
                        );
                      }
                    })}

                    {/* Document footer with signature lines */}
                    <div className="mt-20 pt-10 border-t border-gray-300">
                      <div className="grid grid-cols-2 gap-16">
                        {/* Signature block for each party */}
                        {contract.parties && contract.parties.map((party, idx) => {
                          const partyParams = (party as any).parameters || {};
                          const partyName = partyParams.name || party.name || 'Unknown';
                          const partyEmail = partyParams.email || party.email;

                          return (
                            <div key={idx} className="space-y-4">
                              <div className="border-b-2 border-gray-900 pb-2 min-h-[60px]">
                                {/* Signature would appear here */}
                              </div>
                              <div className="text-sm text-gray-700">
                                <p className="font-semibold uppercase tracking-wide mb-1">Signature</p>
                                <p className="font-bold text-gray-900">{partyName}</p>
                                {partyEmail && <p className="text-gray-600">{partyEmail}</p>}
                              </div>

                              <div className="pt-4">
                                <div className="border-b-2 border-gray-900 pb-2 min-h-[40px]">
                                  {/* Date would appear here */}
                                </div>
                                <p className="text-sm font-semibold uppercase tracking-wide text-gray-700 mt-1">Date</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Page footer */}
                    <div className="mt-16 pt-8 border-t border-gray-200 text-center">
                      <p className="text-xs text-gray-500 italic">
                        This document is a legally binding agreement. Please review carefully before signing.
                      </p>
                      <p className="text-xs text-gray-400 mt-2">
                        Document ID: {contractId.slice(0, 8).toUpperCase()} • Generated: {new Date(contract.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="flex items-center justify-between p-6 border-t border-[#1E3A5F]">
                <p className="text-sm text-[#64748B]">
                  This is how your document will appear when sent for signature
                </p>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="border-[#1E3A5F] text-[#F1F5F9]"
                    onClick={() => setShowPreview(false)}
                  >
                    Close Preview
                  </Button>
                  <Button
                    className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white"
                    onClick={() => {
                      setShowPreview(false);
                      handleSendForSignature();
                    }}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    Send for Signature
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
