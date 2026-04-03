'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  FileText, ArrowLeft, Plus, Trash2, UserPlus,
  Building2, User, Save, Send, Download, CheckCircle, AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { AlertModal } from '@/components/ui/AlertModal';
import { useAuth } from '@/hooks/useAuth';
import { LoginButton } from '@/components/auth/LoginButton';
import { templatesService, contractsService, companiesService } from '@/lib/api';
import type { Template, Party, PartyRole, TemplateCategory, Company } from '@/types/api';

export default function CreateContractPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateId = searchParams.get('template');

  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);

  // Alert modal state
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'info' | 'success' | 'warning' | 'error';
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
  });

  // Form state
  const [title, setTitle] = useState('');
  const [contractType, setContractType] = useState<TemplateCategory>('NDA');
  const [jurisdiction, setJurisdiction] = useState('Delaware');
  const [parties, setParties] = useState<Party[]>([
    {
      role: 'COMPANY',
      name: '',
      email: '',
      entity_name: '',
      signature_order: 1,
      is_required: true,
    },
  ]);
  const [metadata, setMetadata] = useState<Record<string, any>>({});
  const [step, setStep] = useState<'select' | 'details' | 'parties' | 'review'>('select');
  const [creationMethod, setCreationMethod] = useState<'template' | 'upload' | 'ai'>('template');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedContent, setUploadedContent] = useState<string>('');
  const [editorContent, setEditorContent] = useState<string>('');

  // Persist and restore selected template from sessionStorage
  useEffect(() => {
    // Restore from sessionStorage on mount
    const saved = sessionStorage.getItem('selectedTemplate');
    if (saved && !selectedTemplate) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.externalId) {
          console.log('✓ Restored template from sessionStorage:', parsed);
          setSelectedTemplate(parsed);
        }
      } catch (e) {
        console.error('Failed to parse saved template:', e);
      }
    }
  }, []);

  // Save to sessionStorage whenever template changes
  useEffect(() => {
    console.log('=== Selected Template Changed ===');
    console.log('New selectedTemplate:', selectedTemplate);
    console.log('Template type:', typeof selectedTemplate);
    console.log('Template keys:', selectedTemplate ? Object.keys(selectedTemplate) : 'null');
    console.log('Current step:', step);

    if (selectedTemplate && selectedTemplate.externalId) {
      sessionStorage.setItem('selectedTemplate', JSON.stringify(selectedTemplate));
      console.log('✓ Saved template to sessionStorage');
    }
  }, [selectedTemplate, step]);

  // Debug step changes
  useEffect(() => {
    console.log('=== Step Changed ===');
    console.log('New step:', step);
    console.log('Current selectedTemplate:', selectedTemplate);
  }, [step]);

  // Load templates
  useEffect(() => {
    if (!isAuthenticated) {
      setLoadingTemplates(false);
      return;
    }

    async function loadTemplates() {
      try {
        setLoadingTemplates(true);
        setTemplatesError(null);

        console.log('=== Loading Templates ===');
        const data = await templatesService.getTemplates();
        console.log('✓ Templates loaded:', data);
        console.log('Number of templates:', data.templates?.length || 0);

        setTemplates(data.templates || []);

        // If template ID provided, select it
        if (templateId) {
          console.log('Template ID from URL:', templateId);
          const template = data.templates.find((t) => t.externalId === templateId);
          if (template) {
            console.log('✓ Auto-selecting template:', template);
            setSelectedTemplate(template);
            if (template.category) {
              setContractType(template.category);
            }
            setStep('details');
          } else {
            console.warn('Template not found with ID:', templateId);
          }
        }
      } catch (error: any) {
        console.error('Error loading templates:', error);
        setTemplatesError(error.message || 'Failed to load templates from API. Please check your authentication.');
        setTemplates([]);
      } finally {
        setLoadingTemplates(false);
      }
    }

    loadTemplates();

    async function loadCompanies() {
      try {
        setLoadingCompanies(true);
        const data = await companiesService.getCompanies();
        setCompanies(data);

        // Auto-populate first party with first company if available
        if (data.length > 0 && parties.length === 1 && !parties[0].name) {
          const firstCompany = data[0];
          console.log('✓ Auto-filling first party with company:', firstCompany.name);
          setParties([{
            role: 'COMPANY',
            name: firstCompany.contactPerson || firstCompany.name,
            email: firstCompany.email || '',
            entity_name: firstCompany.name,
            signature_order: 1,
            is_required: true,
          }]);
        }
      } catch (error) {
        console.error('Failed to load companies:', error);
        setCompanies([]);
      } finally {
        setLoadingCompanies(false);
      }
    }

    loadCompanies();
  }, [isAuthenticated, templateId]);

  // Handle company selection for a party
  const selectCompanyForParty = (index: number, companyId: string) => {
    const company = companies.find(c => c.externalId === companyId);
    if (company) {
      updateParty(index, 'name', company.contactPerson || company.name);
      updateParty(index, 'email', company.email || '');
      updateParty(index, 'entity_name', company.name);
    }
  };

  // Add party
  const addParty = () => {
    setParties([
      ...parties,
      {
        role: 'COUNTERPARTY',
        name: '',
        email: '',
        signature_order: parties.length + 1,
        is_required: true,
      },
    ]);
  };

  // Remove party
  const removeParty = (index: number) => {
    setParties(parties.filter((_, i) => i !== index));
  };

  // Email validation
  const isValidEmail = (email: string): boolean => {
    if (!email) return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Handle file upload
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Check file type
    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
    if (!allowedTypes.includes(file.type)) {
      showAlert('Invalid File Type', 'Please upload a PDF, DOCX, or TXT file.', 'error');
      return;
    }

    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      showAlert('File Too Large', 'Please upload a file smaller than 10MB.', 'error');
      return;
    }

    setUploadedFile(file);

    // Extract text from file
    try {
      let content = '';

      if (file.type === 'text/plain') {
        content = await file.text();
      } else if (file.type === 'application/pdf') {
        // For PDF files, we'll read it as base64 and let the backend handle extraction
        const reader = new FileReader();
        reader.onload = (e) => {
          const base64 = e.target?.result as string;
          setUploadedContent(base64); // base64 sent to backend
          setEditorContent(`Uploaded: ${file.name}\n\nPDF uploaded successfully. Paste or type the contract text below if you want it visible in the document viewer, or leave this and proceed — the PDF will be used as-is.`);
        };
        reader.readAsDataURL(file);
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
        setStep('details');
        return;
      } else if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        // For DOCX, read as base64 for backend processing
        const reader = new FileReader();
        reader.onload = (e) => {
          const base64 = e.target?.result as string;
          setUploadedContent(base64);
          setEditorContent(`Uploaded: ${file.name}\n\nDocx uploaded. You can paste the plain text content here if you want it editable, or proceed directly.`);
        };
        reader.readAsDataURL(file);
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
        setStep('details');
        return;
      }

      setUploadedContent(content);
      setEditorContent(content);
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
      setStep('details');
    } catch (error) {
      console.error('Error reading file:', error);
      showAlert('Upload Failed', 'Failed to read file content. Please try again.', 'error');
    }
  };

  // Update party
  const updateParty = (index: number, field: keyof Party, value: any) => {
    const newParties = [...parties];
    newParties[index] = { ...newParties[index], [field]: value };
    setParties(newParties);
  };

  // Show alert modal
  const showAlert = (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    setAlertModal({ isOpen: true, title, message, type });
  };

  // Create contract
  const handleCreateContract = async (isDraft: boolean = false) => {
    try {
      console.log('=== Creating Contract ===');
      console.log('Selected Template:', selectedTemplate);
      console.log('Form Data:', {
        title,
        contractType,
        jurisdiction,
        parties,
        metadata,
      });

      // Validate based on creation method
      if (creationMethod === 'template' && !selectedTemplate?.externalId) {
        console.error('ERROR: No template selected!');
        console.error('selectedTemplate state:', selectedTemplate);
        console.error('Current step:', step);
        showAlert(
          'Template Required',
          'Please select a template first. Go back to step 1 to choose a template.',
          'warning'
        );
        setStep('select');
        return;
      }

      if (creationMethod === 'upload' && !editorContent.trim()) {
        showAlert(
          'Content Required',
          'Please upload a file or enter contract content before proceeding.',
          'warning'
        );
        setStep('details');
        return;
      }

      setLoading(true);

      // Build parameters object from form data
      const parameters: Record<string, any> = {
        title,
        jurisdiction,
        contractType,
        ...metadata,
      };

      // For uploaded contracts, include the content
      if (creationMethod === 'upload') {
        // Use base64 file data if user hasn't edited the placeholder text
        const isPlaceholder = editorContent.startsWith('Uploaded:') && editorContent.includes('Content will be extracted');
        parameters.uploadedContent = isPlaceholder ? uploadedContent : editorContent;
        parameters.isUploaded = true;
        parameters.originalFileName = uploadedFile?.name || 'uploaded-contract';
      }

      // CRITICAL FIX: DO NOT send parties during creation!
      // The backend uses parties array to automatically trigger signature requests
      // Store party information in parameters instead for later use
      // We'll add parties only when user clicks "Send for Signature"

      // Store parties data in parameters so we don't lose it
      if (parties.length > 0) {
        parameters.stored_parties = JSON.stringify(parties);
      }

      // Determine template ID based on creation method
      let templateIdToUse = selectedTemplate?.externalId;
      if (creationMethod === 'upload') {
        // For uploads, use first available template or a fallback
        templateIdToUse = templates[0]?.externalId || 'template-custom-001';
      }

      // Ensure templateId is defined
      if (!templateIdToUse) {
        throw new Error('Template ID is required to create a contract');
      }

      const requestPayload = {
        templateId: templateIdToUse, // Required per Swagger API
        parameters, // Template-specific parameters (includes uploaded content for uploads and stored parties)
        // NO parties array - this prevents auto-sending signature requests!
        // NO signatoriesIds - this prevents auto-sending signature requests!
      };

      console.log('=== FINAL REQUEST PAYLOAD ===');
      console.log('Full payload:', JSON.stringify(requestPayload, null, 2));
      console.log('Payload size:', JSON.stringify(requestPayload).length, 'bytes');

      const contract = await contractsService.createContract(requestPayload);

      console.log('✓ Contract created successfully:', contract);

      // Clear sessionStorage
      sessionStorage.removeItem('selectedTemplate');

      // Navigate to contract page using camelCase field
      router.push(`/dashboard/legal/contracts/${contract.externalId || contract.external_id}`);
    } catch (error: any) {
      console.error('❌ ERROR creating contract');
      console.error('Full error object:', error);
      console.error('Error properties:', {
        message: error.message,
        status: error.status,
        code: error.code,
        details: error.details,
      });

      // Try to stringify the whole error to see all properties
      try {
        console.error('Error stringified:', JSON.stringify(error, null, 2));
      } catch (e) {
        console.error('Could not stringify error');
      }

      // The API client normalizes errors, so check the normalized structure first
      let errorMessage = error.message || 'Unknown error occurred. Check console for details.';
      let errorTitle = 'Creation Failed';

      // Handle specific error codes
      if (error.code === 'contract_limit_reached') {
        errorTitle = 'Contract Limit Reached';
        errorMessage = 'You have reached your contract creation limit. Please delete some existing contracts or contact support to increase your limit.';
      }

      const errorDetails = error.details ? ` (${JSON.stringify(error.details)})` : '';

      showAlert(
        errorTitle,
        `${errorMessage}${errorDetails}`,
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  // Show login prompt if not authenticated
  if (!isAuthenticated && !authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <FileText className="w-16 h-16 mx-auto text-purple-400 mb-4" />
            <h2 className="text-2xl font-bold mb-2">Create Contract</h2>
            <p className="text-gray-400 mb-6">
              Sign in to create and manage legal contracts.
            </p>
            <LoginButton variant="primary" className="w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
            Create New Contract
          </h1>
          <p className="text-[var(--text-secondary)]">
            {step === 'select' && 'Choose a template to get started'}
            {step === 'details' && 'Enter contract details'}
            {step === 'parties' && 'Add parties and signers'}
            {step === 'review' && 'Review and create'}
          </p>
        </div>
      </div>

      {/* Progress Steps */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            {[
              { id: 'select', label: 'Select Template' },
              { id: 'details', label: 'Details' },
              { id: 'parties', label: 'Parties' },
              { id: 'review', label: 'Review' },
            ].map((s, index) => (
              <div key={s.id} className="flex items-center flex-1">
                <div
                  className={`flex items-center gap-2 ${
                    step === s.id ? 'text-purple-400' : 'text-gray-500'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      step === s.id
                        ? 'bg-purple-500 text-white'
                        : 'bg-white/5 border border-white/10'
                    }`}
                  >
                    {index + 1}
                  </div>
                  <span className="text-sm font-medium hidden md:inline">{s.label}</span>
                </div>
                {index < 3 && (
                  <div className="flex-1 h-px bg-white/10 mx-2" />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Step 1: Select Creation Method */}
      {step === 'select' && (
        <Card>
          <CardHeader>
            <CardTitle>How would you like to create your contract?</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Creation Method Selection */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <button
                onClick={() => setCreationMethod('template')}
                className={`p-6 rounded-xl border-2 transition-all ${
                  creationMethod === 'template'
                    ? 'border-purple-500 bg-purple-500/10'
                    : 'border-white/10 bg-white/5 hover:border-purple-500/50'
                }`}
              >
                <FileText className="w-12 h-12 mx-auto mb-4 text-purple-400" />
                <h3 className="font-semibold text-white mb-2">Use Template</h3>
                <p className="text-sm text-gray-400">Start with a pre-built legal template</p>
              </button>

              <button
                onClick={() => setCreationMethod('upload')}
                className={`p-6 rounded-xl border-2 transition-all ${
                  creationMethod === 'upload'
                    ? 'border-cyan-500 bg-cyan-500/10'
                    : 'border-white/10 bg-white/5 hover:border-cyan-500/50'
                }`}
              >
                <Download className="w-12 h-12 mx-auto mb-4 text-cyan-400 rotate-180" />
                <h3 className="font-semibold text-white mb-2">Upload File</h3>
                <p className="text-sm text-gray-400">Upload an existing PDF or DOCX contract</p>
              </button>

              <button
                onClick={() => router.push('/dashboard/agents/chat?agent=legal')}
                className={`p-6 rounded-xl border-2 transition-all ${
                  creationMethod === 'ai'
                    ? 'border-green-500 bg-green-500/10'
                    : 'border-white/10 bg-white/5 hover:border-green-500/50'
                }`}
              >
                <img src="/logo-white.png" alt="" className="w-12 h-12 mx-auto mb-4" />
                <h3 className="font-semibold text-white mb-2">Pagga AI</h3>
                <p className="text-sm text-gray-400">Generate with AI help</p>
              </button>
            </div>

            {/* Template Selection */}
            {creationMethod === 'template' && (
              <>
            {/* Loading State */}
            {loadingTemplates && (
              <div className="text-center py-12">
                <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-4" />
                <p className="text-gray-400">Loading templates from API...</p>
              </div>
            )}

            {/* Error State */}
            {!loadingTemplates && templatesError && (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-full bg-red-500/10 border-2 border-red-500/20 flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-8 h-8 text-red-400" />
                </div>
                <h3 className="text-lg font-semibold text-red-400 mb-2">Failed to Load Templates</h3>
                <p className="text-gray-400 mb-6">{templatesError}</p>
                <Button variant="primary" onClick={() => window.location.reload()}>
                  Retry
                </Button>
              </div>
            )}

            {/* Empty State */}
            {!loadingTemplates && !templatesError && templates.length === 0 && (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-full bg-purple-500/10 border-2 border-purple-500/20 flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-8 h-8 text-purple-400" />
                </div>
                <h3 className="text-lg font-semibold mb-2">No Templates Available</h3>
                <p className="text-gray-400 mb-6">
                  No templates found in the API. Please contact support or check your backend.
                </p>
              </div>
            )}

            {/* Templates Grid */}
            {!loadingTemplates && !templatesError && templates.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {templates.map((template) => (
                  <div
                    key={template.id}
                    onClick={() => {
                      console.log('=== Template Clicked ===');
                      console.log('Full template object:', JSON.stringify(template, null, 2));
                      console.log('Template ID:', template.id);
                      console.log('Template externalId:', template.externalId);
                      console.log('Template name:', template.name);

                      // Validate template before setting
                      if (!template.externalId || !template.name) {
                        console.error('ERROR: Invalid template data!', template);
                        showAlert(
                          'Invalid Template',
                          'This template is missing required data. Please try another template or contact support.',
                          'error'
                        );
                        return;
                      }

                      // Set template state
                      setSelectedTemplate(template);
                      if (template.category) {
                        setContractType(template.category);
                      }
                      setStep('details');
                      console.log('✓ Template state set successfully');
                      console.log('✓ Moving to details step');
                    }}
                    className="p-6 rounded-lg border border-white/10 hover:border-purple-500/50 transition-all cursor-pointer group bg-white/5 hover:bg-white/10"
                  >
                    <div className="flex items-start gap-4 mb-3">
                      <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                        <FileText className="w-6 h-6 text-purple-400" />
                      </div>
                      <div className="flex-1">
                        <div className="font-semibold text-white text-lg mb-2">{template.name}</div>
                        <div className="text-sm text-gray-400 leading-relaxed">
                          {template.description || 'No description'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-4">
                      <Badge variant="default">{template.category}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
              </>
            )}

            {/* Upload Section */}
            {creationMethod === 'upload' && (
              <div className="max-w-xl mx-auto">
                <input
                  type="file"
                  id="file-upload"
                  accept=".pdf,.docx,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <label
                  htmlFor="file-upload"
                  className="block p-12 border-2 border-dashed border-white/20 rounded-xl hover:border-cyan-500/50 transition-all cursor-pointer bg-white/5 hover:bg-white/10 text-center"
                >
                  <Download className="w-16 h-16 mx-auto mb-4 text-cyan-400 rotate-180" />
                  <h3 className="text-xl font-semibold text-white mb-2">Upload Contract File</h3>
                  <p className="text-gray-400 mb-4">
                    Click to browse or drag and drop your file here
                  </p>
                  <p className="text-sm text-gray-500">
                    Supported formats: PDF, DOCX, TXT (max 10MB)
                  </p>
                </label>
                {uploadedFile && (
                  <div className="mt-4 p-4 rounded-lg bg-cyan-500/10 border border-cyan-500/30">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-cyan-400" />
                      <div className="flex-1">
                        <div className="font-medium text-white">{uploadedFile.name}</div>
                        <div className="text-sm text-gray-400">
                          {(uploadedFile.size / 1024).toFixed(2)} KB
                        </div>
                      </div>
                      <CheckCircle className="w-5 h-5 text-green-400" />
                    </div>
                  </div>
                )}
              </div>
            )}

          </CardContent>
        </Card>
      )}

      {/* Step 2: Contract Details */}
      {step === 'details' && (
        <Card>
          <CardHeader>
            <CardTitle>Contract Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {selectedTemplate && (
                <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
                  <div className="text-sm text-purple-300 mb-1">Selected Template</div>
                  <div className="font-medium">{selectedTemplate.name}</div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-2">Contract Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Employment Agreement - John Doe"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Contract Type *</label>
                <select
                  value={contractType}
                  onChange={(e) => setContractType(e.target.value as TemplateCategory)}
                  className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
                >
                  <option value="SAFE">SAFE Agreement</option>
                  <option value="NDA">NDA</option>
                  <option value="EMPLOYMENT">Employment Agreement</option>
                  <option value="CONSULTING">Consulting Agreement</option>
                  <option value="ADVISOR">Advisor Agreement</option>
                  <option value="SERVICE_AGREEMENT">Service Agreement</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Jurisdiction</label>
                <Input
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="e.g., Delaware, California"
                />
              </div>

              {/* Contract Content Editor (for uploaded files) */}
              {creationMethod === 'upload' && (
                <div>
                  <label className="block text-sm font-medium mb-2">Contract Content *</label>
                  <textarea
                    value={editorContent}
                    onChange={(e) => setEditorContent(e.target.value)}
                    placeholder="Paste or edit your contract content here..."
                    className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white min-h-[400px] font-mono text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Edit your contract content directly. You can modify any section before proceeding.
                  </p>
                </div>
              )}

              {/* Custom Fields from Template */}
              {creationMethod === 'template' && selectedTemplate?.fields && selectedTemplate.fields.length > 0 && (
                <div>
                  <h3 className="font-medium mb-3">Template Fields</h3>
                  <div className="space-y-3">
                    {selectedTemplate.fields.map((field) => (
                      <div key={field.name}>
                        <label className="block text-sm font-medium mb-2">
                          {field.label}
                          {field.required && ' *'}
                        </label>
                        {field.type === 'textarea' ? (
                          <textarea
                            value={metadata[field.name] || ''}
                            onChange={(e) =>
                              setMetadata({ ...metadata, [field.name]: e.target.value })
                            }
                            placeholder={field.placeholder}
                            className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white min-h-[100px]"
                          />
                        ) : field.type === 'select' && field.options ? (
                          <select
                            value={metadata[field.name] || ''}
                            onChange={(e) =>
                              setMetadata({ ...metadata, [field.name]: e.target.value })
                            }
                            className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
                          >
                            <option value="">Select...</option>
                            {field.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Input
                            type={field.type}
                            value={metadata[field.name] || ''}
                            onChange={(e) =>
                              setMetadata({ ...metadata, [field.name]: e.target.value })
                            }
                            placeholder={field.placeholder}
                          />
                        )}
                        {field.help_text && (
                          <p className="text-xs text-gray-500 mt-1">{field.help_text}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setStep('select')}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setStep('parties')}
                  disabled={!title}
                >
                  Next: Add Parties
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Parties */}
      {step === 'parties' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Add Parties & Signers</CardTitle>
              <Button variant="secondary" size="sm" onClick={addParty}>
                <UserPlus className="w-4 h-4" />
                Add Party
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {parties.map((party, index) => (
                <div
                  key={index}
                  className="p-4 rounded-lg border border-white/10 bg-white/5"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      {party.role === 'COMPANY' ? (
                        <Building2 className="w-5 h-5 text-purple-400" />
                      ) : (
                        <User className="w-5 h-5 text-cyan-400" />
                      )}
                      <span className="font-medium">Party {index + 1}</span>
                    </div>
                    {index > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeParty(index)}
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </Button>
                    )}
                  </div>

                  {/* Company Selector */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-2 text-gray-300">
                      Select from Companies (Optional)
                    </label>
                    <select
                      onChange={(e) => selectCompanyForParty(index, e.target.value)}
                      className="w-full px-4 py-2 rounded-lg bg-[#14152E] border border-white/10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      disabled={loadingCompanies}
                    >
                      <option value="">Manual Entry</option>
                      {companies.map((company) => (
                        <option key={company.id} value={company.externalId}>
                          {company.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Role *</label>
                      <select
                        value={party.role}
                        onChange={(e) =>
                          updateParty(index, 'role', e.target.value as PartyRole)
                        }
                        className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white"
                      >
                        <option value="COMPANY">Company</option>
                        <option value="INVESTOR">Investor</option>
                        <option value="EMPLOYEE">Employee</option>
                        <option value="CONTRACTOR">Contractor</option>
                        <option value="ADVISOR">Advisor</option>
                        <option value="COUNTERPARTY">Counterparty</option>
                        <option value="WITNESS">Witness</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Name *</label>
                      <Input
                        value={party.name}
                        onChange={(e) => updateParty(index, 'name', e.target.value)}
                        placeholder="Full name"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Email *</label>
                      <Input
                        type="email"
                        value={party.email}
                        onChange={(e) => updateParty(index, 'email', e.target.value)}
                        placeholder="email@example.com"
                        className={
                          party.email && !isValidEmail(party.email)
                            ? 'border-red-500 focus:border-red-500'
                            : ''
                        }
                      />
                      {party.email && !isValidEmail(party.email) && (
                        <p className="text-xs text-red-400 mt-1">
                          Please enter a valid email address
                        </p>
                      )}
                    </div>

                    {party.role === 'COMPANY' && (
                      <div>
                        <label className="block text-sm font-medium mb-2">
                          Entity Name
                        </label>
                        <Input
                          value={party.entity_name || ''}
                          onChange={(e) =>
                            updateParty(index, 'entity_name', e.target.value)
                          }
                          placeholder="Company legal name"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}

              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setStep('details')}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setStep('review')}
                  disabled={parties.some((p) => !p.name || !p.email || !isValidEmail(p.email))}
                >
                  Next: Review
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Review & Create */}
      {step === 'review' && (
        <Card>
          <CardHeader>
            <CardTitle>Review & Create</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Template Warning — only relevant for template mode */}
            {creationMethod === 'template' && (!selectedTemplate || !selectedTemplate.externalId) && (
              <div className="mb-6 p-4 rounded-lg bg-red-500/10 border-2 border-red-500/30">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-red-400 mb-1">Template Missing</div>
                    <div className="text-sm text-red-300">
                      No template is currently selected. Please go back to step 1 and select a template before proceeding.
                    </div>
                  </div>
                </div>
              </div>
            )}
            {/* Upload mode info */}
            {creationMethod === 'upload' && uploadedFile && (
              <div className="mb-6 p-4 rounded-lg bg-cyan-500/10 border border-cyan-500/30">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-cyan-400 flex-shrink-0" />
                  <div className="text-sm text-cyan-300">
                    Uploading <span className="font-semibold">{uploadedFile.name}</span> as a custom contract.
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-6">
              {/* Contract Details */}
              <div>
                <h3 className="font-medium mb-3">Contract Details</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">Title:</span>
                    <span className="font-medium">{title}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">Type:</span>
                    <span className="font-medium">{contractType}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">Jurisdiction:</span>
                    <span className="font-medium">{jurisdiction}</span>
                  </div>
                  {selectedTemplate && (
                    <div className="flex justify-between items-center">
                      <span className="text-gray-400">Template:</span>
                      <span className="font-medium">{selectedTemplate.name}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Parties */}
              <div>
                <h3 className="font-medium mb-3">Parties ({parties.length})</h3>
                <div className="space-y-3">
                  {parties.map((party, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-3 rounded-lg bg-white/5 border border-white/10"
                    >
                      {party.role === 'COMPANY' ? (
                        <Building2 className="w-5 h-5 text-purple-400" />
                      ) : (
                        <User className="w-5 h-5 text-cyan-400" />
                      )}
                      <div className="flex-1">
                        <div className="font-medium">{party.name}</div>
                        <div className="text-xs text-gray-400">{party.email}</div>
                      </div>
                      <span className="text-xs font-medium text-gray-400 uppercase">{party.role}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setStep('parties')}>
                  Back
                </Button>
                <div className="flex-1" />
                <Button
                  variant="ghost"
                  onClick={() => handleCreateContract(true)}
                  disabled={loading || (creationMethod === 'template' && !selectedTemplate?.externalId)}
                >
                  <Save className="w-4 h-4" />
                  Save as Draft
                </Button>
                <Button
                  variant="primary"
                  onClick={() => handleCreateContract(false)}
                  disabled={loading || (creationMethod === 'template' && !selectedTemplate?.externalId)}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <img src="/logo-white.png" alt="Pagga" className="w-4 h-4 object-contain" />
                      Create Contract
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alert Modal */}
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal({ ...alertModal, isOpen: false })}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
      />
    </div>
  );
}
