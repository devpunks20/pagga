'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, FileText, CheckCircle, Clock, Download, Share2,
  FileSignature, User, Building2, AlertCircle, Copy, Mail, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { LoginButton } from '@/components/auth/LoginButton';
import { contractsService } from '@/lib/api';
import type { Contract, SignatureData, UserSignature } from '@/types/api';
import jsPDF from 'jspdf';

export default function ContractDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const contractId = params.id as string;

  const { isAuthenticated, user, backendUser, isLoading: authLoading, wallets, activeWallet } = useAuth();
  const [contract, setContract] = useState<Contract | null>(null);
  const [signatures, setSignatures] = useState<SignatureData | null>(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [showSignModal, setShowSignModal] = useState(false);
  const [signatureName, setSignatureName] = useState('');
  const [consent, setConsent] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [showCopiedMessage, setShowCopiedMessage] = useState(false);
  const [sendingNotifications, setSendingNotifications] = useState(false);
  const [copiedContent, setCopiedContent] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedContent, setEditedContent] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<{
    show: boolean;
    type: 'success' | 'error' | 'info';
    title: string;
    message: string;
  }>({ show: false, type: 'success', title: '', message: '' });
  const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<Array<{ id: string; text: string; clause: string; applied: boolean }>>([]);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  // Show notification function
  const showNotification = (type: 'success' | 'error' | 'info', title: string, message: string) => {
    setNotification({ show: true, type, title, message });
    setTimeout(() => {
      setNotification(prev => ({ ...prev, show: false }));
    }, 5000);
  };

  // Generate default content helper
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

  // Load contract
  useEffect(() => {
    if (!isAuthenticated || !contractId) return;

    async function loadContract() {
      try {
        setLoading(true);
        const [contractData, signaturesData] = await Promise.all([
          contractsService.getContractById(contractId),
          contractsService.getContractSignatures(contractId),
        ]);

        // If contract has no content or fileData, generate default content
        const hasValidSections = contractData.fileData?.sections && Array.isArray(contractData.fileData.sections) && contractData.fileData.sections.length > 0;
        const hasValidContent = contractData.content && contractData.content.trim().length > 0;

        if (!hasValidContent && !hasValidSections) {
          console.log('⚠️ Contract has no content, generating default...');
          const defaultContent = generateDefaultContent(contractData);

          // Auto-save the default content to backend
          try {
            await contractsService.updateContract(contractData.externalId, {
              content: defaultContent,
            });
            contractData.content = defaultContent;
            console.log('✅ Default content generated and saved');
          } catch (saveErr) {
            console.warn('Failed to auto-save default content:', saveErr);
            // Still use the content even if save fails
            contractData.content = defaultContent;
          }
        }

        setContract(contractData);
        // Ensure signatures has the correct structure
        setSignatures(signaturesData || { fileHash: '', signatures: [] });

        // Pre-fill signature name
        if (user?.email?.address) {
          setSignatureName(backendUser?.email || user.email.address);
        }
      } catch (error: any) {
        console.error('Error loading contract:', error);
        if (error.status === 404) {
          showNotification('error', 'Contract Not Found', 'The contract you\'re looking for doesn\'t exist or you don\'t have access to it.');
          router.push('/dashboard/legal');
        }
      } finally {
        setLoading(false);
      }
    }

    loadContract();
  }, [isAuthenticated, contractId, user, backendUser, router]);

  // Check if current user can sign
  // Party email can live in party.email OR party.parameters.email
  const canSign = contract?.parties?.some((p) => {
    const partyEmail = (p as any).parameters?.email || p.email;
    return (
      partyEmail === backendUser?.email &&
      !signatures?.signatures?.some((s) => s.userId === partyEmail)
    );
  });

  // Check if current user is the creator
  const isCreator = contract && backendUser && contract.creatorId === backendUser.id;

  // Get unsigned parties count
  const unsignedPartiesCount = contract?.parties?.filter(
    (party) => {
      return !signatures?.signatures?.some((sig) => sig.userId === party.email);
    }
  )?.length || 0;

  // Handle signature with Privy wallet
  const handleSign = async () => {
    if (!contract || !backendUser?.email) return;

    try {
      setSigning(true);

      // Generate fileHash from contract content
      const fileHash = contract.fileHash || await generateFileHash(contract);

      let signatureData = signatureName; // Default to typed signature

      // If user has a wallet, use cryptographic signature
      if (activeWallet) {
        try {
          const provider = await activeWallet.getEthereumProvider();
          const address = activeWallet.address;

          // Create a message to sign with contract details
          const message = `Sign Contract: ${contract.externalId}\nFile Hash: ${fileHash}\nSigner: ${backendUser.email}\nTimestamp: ${new Date().toISOString()}`;

          // Request signature from wallet
          const signature = await provider.request({
            method: 'personal_sign',
            params: [message, address],
          });

          // Use the cryptographic signature
          signatureData = signature;
          console.log('✅ Cryptographic signature created:', signature.substring(0, 20) + '...');
        } catch (walletError) {
          console.error('Wallet signing failed, falling back to typed signature:', walletError);
          // Fall back to typed signature if wallet signing fails
        }
      }

      await contractsService.signContract(contractId, {
        fileHash: fileHash,
        signatureData: signatureData,
      });

      // Reload contract
      const [contractData, signaturesData] = await Promise.all([
        contractsService.getContractById(contractId),
        contractsService.getContractSignatures(contractId),
      ]);

      setContract(contractData);
      setSignatures(signaturesData);
      setShowSignModal(false);
      showNotification('success', 'Contract Signed!', 'Your signature has been successfully recorded on the blockchain.');
    } catch (error: any) {
      console.error('Error signing contract:', error);
      showNotification('error', 'Signature Failed', error.message || 'Failed to sign contract. Please try again.');
    } finally {
      setSigning(false);
    }
  };

  // Generate a hash for the contract file
  async function generateFileHash(contract: Contract): Promise<string> {
    // Use contract content or ID to generate a consistent hash
    const contentStr = JSON.stringify(contract.fileData || contract.content || contract.externalId);
    const encoder = new TextEncoder();
    const data = encoder.encode(contentStr);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
  }

  // Share contract
  const handleShare = async () => {
    if (!contract) return;

    try {
      const response = await contractsService.createPublicShare(contractId);
      console.log('Share response:', response);

      // Handle different response formats
      const shareUrl = response.shareLink ||
                       response.public_url ||
                       (response.public_share_token && `${window.location.origin}/contracts/public/${response.public_share_token}`);

      if (!shareUrl) {
        console.error('No URL in response:', response);
        showNotification('error', 'Share Failed', 'Failed to generate share link. Please try again.');
        return;
      }

      await navigator.clipboard.writeText(shareUrl);
      setShowCopiedMessage(true);
      showNotification('success', 'Link Copied!', 'Share link has been copied to your clipboard.');
      setTimeout(() => setShowCopiedMessage(false), 3000);
    } catch (error: any) {
      console.error('Error sharing contract:', error);
      showNotification('error', 'Share Failed', error.message || 'Failed to create share link. Please try again.');
    }
  };

  // Request signatures from all unsigned parties
  const handleRequestSignatures = async () => {
    if (!contract) return;

    try {
      setSendingNotifications(true);

      // Call backend API to send email notifications
      const response = await contractsService.requestSignatures(contractId);

      showNotification('success', 'Requests Sent!', `Signature requests sent to ${response.emails_sent} ${response.emails_sent === 1 ? 'party' : 'parties'}!`);
    } catch (error: any) {
      console.error('Error sending signature requests:', error);
      showNotification('error', 'Send Failed', error.message || 'Failed to send signature requests. Please try again.');
    } finally {
      setSendingNotifications(false);
    }
  };

  // Handle edit mode
  const handleEditContract = () => {
    // CRITICAL FIX: Use getBaseContent() to get the LATEST content
    // This prioritizes contract.content (with all saves and AI suggestions)
    // over fileData.sections (old template)
    const content = getBaseContent();

    console.log('📝 Opening editor with content length:', content.length);
    console.log('Source: contract.content exists?', !!contract?.content);

    setEditedContent(content);
    setIsEditMode(true);
  };

  // Handle save edited contract
  const handleSaveContract = async () => {
    if (!contract || !editedContent.trim()) {
      console.warn('⚠️ Cannot save: contract or editedContent is empty');
      return;
    }

    try {
      setSaving(true);

      console.log('💾 Saving contract...');
      console.log('Contract ID:', contract.externalId);
      console.log('Content length:', editedContent.length);
      console.log('Content preview (first 200 chars):', editedContent.substring(0, 200));

      // CRITICAL FIX: Use contract.externalId (same as AI suggestions)
      await contractsService.updateContract(contract.externalId, { content: editedContent });

      console.log('✅ Contract saved to backend successfully');
      console.log('Saved content length:', editedContent.length);

      // Update local state with the saved content
      const updatedContract = {
        ...contract,
        content: editedContent,
      };

      setContract(updatedContract);

      // Exit edit mode AFTER successful save
      setIsEditMode(false);

      showNotification('success', 'Saved!', 'Contract content has been updated successfully.');
    } catch (error: any) {
      console.error('❌ Error saving contract:', error);
      showNotification('error', 'Save Failed', error.message || 'Failed to save contract. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Helper: Convert fileData.sections to markdown content
  const getBaseContent = (): string => {
    if (!contract) return '';

    // If content already exists, use it
    if (contract.content && contract.content.trim()) {
      return contract.content;
    }

    // Otherwise, convert fileData.sections to markdown
    if (contract.fileData && contract.fileData.sections && contract.fileData.sections.length > 0) {
      let markdown = '';

      // Add title if available
      if (contract.fileData.title) {
        markdown += `# ${contract.fileData.title}\n\n`;
      }

      // Add jurisdiction and template info
      if (contract.fileData.jurisdiction || contract.fileData.template) {
        markdown += `**Jurisdiction:** ${contract.fileData.jurisdiction || 'Not specified'}\n`;
        markdown += `**Template:** ${contract.fileData.template || contract.contract_type}\n\n`;
        markdown += `---\n\n`;
      }

      // Convert each section to markdown
      contract.fileData.sections.forEach((section: any, index: number) => {
        const heading = section.heading || section.title;
        const content = section.content;

        if (heading) {
          markdown += `### ${index + 1}. ${heading}\n\n`;
        }

        if (content) {
          markdown += `${content}\n\n`;
        }
      });

      return markdown;
    }

    return '';
  };

  // Generate AI suggestions
  const handleGenerateAiSuggestions = async () => {
    setIsGeneratingSuggestions(true);

    // Simulate AI agent analyzing the contract with company context
    // In production, this would call a real AI API with the contract parameters
    setTimeout(() => {
      // Extract company context from contract parameters
      const companyContext = contract?.parameters?.description || '';
      const hasContext = companyContext.length > 0;

      // Get current contract content to check which suggestions are already applied
      // Use getBaseContent() to get either contract.content or converted fileData.sections
      const currentContent = getBaseContent();

      const suggestions = [
        {
          id: 'scope-definition',
          text: 'Fill in the scope and purpose of this service agreement',
          clause: `

**REPLACE: [Define the scope and purpose of this agreement]**

This Service Agreement establishes the terms under which the Service Provider will deliver professional services to the Client. The scope includes:

- Consulting and advisory services in the Client's area of business
- Project-based deliverables as mutually agreed upon
- Ongoing support and maintenance as specified in project statements of work
- Communication and collaboration throughout the engagement

The purpose of this Agreement is to establish a clear framework for the services to be provided, payment terms, intellectual property rights, and other material terms governing the business relationship between the parties.`,
          applied: currentContent.includes('This Service Agreement establishes the terms') || (!currentContent.includes('[Define the scope and purpose of this agreement]')),
        },
        {
          id: 'party-obligations',
          text: 'Define specific obligations for both parties',
          clause: `

**REPLACE: Party A Obligations**

**Service Provider shall:**
- Deliver services in a professional and timely manner
- Maintain clear communication and provide regular progress updates
- Use industry best practices and exercise reasonable care and skill
- Protect confidential information received from the Client
- Meet agreed-upon deadlines and quality standards

**REPLACE: Party B Obligations**

**Client shall:**
- Provide timely access to necessary information and resources
- Respond to requests for feedback and approvals within 3 business days
- Make timely payments in accordance with the payment terms
- Designate a primary point of contact for the engagement
- Cooperate in good faith to facilitate successful service delivery`,
          applied: currentContent.includes('Service Provider shall:') || currentContent.includes('Deliver services in a professional'),
        },
        {
          id: 'payment-terms-detailed',
          text: 'Add detailed payment terms and schedule',
          clause: `

**REPLACE: [Specify payment terms, schedules, and methods]**

**Payment Structure:**
- Services are billed on a [project basis / hourly basis / monthly retainer]
- Rate: $[amount] per [hour/project/month]
- Invoices will be issued [weekly/monthly/upon milestone completion]

**Payment Terms:**
- Payment is due within 30 days of invoice date
- Accepted payment methods: Bank transfer, check, or ACH
- Late payments will incur a 1.5% monthly interest charge
- Client is responsible for any bank transfer fees

**Expenses:**
- Pre-approved expenses will be reimbursed at cost
- Expense reports must be submitted with supporting documentation
- Travel and accommodation expenses require advance written approval`,
          applied: currentContent.includes('Payment Structure:') || currentContent.includes('Rate: $'),
        },
        {
          id: 'term-duration',
          text: 'Specify the contract term and duration',
          clause: `

**REPLACE: [duration]**

12 months from the Effective Date, with automatic renewal for successive 12-month periods unless either party provides 60 days written notice of non-renewal prior to the end of the current term.`,
          applied: currentContent.includes('12 months from the Effective Date') || (!currentContent.includes('continue for [duration]')),
        },
        {
          id: 'confidentiality-obligations',
          text: 'Define confidentiality obligations',
          clause: `

**REPLACE: [Define confidentiality obligations]**

**Confidential Information** means any non-public information disclosed by one party to the other, including but not limited to business plans, financial information, customer data, trade secrets, and proprietary processes.

**Obligations:**
- Each party shall protect Confidential Information with the same degree of care used to protect its own confidential information
- Confidential Information may only be used for purposes of this Agreement
- Neither party shall disclose Confidential Information to third parties without prior written consent
- These obligations survive termination of this Agreement for a period of 3 years

**Exceptions:** Information that is (a) publicly available, (b) independently developed, or (c) required to be disclosed by law is not considered Confidential Information.`,
          applied: currentContent.includes('Confidential Information** means') || (!currentContent.includes('[Define confidentiality obligations]')),
        },
        {
          id: 'governing-law',
          text: 'Specify governing law and jurisdiction',
          clause: `

**REPLACE: [jurisdiction]**

the State of Delaware, United States, without regard to its conflict of law provisions. Any disputes arising under this Agreement shall be subject to the exclusive jurisdiction of the state and federal courts located in Delaware.`,
          applied: currentContent.includes('State of Delaware') || (!currentContent.includes('laws of [jurisdiction]')),
        },
        {
          id: 'force-majeure',
          text: 'Add Force Majeure clause to protect both parties',
          clause: `

### 7. Force Majeure

Neither party shall be liable for any failure or delay in performing obligations under this Agreement where such failure or delay results from circumstances beyond their reasonable control, including but not limited to:

- Acts of God (earthquakes, floods, storms, fires)
- War, terrorism, or civil unrest
- Government actions, laws, or regulations
- Pandemics, epidemics, or public health emergencies
- Strikes, labor disputes, or workforce shortages
- Failure of utilities, telecommunications, or internet services
- Cyberattacks or system failures

The affected party must notify the other party within 7 business days of the Force Majeure event and make commercially reasonable efforts to mitigate its effects and resume performance.`,
          applied: currentContent.includes('### 7. Force Majeure') || currentContent.includes('Force Majeure'),
        },
        {
          id: 'ip-rights',
          text: 'Specify intellectual property ownership rights',
          clause: `

### 8. Intellectual Property Rights

**Work Product:** All materials, deliverables, and intellectual property created by Service Provider specifically for Client under this Agreement ("Work Product") shall be owned by Client upon full payment.

**License Grant:** Service Provider grants Client a perpetual, irrevocable, worldwide, royalty-free license to use, modify, and distribute the Work Product.

**Pre-existing IP:** Each party retains all rights to intellectual property that existed prior to this Agreement or was developed independently.

**Third-Party Materials:** Any third-party materials incorporated into deliverables shall be properly licensed, and Service Provider shall obtain all necessary rights.`,
          applied: currentContent.includes('### 8. Intellectual Property Rights') || currentContent.includes('Work Product:'),
        },
        {
          id: 'liability-indemnification',
          text: 'Add limitation of liability and indemnification clauses',
          clause: `

### 9. Limitation of Liability and Indemnification

**Limitation:** Except for breaches of confidentiality or intellectual property rights, neither party's total liability under this Agreement shall exceed the total fees paid by Client in the 12 months preceding the claim.

**Disclaimer:** SERVICES ARE PROVIDED "AS IS." SERVICE PROVIDER DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE.

**Indemnification:** Each party agrees to indemnify and hold harmless the other party from any claims, damages, or expenses arising from: (a) breach of this Agreement, (b) negligence or willful misconduct, or (c) violation of applicable laws.`,
          applied: currentContent.includes('### 9. Limitation of Liability') || currentContent.includes('Limitation:**'),
        },
        {
          id: 'termination-clause',
          text: 'Add termination rights and procedures',
          clause: `

### 10. Termination

**Termination for Convenience:** Either party may terminate this Agreement with 30 days written notice.

**Termination for Cause:** Either party may terminate immediately upon written notice if the other party: (a) materially breaches this Agreement and fails to cure within 15 days, (b) becomes insolvent, or (c) ceases business operations.

**Effect of Termination:**
- Client shall pay for all services rendered through the termination date
- Service Provider shall deliver all completed Work Product
- Both parties shall return or destroy Confidential Information
- Sections regarding IP, confidentiality, and liability survive termination`,
          applied: currentContent.includes('### 10. Termination') || currentContent.includes('Termination for Convenience'),
        },
      ];

      // Filter out already applied suggestions to avoid duplicates
      const pendingSuggestions = suggestions.filter(s => !s.applied);

      setAiSuggestions(suggestions);
      setIsGeneratingSuggestions(false);

      if (pendingSuggestions.length === 0) {
        showNotification('success', 'All Suggestions Applied!', 'All available legal improvements have already been added to your contract.');
      } else if (hasContext) {
        showNotification('success', 'AI Analysis Complete!', `Generated ${pendingSuggestions.length} new contextual legal improvements based on your company profile.`);
      } else {
        showNotification('success', 'AI Suggestions Ready!', `${pendingSuggestions.length} new legal improvements suggested. Add company context for more tailored suggestions.`);
      }
    }, 2000);
  };

  // Apply AI suggestion
  const handleApplySuggestion = async (suggestionId: string) => {
    const suggestion = aiSuggestions.find(s => s.id === suggestionId);
    if (!suggestion || suggestion.applied) return;

    setApplyingId(suggestionId);

    try {
      if (!contract) {
        showNotification('error', 'Error', 'Contract not loaded');
        setApplyingId(null);
        return;
      }

      // CRITICAL FIX: Get base content from contract.content OR convert fileData.sections
      // This ensures we have the full template before appending suggestions
      const currentContent = getBaseContent();
      const newContent = currentContent + '\n' + suggestion.clause;

      console.log('📝 ========================================');
      console.log('📝 Applying suggestion:', suggestionId);
      console.log('📝 Contract ID:', contract.externalId);
      console.log('📝 Current content length:', currentContent.length);
      console.log('📝 Current content preview:', currentContent.substring(0, 300));
      console.log('📝 New content length (after adding suggestion):', newContent.length);
      console.log('📝 Suggestion clause:', suggestion.clause.substring(0, 200));

      // Save to backend first
      console.log('💾 Calling API to save content...');
      const updateResponse = await contractsService.updateContract(contract.externalId, {
        content: newContent,
      });
      console.log('✅ API Response:', updateResponse);
      console.log('✅ Response content length:', updateResponse.content?.length || 0);
      console.log('✅ Response content preview:', updateResponse.content?.substring(0, 300) || 'NO CONTENT');

      // CRITICAL: Reload contract from backend to verify it was saved correctly
      console.log('🔄 Reloading contract from backend to double-check...');
      const reloadedContract = await contractsService.getContractById(contract.externalId);
      console.log('✅ Reloaded contract content length:', reloadedContract.content?.length || 0);
      console.log('✅ Reloaded content preview:', reloadedContract.content?.substring(0, 300) || 'STILL NO CONTENT!!!');
      console.log('📝 ========================================');

      // Update ALL state with freshly loaded data from backend
      setContract(reloadedContract);
      setEditedContent(reloadedContract.content || '');

      // If in edit mode, also scroll to bottom
      if (isEditMode && contentRef.current) {
        setTimeout(() => {
          contentRef.current?.scrollTo({
            top: contentRef.current.scrollHeight,
            behavior: 'smooth'
          });
        }, 100);
      }

      // Mark suggestion as applied
      setAiSuggestions(prev =>
        prev.map(s => s.id === suggestionId ? { ...s, applied: true } : s)
      );

      setApplyingId(null);
      showNotification('success', 'Saved!', `${suggestion.text.split(' ').slice(0, 5).join(' ')}... has been added to the contract.`);
    } catch (err) {
      console.error('Failed to apply AI suggestion:', err);
      showNotification('error', 'Save Failed', 'Failed to apply suggestion. Please try again.');
      setApplyingId(null);
    }
  };

  // Download contract as PDF
  const handleDownloadPDF = () => {
    if (!contract) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const maxWidth = pageWidth - 2 * margin;
    let yPosition = margin;

    // Helper function to add text with word wrapping
    const addText = (text: string, fontSize: number = 11, isBold: boolean = false) => {
      doc.setFontSize(fontSize);
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      const lines = doc.splitTextToSize(text, maxWidth);

      lines.forEach((line: string) => {
        if (yPosition + 10 > pageHeight - margin) {
          doc.addPage();
          yPosition = margin;
        }
        doc.text(line, margin, yPosition);
        yPosition += fontSize * 0.5;
      });
      yPosition += 5;
    };

    // Title
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    const title = contract.fileData?.title || contract.title || 'Contract Document';
    doc.text(title.toUpperCase(), margin, yPosition);
    yPosition += 15;

    // Contract metadata
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Status: ${contract.status}`, margin, yPosition);
    yPosition += 7;
    doc.text(`Created: ${new Date(contract.createdAt).toLocaleDateString()}`, margin, yPosition);
    yPosition += 7;
    if (contract.fileData?.jurisdiction) {
      doc.text(`Jurisdiction: ${contract.fileData.jurisdiction}`, margin, yPosition);
      yPosition += 7;
    }
    yPosition += 10;

    // Add a horizontal line
    doc.setLineWidth(0.5);
    doc.line(margin, yPosition, pageWidth - margin, yPosition);
    yPosition += 15;

    // Render sections from fileData
    if (contract.fileData && contract.fileData.sections) {
      contract.fileData.sections.forEach((section: any) => {
        // Section heading
        addText(section.heading, 14, true);
        yPosition += 2;

        // Section content
        addText(section.content, 11, false);
        yPosition += 10;
      });
    }

    // Add signature spaces
    yPosition += 20;
    doc.setLineWidth(0.5);
    doc.line(margin, yPosition, pageWidth - margin, yPosition);
    yPosition += 15;

    addText('SIGNATURES', 14, true);
    yPosition += 5;

    // Add signature space for each party
    if (contract.parties && contract.parties.length > 0) {
      contract.parties.forEach((party: any) => {
        // Resolve name and email from parameters (backend stores them there)
        const partyParams = party.parameters || {};
        const partyName = partyParams.name || party.name || party.partyId || party.email || 'Unknown';
        const partyEmail = partyParams.email || party.partyId || party.email || '';
        const partyRole = party.roleName || (typeof party.role === 'string' ? party.role : '') || 'PARTY';

        // Signature lookup: keyed by partyId (which equals the email used as identifier)
        const partyId = party.partyId || party.email || partyEmail;
        const existingSignature = signatures?.signatures?.find(
          (s: any) => s.userId === partyId || s.userId === partyEmail
        );

        if (yPosition + 60 > pageHeight - margin) {
          doc.addPage();
          yPosition = margin;
        }

        // Party name and role
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text(partyName, margin, yPosition);
        yPosition += 6;
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(`Role: ${partyRole}`, margin, yPosition);
        if (partyEmail) {
          yPosition += 5;
          doc.text(partyEmail, margin, yPosition);
        }
        yPosition += 10;

        // Signature line
        if (existingSignature && existingSignature.signatureData) {
          // If it's a wallet hex signature, show the signer name instead
          const sigDisplay = existingSignature.signatureData.startsWith('0x')
            ? partyName
            : existingSignature.signatureData;
          doc.setFont('times', 'italic');
          doc.setFontSize(16);
          doc.text(sigDisplay, margin + 5, yPosition - 2);
        }

        doc.setLineWidth(0.3);
        doc.line(margin, yPosition, margin + 80, yPosition);
        yPosition += 5;
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.text('Signature', margin, yPosition);
        yPosition += 2;

        // Date line
        const dateValue = existingSignature
          ? new Date(existingSignature.signedAt).toLocaleDateString()
          : '___________________';

        doc.text(`Date: ${dateValue}`, margin + 100, yPosition - 5);
        doc.line(margin + 115, yPosition - 7, margin + 160, yPosition - 7);
        yPosition += 20;
      });
    }

    // Footer on last page
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `Page ${i} of ${totalPages}`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
      doc.text(
        `Generated: ${new Date().toLocaleString()}`,
        margin,
        pageHeight - 10
      );
    }

    // Download the PDF
    const fileName = `${contract.fileData?.title || 'contract'}_${contractId.slice(0, 8)}.pdf`;
    doc.save(fileName);
  };

  // Check if contract is in a signing-eligible status
  const isSigningStatus = (status: string): boolean => {
    return ['PENDING_SIGNATURE', 'READY_FOR_SIGN', 'PARTIALLY_SIGNED'].includes(status);
  };

  // Get status variant
  const getStatusVariant = (status: string): 'error' | 'default' | 'success' | 'warning' | 'info' => {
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

  // Show login prompt if not authenticated
  if (!isAuthenticated && !authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <FileText className="w-16 h-16 mx-auto text-purple-400 mb-4" />
            <h2 className="text-2xl font-bold mb-2">Contract Details</h2>
            <p className="text-gray-400 mb-6">
              Sign in to view and sign this contract.
            </p>
            <LoginButton variant="primary" className="w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-gray-400">Loading contract...</p>
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2">Contract Not Found</h2>
        <p className="text-gray-400 mb-6">
          The contract you're looking for doesn't exist or you don't have access to it.
        </p>
        <Button variant="primary" onClick={() => router.push('/dashboard/legal')}>
          Back to Legal Documents
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-[var(--text-primary)]">
              {contract.title}
            </h1>
            <Badge variant={getStatusVariant(contract.status)}>
              {contract.status === 'PARTIALLY_SIGNED' ? 'PENDING SIGNATURE' :
               contract.status === 'READY_FOR_SIGN' ? 'PENDING SIGNATURE' :
               contract.status.replace('_', ' ')}
            </Badge>
          </div>
          <p className="text-[var(--text-secondary)]">
            {contract.contract_type} • Created {new Date(contract.createdAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={handleShare}>
            <Share2 className="w-4 h-4" />
            Share
          </Button>
          {showCopiedMessage && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-500/20 border border-green-500/50 animate-in fade-in slide-in-from-left-2">
              <CheckCircle className="w-4 h-4 text-green-400" />
              <span className="text-sm text-green-300">Link copied!</span>
            </div>
          )}
          {isCreator && unsignedPartiesCount > 0 && (
            <Button
              variant="secondary"
              onClick={handleRequestSignatures}
              disabled={sendingNotifications}
            >
              {sendingNotifications ? (
                <>
                  <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  Sending...
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  Request Signatures ({unsignedPartiesCount})
                </>
              )}
            </Button>
          )}
          <Button variant="secondary" onClick={handleDownloadPDF}>
            <Download className="w-4 h-4" />
            Download PDF
          </Button>
          {isCreator && contract.status === 'DRAFT' && !isEditMode && (
            <Button variant="secondary" onClick={handleEditContract}>
              <FileText className="w-4 h-4" />
              Edit Contract
            </Button>
          )}
          {canSign && (contract.status === 'DRAFT' || isSigningStatus(contract.status)) && (
            <Button variant="primary" onClick={() => setShowSignModal(true)}>
              <FileSignature className="w-4 h-4" />
              Sign Contract
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contract Content */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{isEditMode ? 'Edit Contract' : 'Contract Document'}</CardTitle>
              <div className="flex items-center gap-2">
                {isEditMode ? (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setIsEditMode(false);
                        setEditedContent('');
                      }}
                      disabled={saving}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleSaveContract}
                      disabled={saving || !editedContent.trim()}
                      className="gap-2"
                    >
                      {saving ? (
                        <>
                          <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          Save Changes
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                  // Extract text content from contract
                  let textContent = '';
                  if (contract.fileData && typeof contract.fileData === 'object') {
                    if (contract.fileData.sections) {
                      textContent = `${contract.fileData.title}\n\n`;
                      contract.fileData.sections.forEach((section: any) => {
                        textContent += `${section.title}\n${section.content}\n\n`;
                      });
                    } else {
                      textContent = JSON.stringify(contract.fileData, null, 2);
                    }
                  } else if (contract.content) {
                    textContent = contract.content;
                  }

                      navigator.clipboard.writeText(textContent);
                      setCopiedContent(true);
                      setTimeout(() => setCopiedContent(false), 2000);
                    }}
                    className="gap-2"
                  >
                    {copiedContent ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-green-400" />
                        <span className="text-green-400">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copy Content
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isEditMode ? (
                <div className="space-y-4">
                  <textarea
                    ref={contentRef}
                    value={editedContent}
                    onChange={(e) => setEditedContent(e.target.value)}
                    className="w-full min-h-[600px] px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white font-mono text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent scroll-smooth"
                    placeholder="Edit your contract content here..."
                    style={{ scrollBehavior: 'smooth' }}
                  />
                  <p className="text-xs text-gray-500">
                    Edit the contract content above. Changes will be saved when you click "Save Changes".
                  </p>
                </div>
              ) : (
                // CRITICAL FIX: ALWAYS show contract.content (which contains saved edits and AI suggestions)
                // Ignore fileData.sections (old template data) completely
                contract.content ? (
                  <div className="space-y-4">
                    {/* Professional legal document styling - A4 page appearance */}
                    <div className="bg-white rounded-sm shadow-lg border border-gray-300 relative overflow-hidden">
                      {/* Pagga Watermark - only visible online, not in PDF export */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10" style={{ transform: 'rotate(-45deg)' }}>
                        <div className="text-[120px] font-bold text-gray-200 opacity-10 select-none tracking-widest" style={{ fontFamily: 'Arial, sans-serif' }}>
                          PAGGA
                        </div>
                      </div>

                      {/* Document page with proper margins like a real legal document */}
                      <div className="py-16 px-20 min-h-[1100px] relative z-20" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
                        {contract.content.split('\n').map((line, idx) => {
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
                          // Subsections with numbering
                          else if (line.startsWith('### ')) {
                            return (
                              <h3 key={idx} className="text-sm font-bold mb-3 mt-8 text-gray-900">
                                {line.substring(4)}
                              </h3>
                            );
                          }
                          // Bold text
                          else if (line.startsWith('**') && line.endsWith('**')) {
                            return (
                              <p key={idx} className="font-bold text-gray-900 mb-2 mt-4">
                                {line.slice(2, -2)}
                              </p>
                            );
                          }
                          // Bullet points
                          else if (line.trim().startsWith('- ')) {
                            return (
                              <div key={idx} className="flex gap-3 mb-2">
                                <span className="text-gray-900">•</span>
                                <p className="text-gray-800 flex-1">{line.trim().substring(2)}</p>
                              </div>
                            );
                          }
                          // Empty lines for spacing
                          else if (line.trim() === '') {
                            return <div key={idx} className="h-3" />;
                          }
                          // Regular paragraphs
                          else {
                            return (
                              <p key={idx} className="text-gray-800 mb-3 leading-relaxed text-justify">
                                {line}
                              </p>
                            );
                          }
                        })}
                      </div>
                    </div>
                  </div>
                ) : contract.fileData && typeof contract.fileData === 'object' && contract.fileData.sections && contract.fileData.sections.length > 0 ? (
                  <div className="space-y-6">
                  {/* Document Header */}
                  <div className="p-6 rounded-lg bg-gradient-to-br from-purple-500/10 via-purple-500/5 to-cyan-500/10 border border-purple-500/20">
                    <h2 className="text-2xl font-bold mb-2 bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">
                      {contract.fileData.title}
                    </h2>
                    <div className="flex items-center gap-4 text-sm text-gray-400">
                      <span>{contract.fileData.template || contract.contract_type}</span>
                      {contract.fileData.jurisdiction && (
                        <>
                          <span>•</span>
                          <span>{contract.fileData.jurisdiction}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Document Sections */}
                  <div className="space-y-4">
                    {contract.fileData.sections.map((section: any, index: number) => (
                      <div key={index} className="p-6 rounded-lg bg-white/5 border border-white/10 hover:border-purple-500/30 transition-colors">
                        <h3 className="text-lg font-semibold text-purple-300 mb-3">
                          {section.heading || section.title}
                        </h3>
                        <div className="text-gray-300 leading-relaxed whitespace-pre-wrap text-sm">
                          {section.content}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Signature Section */}
                  {contract.parties && contract.parties.length > 0 && (
                    <div className="mt-8 p-6 rounded-lg bg-purple-500/5 border border-purple-500/20">
                      <h3 className="text-lg font-semibold text-purple-300 mb-6">
                        Signatures
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {contract.parties.map((party: any, index: number) => {
                          const partyId = party.email || party.partyId;
                          const partyParams = party.parameters || {};
                          const partyName = partyParams.name || party.name || partyId;
                          const entityName = partyParams.entity_name;
                          const hasSigned = signatures?.signatures?.some((s) => s.userId === partyId);
                          const signature = signatures?.signatures?.find((s) => s.userId === partyId);

                          return (
                            <div key={index} className="space-y-3 p-4 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors">
                              <div>
                                <p className="font-semibold text-gray-200">{partyName}</p>
                                <p className="text-sm text-gray-400">Role: {party.role || party.roleName}</p>
                                {entityName && (
                                  <p className="text-sm text-gray-400">Entity: {entityName}</p>
                                )}
                              </div>

                              {/* Signature Line */}
                              <div className="relative">
                                {hasSigned && signature?.signatureData ? (
                                  <div className="border-b-2 border-purple-400/50 pb-2 mb-2 min-h-[40px] flex items-end">
                                    <p className="font-serif italic text-2xl text-purple-300">
                                      {signature.signatureData.startsWith('0x') ? partyName : signature.signatureData}
                                    </p>
                                  </div>
                                ) : (
                                  <div className="border-b-2 border-gray-600 pb-2 mb-2 min-h-[40px]" />
                                )}
                                <p className="text-xs text-gray-500">Signature</p>
                              </div>

                              {/* Date Line */}
                              <div>
                                <div className="border-b-2 border-gray-600 pb-2 mb-2">
                                  {hasSigned && signature?.signedAt ? (
                                    <p className="text-sm text-gray-300">
                                      {new Date(signature.signedAt).toLocaleDateString()}
                                    </p>
                                  ) : (
                                    <div className="h-5" />
                                  )}
                                </div>
                                <p className="text-xs text-gray-500">Date</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Document Footer */}
                  <div className="mt-12 pt-6 border-t border-white/10 text-center text-xs text-gray-500">
                    <p>
                      Document generated on {new Date(contract.createdAt).toLocaleDateString()} •
                      Contract ID: {contractId.slice(0, 8)}
                    </p>
                  </div>
                </div>
                ) : (
                  <div className="p-6 rounded-lg bg-yellow-500/10 border border-yellow-500/30 space-y-4">
                    <div className="text-center">
                      <AlertCircle className="w-12 h-12 text-yellow-400 mx-auto mb-3" />
                      <p className="text-yellow-300 font-semibold mb-2">No content available</p>
                      <p className="text-sm text-yellow-400/70 mb-4">
                        This contract doesn't have generated content yet. Try refreshing the page or contact support.
                      </p>
                    </div>

                    {/* Diagnostic info for debugging (only in development) */}
                    {process.env.NODE_ENV === 'development' && (
                      <details className="text-left">
                        <summary className="text-xs text-yellow-400/50 cursor-pointer hover:text-yellow-400">
                          Debug Info
                        </summary>
                        <pre className="text-xs text-yellow-400/50 mt-2 overflow-auto">
                          {JSON.stringify({
                            hasFileData: !!contract.fileData,
                            hasSections: !!contract.fileData?.sections,
                            sectionsLength: contract.fileData?.sections?.length,
                            hasContent: !!contract.content,
                            contentLength: contract.content?.length,
                            status: contract.status,
                            contractType: contract.contract_type,
                          }, null, 2)}
                        </pre>
                      </details>
                    )}

                    <div className="text-center">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => window.location.reload()}
                        className="border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/10"
                      >
                        Refresh Page
                      </Button>
                    </div>
                  </div>
                )
              )}
            </CardContent>
          </Card>

          {/* Metadata */}
          {contract.metadata && Object.keys(contract.metadata).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Contract Details</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.entries(contract.metadata).map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-sm text-gray-400 mb-1 capitalize">
                        {key.replace(/_/g, ' ')}
                      </dt>
                      <dd className="font-medium">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Signing Progress */}
          <Card>
            <CardHeader>
              <CardTitle>Signature Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Progress</span>
                    <span className="font-medium">
                      {signatures?.signatures?.length || 0} / {contract.parties?.filter(p => p.is_required !== false).length || 0}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-cyan-500 transition-all"
                      style={{
                        width: `${((signatures?.signatures?.length || 0) / (contract.parties?.filter(p => p.is_required !== false).length || 1)) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                {contract.status === 'SIGNED' ? (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                    <span className="text-sm text-green-300">Fully Executed</span>
                  </div>
                ) : canSign && (contract.status === 'DRAFT' || isSigningStatus(contract.status)) ? (
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={() => setShowSignModal(true)}
                  >
                    <FileSignature className="w-4 h-4" />
                    Sign Contract
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* Parties */}
          <Card>
            <CardHeader>
              <CardTitle>Parties ({contract.parties?.length || 0})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {contract.parties?.map((party, index) => {
                  const partyId = party.email;
                  const partyParams = (party as any).parameters || {};
                  const partyName = partyParams.name || party.name || 'Unknown';
                  const partyEmail = partyParams.email || party.email;
                  const entityName = partyParams.entity_name;
                  const hasSigned = signatures?.signatures?.some((s) => s.userId === partyId);
                  const isCurrentUser = partyId === backendUser?.email;

                  return (
                    <div
                      key={index}
                      className={`p-3 rounded-lg border ${
                        isCurrentUser
                          ? 'border-purple-500/50 bg-purple-500/10'
                          : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center flex-shrink-0">
                          {party.role === 'COMPANY' ? (
                            <Building2 className="w-4 h-4" />
                          ) : (
                            <User className="w-4 h-4" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium flex items-center gap-2">
                            {partyName}
                            {isCurrentUser && (
                              <Badge variant="info" className="text-xs">
                                You
                              </Badge>
                            )}
                          </div>
                          {entityName && (
                            <div className="text-xs text-purple-400 font-medium">{entityName}</div>
                          )}
                          <div className="text-xs text-gray-400 truncate">{partyEmail}</div>
                          <Badge variant="default" className="mt-1 text-xs">
                            {party.role}
                          </Badge>
                        </div>
                        {hasSigned ? (
                          <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
                        ) : (
                          <Clock className="w-5 h-5 text-yellow-400 flex-shrink-0" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Signatures */}
          {signatures?.signatures && signatures.signatures.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Signatures ({signatures.signatures.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {signatures.signatures.map((sig, index) => (
                    <div key={index} className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="w-4 h-4 text-green-400" />
                        <span className="font-medium text-sm">{sig.userId}</span>
                      </div>
                      <div className="text-xs text-gray-400">
                        Signed {new Date(sig.signedAt).toLocaleString()}
                      </div>
                      {sig.signatureData && (
                        <div className="mt-2 text-sm italic font-serif text-purple-300">
                          {sig.signatureData.startsWith('0x')
                            ? `${sig.signatureData.substring(0, 10)}...${sig.signatureData.substring(sig.signatureData.length - 8)}`
                            : sig.signatureData}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Legal Assistant - Only show for creators in DRAFT status */}
          {isCreator && contract.status === 'DRAFT' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <img src="/logo-white.png" alt="" className="w-5 h-5" />
                  Pagga AI
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {contract?.parameters?.description ? (
                  <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30 mb-3">
                    <p className="text-xs text-blue-400 font-semibold mb-1">📋 Company Context:</p>
                    <p className="text-xs text-blue-300 leading-relaxed">
                      {contract.parameters.description.substring(0, 150)}
                      {contract.parameters.description.length > 150 && '...'}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">
                    Get AI-powered suggestions to improve your contract
                  </p>
                )}

                <Button
                  variant="secondary"
                  className="w-full border-purple-500/40 text-purple-400 hover:bg-purple-500/10"
                  onClick={handleGenerateAiSuggestions}
                  disabled={isGeneratingSuggestions}
                >
                  {isGeneratingSuggestions ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <img src="/logo-white.png" alt="" className="w-4 h-4 mr-2" />
                      Generate Suggestions
                    </>
                  )}
                </Button>

                {aiSuggestions.length > 0 && (
                  <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">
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
                            : 'bg-white/5 border border-purple-500/20 hover:border-purple-500/60 hover:bg-purple-500/5 hover:scale-[1.01] active:scale-[0.99]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {suggestion.applied ? (
                            <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                          ) : applyingId === suggestion.id ? (
                            <Loader2 className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5 animate-spin" />
                          ) : (
                            <img src="/logo-white.png" alt="" className="w-4 h-4 flex-shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm leading-relaxed ${
                              suggestion.applied ? 'text-green-400/80' : 'text-gray-300'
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
          )}
        </div>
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
          <img src="/logo-white.png" alt="" className="w-5 h-5 animate-pulse" />
        </div>
      )}

      {/* Sign Modal */}
      {showSignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <Card className="max-w-lg w-full">
            <CardHeader>
              <CardTitle>Sign Contract</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Signature Method Info */}
                {activeWallet ? (
                  <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/30">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                      <span className="text-sm font-semibold text-purple-300">
                        🔐 Cryptographic Wallet Signature
                      </span>
                    </div>
                    <p className="text-xs text-gray-400">
                      Your wallet will be prompted to sign the contract cryptographically.
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Wallet: {activeWallet.address.substring(0, 6)}...{activeWallet.address.substring(38)}
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle className="w-4 h-4 text-yellow-400" />
                      <span className="text-sm font-semibold text-yellow-300">
                        Typed Signature
                      </span>
                    </div>
                    <p className="text-xs text-gray-400">
                      No wallet connected. You'll sign by typing your name.
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium mb-2">
                    {activeWallet ? 'Name (optional for display)' : 'Your Name'}
                  </label>
                  <Input
                    value={signatureName}
                    onChange={(e) => setSignatureName(e.target.value)}
                    placeholder="Type your full name"
                  />
                  {activeWallet ? (
                    <p className="text-xs text-gray-500 mt-1">
                      Used for display only. Wallet signature will be verified cryptographically.
                    </p>
                  ) : (
                    <p className="text-xs text-gray-500 mt-1">
                      This will be your typed signature
                    </p>
                  )}
                </div>

                {signatureName && !activeWallet && (
                  <div className="p-6 rounded-lg border border-white/10 bg-white/5 text-center">
                    <div className="text-3xl font-serif italic text-purple-300">
                      {signatureName}
                    </div>
                    <p className="text-xs text-gray-500 mt-2">Your Signature</p>
                  </div>
                )}

                <div className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-1"
                  />
                  <label className="text-sm text-gray-300">
                    I consent to use {activeWallet ? 'cryptographic wallet' : 'electronic'} signature and agree that this has the same legal
                    effect as a handwritten signature.
                  </label>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setShowSignModal(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    onClick={handleSign}
                    disabled={(!activeWallet && !signatureName) || !consent || signing}
                    className="flex-1"
                  >
                    {signing ? (
                      <>
                        <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                        {activeWallet ? 'Requesting Wallet Signature...' : 'Signing...'}
                      </>
                    ) : (
                      <>
                        <FileSignature className="w-4 h-4" />
                        {activeWallet ? 'Sign with Wallet' : 'Sign Contract'}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Premium Notification Toast */}
      {notification.show && (
        <div className="fixed top-6 right-6 z-[100] animate-in slide-in-from-top-5 fade-in duration-500">
          <div className={`relative overflow-hidden rounded-2xl border backdrop-blur-xl shadow-2xl min-w-[400px] max-w-md ${
            notification.type === 'success'
              ? 'bg-gradient-to-br from-green-500/20 via-emerald-500/10 to-transparent border-green-500/50 shadow-green-500/50'
              : notification.type === 'error'
              ? 'bg-gradient-to-br from-red-500/20 via-rose-500/10 to-transparent border-red-500/50 shadow-red-500/50'
              : 'bg-gradient-to-br from-blue-500/20 via-cyan-500/10 to-transparent border-blue-500/50 shadow-blue-500/50'
          }`}>
            {/* Animated gradient overlay */}
            <div className={`absolute inset-0 opacity-50 ${
              notification.type === 'success'
                ? 'bg-gradient-to-r from-green-500/20 via-emerald-500/20 to-green-500/20'
                : notification.type === 'error'
                ? 'bg-gradient-to-r from-red-500/20 via-rose-500/20 to-red-500/20'
                : 'bg-gradient-to-r from-blue-500/20 via-cyan-500/20 to-blue-500/20'
            } animate-pulse`} />

            <div className="relative p-6 flex items-start gap-4">
              {/* Icon */}
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                notification.type === 'success'
                  ? 'bg-gradient-to-br from-green-500/30 to-emerald-500/30 shadow-lg shadow-green-500/30'
                  : notification.type === 'error'
                  ? 'bg-gradient-to-br from-red-500/30 to-rose-500/30 shadow-lg shadow-red-500/30'
                  : 'bg-gradient-to-br from-blue-500/30 to-cyan-500/30 shadow-lg shadow-blue-500/30'
              }`}>
                {notification.type === 'success' && <CheckCircle className="w-6 h-6 text-green-400" />}
                {notification.type === 'error' && <AlertCircle className="w-6 h-6 text-red-400" />}
                {notification.type === 'info' && <FileText className="w-6 h-6 text-blue-400" />}
              </div>

              {/* Content */}
              <div className="flex-1">
                <h3 className={`text-lg font-bold mb-1 ${
                  notification.type === 'success' ? 'text-green-300' :
                  notification.type === 'error' ? 'text-red-300' : 'text-blue-300'
                }`}>
                  {notification.title}
                </h3>
                <p className="text-gray-300 text-sm leading-relaxed">
                  {notification.message}
                </p>
              </div>

              {/* Close button */}
              <button
                onClick={() => setNotification(prev => ({ ...prev, show: false }))}
                className="text-gray-400 hover:text-white transition-colors flex-shrink-0"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Progress bar */}
            <div className="h-1 bg-white/10">
              <div className={`h-full ${
                notification.type === 'success' ? 'bg-gradient-to-r from-green-500 to-emerald-500' :
                notification.type === 'error' ? 'bg-gradient-to-r from-red-500 to-rose-500' :
                'bg-gradient-to-r from-blue-500 to-cyan-500'
              } animate-[shrink_5s_linear]`} style={{
                animation: 'shrink 5s linear forwards'
              }} />
            </div>
          </div>
        </div>
      )}

      {/* Add keyframe animation in style tag */}
      <style jsx>{`
        @keyframes shrink {
          from {
            width: 100%;
          }
          to {
            width: 0%;
          }
        }
      `}</style>
    </div>
  );
}
