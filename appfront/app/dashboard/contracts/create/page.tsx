'use client';

import { useState, useEffect, use } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, FileSignature, Loader2, CheckCircle, ChevronRight, ChevronLeft, X } from 'lucide-react';
import { contractsService } from '@/lib/api/contracts';
import { useToast } from '@/components/ui/toast';

export default function CreateContractPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const searchParams = useSearchParams();

  // Pre-filled from URL query params (when coming from partner page)
  const partyFromUrl = searchParams.get('party') || '';
  const emailFromUrl = searchParams.get('email') || '';

  const [contractKey, setContractKey] = useState('');
  const [counterparty, setCounterparty] = useState(partyFromUrl);
  const [counterpartyEmail, setCounterpartyEmail] = useState(emailFromUrl);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Service Agreement');
  const [isCreating, setIsCreating] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  // Multi-step context wizard
  const [showContextWizard, setShowContextWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);

  // Dynamic context fields that adapt to contract category
  const [contextFields, setContextFields] = useState<Record<string, string>>({});

  const categories = [
    'Service Agreement',
    'NDA',
    'Partnership Agreement',
    'Employment Contract',
    'Consulting Agreement',
    'License Agreement',
    'Other',
  ];

  // Category-specific question configurations
  const categoryQuestions: Record<string, any> = {
    'NDA': {
      totalSteps: 3,
      steps: [
        {
          title: 'NDA Details',
          fields: [
            { id: 'ndaType', label: 'Is this a mutual or one-way NDA?', type: 'text', placeholder: 'e.g., Mutual NDA (both parties share confidential info)' },
            { id: 'disclosingParty', label: 'Who is the disclosing party?', type: 'text', placeholder: 'e.g., Your company name' },
          ]
        },
        {
          title: 'Protected Information',
          fields: [
            { id: 'confidentialInfo', label: 'What type of information needs protection?', type: 'textarea', placeholder: 'e.g., Trade secrets, business strategies, customer data, technical specifications', rows: 4 },
          ]
        },
        {
          title: 'Term & Requirements',
          fields: [
            { id: 'ndaDuration', label: 'How long should confidentiality last?', type: 'text', placeholder: 'e.g., 2 years, 5 years, indefinite' },
            { id: 'specialRequirements', label: 'Any special requirements or exceptions?', type: 'textarea', placeholder: 'e.g., Return of materials upon termination, permitted disclosures', rows: 4 },
          ]
        },
      ]
    },
    'Service Agreement': {
      totalSteps: 4,
      steps: [
        {
          title: 'Company Information',
          fields: [
            { id: 'companyName', label: 'What\'s your company name?', type: 'text', placeholder: 'e.g., TechCorp Inc.' },
            { id: 'industry', label: 'What industry are you in?', type: 'text', placeholder: 'e.g., SaaS, Manufacturing, Consulting' },
          ]
        },
        {
          title: 'Services',
          fields: [
            { id: 'serviceType', label: 'What services does this agreement cover?', type: 'textarea', placeholder: 'e.g., Software development, ongoing maintenance and support', rows: 4 },
          ]
        },
        {
          title: 'Payment & Timeline',
          fields: [
            { id: 'paymentTerms', label: 'What are the payment terms?', type: 'text', placeholder: 'e.g., $10,000/month, Net 30 days' },
            { id: 'timeline', label: 'What\'s the timeline or duration?', type: 'text', placeholder: 'e.g., 6 months, ongoing with 30-day notice' },
          ]
        },
        {
          title: 'Additional Requirements',
          fields: [
            { id: 'specialRequirements', label: 'Any special requirements or clauses needed?', type: 'textarea', placeholder: 'e.g., Need confidentiality clause, IP ownership must transfer to client', rows: 5 },
          ]
        },
      ]
    },
    'Employment Contract': {
      totalSteps: 4,
      steps: [
        {
          title: 'Position Details',
          fields: [
            { id: 'jobTitle', label: 'What is the job title?', type: 'text', placeholder: 'e.g., Senior Software Engineer' },
            { id: 'department', label: 'Which department?', type: 'text', placeholder: 'e.g., Engineering, Sales, Marketing' },
          ]
        },
        {
          title: 'Compensation',
          fields: [
            { id: 'salary', label: 'What is the salary?', type: 'text', placeholder: 'e.g., $120,000/year, $60/hour' },
            { id: 'benefits', label: 'What benefits are included?', type: 'textarea', placeholder: 'e.g., Health insurance, 401k matching, stock options, PTO', rows: 4 },
          ]
        },
        {
          title: 'Employment Terms',
          fields: [
            { id: 'startDate', label: 'What is the start date?', type: 'text', placeholder: 'e.g., March 1, 2026, As soon as possible' },
            { id: 'employmentType', label: 'Full-time or part-time?', type: 'text', placeholder: 'e.g., Full-time, Part-time (20 hours/week)' },
          ]
        },
        {
          title: 'Additional Terms',
          fields: [
            { id: 'specialRequirements', label: 'Any special clauses or requirements?', type: 'textarea', placeholder: 'e.g., Remote work policy, non-compete clause, probation period', rows: 5 },
          ]
        },
      ]
    },
    'Partnership Agreement': {
      totalSteps: 4,
      steps: [
        {
          title: 'Partnership Structure',
          fields: [
            { id: 'partnershipType', label: 'What type of partnership?', type: 'text', placeholder: 'e.g., General partnership, Limited partnership, LLC' },
            { id: 'businessPurpose', label: 'What is the business purpose?', type: 'textarea', placeholder: 'e.g., Develop and sell SaaS products for small businesses', rows: 3 },
          ]
        },
        {
          title: 'Equity & Ownership',
          fields: [
            { id: 'equitySplit', label: 'How is equity split among partners?', type: 'text', placeholder: 'e.g., 50/50, 60/40, Equal shares' },
            { id: 'capitalContribution', label: 'What are the capital contributions?', type: 'textarea', placeholder: 'e.g., Partner A: $50k cash, Partner B: $30k + equipment', rows: 3 },
          ]
        },
        {
          title: 'Roles & Decision Making',
          fields: [
            { id: 'partnerRoles', label: 'What are each partner\'s roles and responsibilities?', type: 'textarea', placeholder: 'e.g., Partner A: Operations & sales, Partner B: Product development', rows: 4 },
            { id: 'decisionMaking', label: 'How will major decisions be made?', type: 'text', placeholder: 'e.g., Unanimous consent, Majority vote, Managing partner decides' },
          ]
        },
        {
          title: 'Additional Terms',
          fields: [
            { id: 'specialRequirements', label: 'Any other important terms?', type: 'textarea', placeholder: 'e.g., Profit distribution schedule, buy-out provisions, dispute resolution', rows: 5 },
          ]
        },
      ]
    },
    'Consulting Agreement': {
      totalSteps: 4,
      steps: [
        {
          title: 'Consultant Information',
          fields: [
            { id: 'consultantName', label: 'Consultant or consulting firm name?', type: 'text', placeholder: 'e.g., Jane Doe Consulting LLC' },
            { id: 'expertise', label: 'Area of expertise?', type: 'text', placeholder: 'e.g., Marketing strategy, Financial planning, IT security' },
          ]
        },
        {
          title: 'Scope of Work',
          fields: [
            { id: 'serviceType', label: 'What consulting services will be provided?', type: 'textarea', placeholder: 'e.g., Market analysis, strategic planning sessions, monthly reports', rows: 4 },
          ]
        },
        {
          title: 'Compensation & Timeline',
          fields: [
            { id: 'paymentTerms', label: 'How will the consultant be compensated?', type: 'text', placeholder: 'e.g., $200/hour, $5,000/month retainer, Project fee of $15,000' },
            { id: 'timeline', label: 'What is the engagement period?', type: 'text', placeholder: 'e.g., 3-month engagement, 6 months with option to extend' },
          ]
        },
        {
          title: 'Additional Requirements',
          fields: [
            { id: 'specialRequirements', label: 'Any special requirements?', type: 'textarea', placeholder: 'e.g., Confidentiality required, deliverables schedule, IP ownership', rows: 5 },
          ]
        },
      ]
    },
    'License Agreement': {
      totalSteps: 4,
      steps: [
        {
          title: 'Licensed Property',
          fields: [
            { id: 'licensedProperty', label: 'What is being licensed?', type: 'textarea', placeholder: 'e.g., Software, Patent, Trademark, Copyrighted content', rows: 3 },
            { id: 'licenseType', label: 'What type of license?', type: 'text', placeholder: 'e.g., Exclusive, Non-exclusive, Perpetual, Term-limited' },
          ]
        },
        {
          title: 'Scope & Territory',
          fields: [
            { id: 'licenseScope', label: 'What can the licensee do with it?', type: 'textarea', placeholder: 'e.g., Use in commercial products, Distribute to end users, Modify and create derivatives', rows: 4 },
            { id: 'territory', label: 'What geographic territory?', type: 'text', placeholder: 'e.g., Worldwide, United States only, Europe' },
          ]
        },
        {
          title: 'Royalties & Payment',
          fields: [
            { id: 'paymentTerms', label: 'What are the royalty/payment terms?', type: 'textarea', placeholder: 'e.g., 5% of gross sales, $10,000 upfront + 3% royalty, Annual fee of $50,000', rows: 3 },
            { id: 'timeline', label: 'What is the license duration?', type: 'text', placeholder: 'e.g., 5 years with renewal option, Perpetual, Until patent expiration' },
          ]
        },
        {
          title: 'Additional Terms',
          fields: [
            { id: 'specialRequirements', label: 'Any other important terms?', type: 'textarea', placeholder: 'e.g., Quality control requirements, termination conditions, sublicensing rights', rows: 5 },
          ]
        },
      ]
    },
    'Other': {
      totalSteps: 3,
      steps: [
        {
          title: 'Agreement Details',
          fields: [
            { id: 'agreementPurpose', label: 'What is the purpose of this agreement?', type: 'textarea', placeholder: 'e.g., Describe what this agreement will cover', rows: 4 },
          ]
        },
        {
          title: 'Key Terms',
          fields: [
            { id: 'keyTerms', label: 'What are the main terms and conditions?', type: 'textarea', placeholder: 'e.g., Obligations, deliverables, payment, timeline', rows: 5 },
          ]
        },
        {
          title: 'Special Requirements',
          fields: [
            { id: 'specialRequirements', label: 'Any special clauses or requirements?', type: 'textarea', placeholder: 'e.g., Specific legal requirements, industry standards, compliance needs', rows: 5 },
          ]
        },
      ]
    },
  };

  const handleCompleteWizard = () => {
    // Build context from dynamic fields
    const contextParts: string[] = [];
    Object.entries(contextFields).forEach(([key, value]) => {
      if (value && value.trim()) {
        // Create readable labels from field IDs
        const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
        contextParts.push(`${label}: ${value}`);
      }
    });

    setDescription(contextParts.join(' | '));
    setShowContextWizard(false);
    setWizardStep(1);
    setContextFields({}); // Reset fields
    showToast('Context saved! AI agents will use this information.', 'success');
  };

  // Get current category configuration
  const getCurrentConfig = () => {
    return categoryQuestions[category] || categoryQuestions['Other'];
  };

  const getCurrentStep = () => {
    const config = getCurrentConfig();
    return config.steps[wizardStep - 1] || config.steps[0];
  };

  const getTotalSteps = () => {
    return getCurrentConfig().totalSteps;
  };

  const handleCreate = async () => {
    if (!contractKey.trim() || !counterparty.trim()) {
      showToast('Please fill in required fields (Contract Name and Counterparty)', 'error');
      return;
    }

    setIsCreating(true);
    try {
      // Map category to template ID placeholder
      // TODO: Replace with actual template selection once templates are configured
      const templateId = 'generic-agreement-template';

      // Build parameters object with contract details
      const parameters: Record<string, any> = {
        contractName: contractKey.trim(),
        category: category,
        description: description.trim() || '',
        // Store counterparty info in parameters for later use
        // Don't add to parties array yet - that triggers signature requests!
        counterparty_name: counterparty.trim(),
        counterparty_email: counterpartyEmail.trim() || '',
      };

      // CRITICAL FIX: DO NOT send parties array during creation!
      // The backend uses parties array to automatically trigger signature requests
      // We'll add parties only when user clicks "Send for Signature"
      // For now, create contract WITHOUT parties to prevent auto-send

      const contract = await contractsService.createContract({
        templateId,
        contractKey: contractKey.trim(),
        parameters,
        // NO parties array - this prevents auto-sending signature requests!
        // NO signatoriesIds - this prevents auto-sending signature requests!
      });

      setCreatedId(contract.externalId);
      showToast(`Contract "${contractKey}" created as DRAFT! Review and edit before sending for signature.`, 'success');

      // Redirect to contract detail page for review, editing, and AI suggestions
      setTimeout(() => {
        router.push(`/dashboard/contracts/${contract.externalId}`);
      }, 1500);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Failed to create contract';

      // Show helpful error for missing templates
      if (msg.includes('template') || msg.includes('Template')) {
        showToast('Contract templates not configured. Please set up templates first.', 'error');
      } else {
        showToast(`Error: ${msg}`, 'error');
      }
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => router.back()}
            className="text-[#94A3B8] hover:text-[#F1F5F9] mb-4 flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-xl flex items-center justify-center">
              <FileSignature className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-[#F1F5F9]">Create New Agreement</h1>
          </div>
          <p className="text-[#64748B]">Create a contract or agreement with a partner</p>
        </div>

        {!createdId ? (
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardHeader>
              <CardTitle className="text-[#F1F5F9]">Contract Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Contract Name */}
              <div>
                <label className="block text-sm font-medium text-[#94A3B8] mb-1.5">
                  Contract Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={contractKey}
                  onChange={(e) => setContractKey(e.target.value)}
                  placeholder="e.g., Service Agreement Q1 2024"
                  className="w-full px-4 py-2.5 bg-[#0B1426] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] text-sm placeholder:text-[#475569] focus:outline-none focus:border-blue-500/60 transition-colors"
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-[#94A3B8] mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#0B1426] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] text-sm focus:outline-none focus:border-blue-500/60 transition-colors cursor-pointer"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Counterparty */}
              <div>
                <label className="block text-sm font-medium text-[#94A3B8] mb-1.5">
                  Counterparty <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={counterparty}
                  onChange={(e) => setCounterparty(e.target.value)}
                  placeholder="Company or person name"
                  className="w-full px-4 py-2.5 bg-[#0B1426] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] text-sm placeholder:text-[#475569] focus:outline-none focus:border-blue-500/60 transition-colors"
                />
              </div>

              {/* Counterparty Email */}
              <div>
                <label className="block text-sm font-medium text-[#94A3B8] mb-1.5">
                  Counterparty Email (optional)
                </label>
                <input
                  type="email"
                  value={counterpartyEmail}
                  onChange={(e) => setCounterpartyEmail(e.target.value)}
                  placeholder="contact@company.com"
                  className="w-full px-4 py-2.5 bg-[#0B1426] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] text-sm placeholder:text-[#475569] focus:outline-none focus:border-blue-500/60 transition-colors"
                />
              </div>

              {/* Context for AI */}
              <div>
                <label className="block text-sm font-medium text-[#94A3B8] mb-1.5">
                  Company & Agreement Context
                  <span className="text-xs font-normal text-[#64748B] ml-2">(AI agents will use this)</span>
                </label>

                {description ? (
                  <div className="relative">
                    <div className="w-full px-4 py-3 bg-[#0B1426] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] text-sm min-h-[80px]">
                      {description}
                    </div>
                    <button
                      onClick={() => {
                        // Parse existing description back to contextFields
                        const parts = description.split(' | ');
                        const fields: Record<string, string> = {};
                        parts.forEach(part => {
                          const colonIndex = part.indexOf(': ');
                          if (colonIndex > 0) {
                            const key = part.substring(0, colonIndex).trim();
                            const value = part.substring(colonIndex + 2).trim();
                            // Convert label back to camelCase field ID
                            const fieldId = key.charAt(0).toLowerCase() + key.slice(1).replace(/ /g, '');
                            fields[fieldId] = value;
                          }
                        });
                        setContextFields(fields);
                        setShowContextWizard(true);
                      }}
                      className="absolute top-2 right-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs rounded-lg transition-colors"
                    >
                      Edit Context
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowContextWizard(true)}
                    className="w-full px-4 py-8 bg-[#0B1426] border-2 border-dashed border-[#1E3A5F] hover:border-purple-500/60 rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] transition-all text-sm flex flex-col items-center gap-3 group"
                  >
                    <div className="w-12 h-12 rounded-full bg-purple-500/10 group-hover:bg-purple-500/20 flex items-center justify-center transition-colors">
                      <img src="/logo-white.png" alt="Pagga" className="w-7 h-7 object-contain" />
                    </div>
                    <div>
                      <p className="font-medium mb-1">Add Context for AI Legal Agents</p>
                      <p className="text-xs text-[#64748B]">Answer a few quick questions to help AI tailor legal suggestions</p>
                    </div>
                  </button>
                )}
              </div>

              {/* Pre-filled info indicator */}
              {(partyFromUrl || emailFromUrl) && (
                <div className="flex items-start gap-2 p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                  <CheckCircle className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-blue-400">
                    Pre-filled from partner profile: <strong>{partyFromUrl}</strong>
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => router.back()}
                >
                  Cancel
                </Button>
                <button
                  onClick={handleCreate}
                  disabled={isCreating || !contractKey.trim() || !counterparty.trim()}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white rounded-xl py-2.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <FileSignature className="w-4 h-4" />
                      Create Agreement
                    </>
                  )}
                </button>
              </div>
            </CardContent>
          </Card>
        ) : (
          /* Success state */
          <Card className="bg-[#111B2E] border-[#1E3A5F]">
            <CardContent className="py-12 text-center">
              <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8 text-green-400" />
              </div>
              <h2 className="text-2xl font-bold text-[#F1F5F9] mb-2">Contract Created!</h2>
              <p className="text-[#64748B] mb-6">
                "{contractKey}" has been created successfully.
              </p>
              <Button onClick={() => router.push('/dashboard/contracts')}>
                View All Contracts
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Context Wizard Modal */}
        {showContextWizard && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
            <Card className="max-w-2xl w-full bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader className="flex flex-row items-center justify-between border-b border-[#1E3A5F] pb-4">
                <div>
                  <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                    <img src="/logo-white.png" alt="Pagga" className="w-5 h-5 object-contain" />
                    AI Context Builder
                  </CardTitle>
                  <p className="text-sm text-[#64748B] mt-1">
                    Step {wizardStep} of {getTotalSteps()} • {category}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowContextWizard(false);
                    setWizardStep(1);
                    setContextFields({});
                  }}
                  className="text-[#64748B] hover:text-[#F1F5F9] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </CardHeader>

              <CardContent className="pt-6">
                {/* Dynamic step rendering based on category */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-[#F1F5F9] mb-4">
                    {getCurrentStep().title}
                  </h3>

                  {getCurrentStep().fields.map((field: any) => (
                    <div key={field.id}>
                      <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
                        {field.label}
                      </label>
                      {field.type === 'textarea' ? (
                        <textarea
                          value={contextFields[field.id] || ''}
                          onChange={(e) => setContextFields({ ...contextFields, [field.id]: e.target.value })}
                          placeholder={field.placeholder}
                          rows={field.rows || 4}
                          className="w-full px-4 py-3 bg-[#0B1426] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] placeholder:text-[#475569] focus:outline-none focus:border-purple-500/60 resize-none"
                        />
                      ) : (
                        <input
                          type={field.type}
                          value={contextFields[field.id] || ''}
                          onChange={(e) => setContextFields({ ...contextFields, [field.id]: e.target.value })}
                          placeholder={field.placeholder}
                          className="w-full px-4 py-3 bg-[#0B1426] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] placeholder:text-[#475569] focus:outline-none focus:border-purple-500/60"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {/* Navigation */}
                <div className="flex gap-3 mt-8">
                  {wizardStep > 1 && (
                    <Button
                      variant="outline"
                      onClick={() => setWizardStep(wizardStep - 1)}
                      className="flex-1"
                    >
                      <ChevronLeft className="w-4 h-4 mr-2" />
                      Previous
                    </Button>
                  )}

                  {wizardStep < getTotalSteps() ? (
                    <Button
                      onClick={() => setWizardStep(wizardStep + 1)}
                      className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
                    >
                      Next
                      <ChevronRight className="w-4 h-4 ml-2" />
                    </Button>
                  ) : (
                    <Button
                      onClick={handleCompleteWizard}
                      className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Complete
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
