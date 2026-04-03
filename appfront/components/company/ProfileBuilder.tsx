'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  FileUp, FileText, Code, Upload, Check, X, ChevronRight, ChevronLeft,
  Building2, Sparkles, Users, Target, Globe, DollarSign, Shield
} from 'lucide-react';

interface ProfileBuilderProps {
  onComplete: (profile: any) => void;
  onCancel?: () => void;
  initialData?: any;
}

export function ProfileBuilder({ onComplete, onCancel, initialData = {} }: ProfileBuilderProps) {
  const [method, setMethod] = useState<'questionnaire' | 'file' | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [showJsonInput, setShowJsonInput] = useState(false);

  const [profile, setProfile] = useState({
    legalName: initialData.legalName || '',
    dba: initialData.dba || '',
    industry: initialData.industry || '',
    businessType: initialData.businessType || '',
    einTin: initialData.einTin || '',
    incorporationDate: initialData.incorporationDate || '',
    incorporationState: initialData.incorporationState || '',
    businessAddress: initialData.businessAddress || {
      street: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'United States',
    },
    isWeb3Native: initialData.isWeb3Native || false,
    blockchains: initialData.blockchains || [],
    walletAddresses: initialData.walletAddresses || {},
    primaryTokens: initialData.primaryTokens || [],
    hasSmartContracts: initialData.hasSmartContracts || false,
    contractAddresses: initialData.contractAddresses || [],
    employeeCount: initialData.employeeCount || '',
    annualRevenue: initialData.annualRevenue || '',
    fundingStage: initialData.fundingStage || '',
    fundingTotal: initialData.fundingTotal || '',
    primaryGoals: initialData.primaryGoals || [],
    complianceNeeds: initialData.complianceNeeds || [],
    paymentProcessing: initialData.paymentProcessing || false,
    multiCurrencySupport: initialData.multiCurrencySupport || false,
    preferredCurrencies: initialData.preferredCurrencies || [],
    automationPriorities: initialData.automationPriorities || [],
    primaryContactName: initialData.primaryContactName || '',
    primaryContactEmail: initialData.primaryContactEmail || '',
    primaryContactPhone: initialData.primaryContactPhone || '',
    techContactEmail: initialData.techContactEmail || '',
    financeContactEmail: initialData.financeContactEmail || '',
    website: initialData.website || '',
    linkedinUrl: initialData.linkedinUrl || '',
  });

  const questionSections = [
    {
      title: 'Basic Information',
      icon: Building2,
      fields: [
        { id: 'legalName', label: 'Legal Company Name', type: 'text', required: true },
        { id: 'dba', label: 'DBA / Trading As', type: 'text' },
        { id: 'industry', label: 'Industry', type: 'select', options: ['Technology', 'Finance', 'Healthcare', 'Retail', 'Manufacturing', 'Real Estate', 'Other'] },
        { id: 'businessType', label: 'Business Type', type: 'select', options: ['LLC', 'Corporation', 'S-Corp', 'Partnership', 'Sole Proprietorship', 'DAO', 'Foundation'] },
        { id: 'einTin', label: 'EIN/TIN', type: 'text' },
      ]
    },
    {
      title: 'Web3 & Blockchain',
      icon: Sparkles,
      fields: [
        { id: 'isWeb3Native', label: 'Is your company Web3-native?', type: 'boolean' },
        { id: 'blockchains', label: 'Operating Blockchains', type: 'multi-select', options: ['Ethereum', 'Polygon', 'Arbitrum', 'Optimism', 'Base', 'Solana', 'Avalanche'], showIf: 'isWeb3Native' },
        { id: 'hasSmartContracts', label: 'Deployed Smart Contracts?', type: 'boolean', showIf: 'isWeb3Native' },
      ]
    },
    {
      title: 'Company Size & Financials',
      icon: DollarSign,
      fields: [
        { id: 'employeeCount', label: 'Number of Employees', type: 'select', options: ['1-10', '11-50', '51-200', '201-500', '500+'] },
        { id: 'annualRevenue', label: 'Annual Revenue', type: 'select', options: ['< $100K', '$100K - $1M', '$1M - $10M', '$10M - $50M', '$50M+'] },
        { id: 'fundingStage', label: 'Funding Stage', type: 'select', options: ['Bootstrap', 'Pre-seed', 'Seed', 'Series A', 'Series B+', 'Public'] },
      ]
    },
    {
      title: 'Goals & Automation',
      icon: Target,
      fields: [
        { id: 'primaryGoals', label: 'Primary Goals', type: 'multi-select', options: ['Automate compliance', 'Streamline operations', 'Reduce costs', 'Scale globally', 'Improve cash flow'] },
        { id: 'automationPriorities', label: 'Automation Priorities', type: 'multi-select', options: ['Legal contracts', 'Invoicing', 'Payroll', 'Compliance reporting', 'Financial analytics'] },
      ]
    },
    {
      title: 'Contact Information',
      icon: Globe,
      fields: [
        { id: 'primaryContactName', label: 'Primary Contact Name', type: 'text', required: true },
        { id: 'primaryContactEmail', label: 'Primary Contact Email', type: 'email', required: true },
        { id: 'website', label: 'Company Website', type: 'text' },
      ]
    }
  ];

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadedFile(file);
    setIsProcessing(true);

    try {
      const text = await file.text();
      let data;

      if (file.name.endsWith('.json')) {
        data = JSON.parse(text);
      } else if (file.name.endsWith('.csv')) {
        const lines = text.split('\n');
        const headers = lines[0].split(',');
        const values = lines[1].split(',');
        data = headers.reduce((obj: any, header: string, index: number) => {
          obj[header.trim()] = values[index]?.trim();
          return obj;
        }, {});
      }

      const mappedProfile = {
        ...profile,
        legalName: data.legalName || data.companyName || data.name || '',
        dba: data.dba || data.tradingAs || '',
        industry: data.industry || data.sector || '',
        businessType: data.businessType || data.entityType || '',
        einTin: data.einTin || data.ein || data.taxId || '',
        isWeb3Native: data.isWeb3Native || data.web3 || false,
        blockchains: data.blockchains || data.chains || [],
        primaryContactName: data.primaryContactName || data.contactName || '',
        primaryContactEmail: data.primaryContactEmail || data.email || '',
        website: data.website || data.url || '',
      };

      setProfile(mappedProfile);
      onComplete(mappedProfile);
    } catch (error) {
      console.error('Error parsing file:', error);
      alert('Error parsing file. Please check the format.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleJsonPaste = () => {
    setIsProcessing(true);
    try {
      const data = JSON.parse(jsonInput);
      const mappedProfile = {
        ...profile,
        legalName: data.legalName || data.companyName || data.name || '',
        dba: data.dba || data.tradingAs || '',
        industry: data.industry || data.sector || '',
        businessType: data.businessType || data.entityType || '',
        einTin: data.einTin || data.ein || data.taxId || '',
        isWeb3Native: data.isWeb3Native || data.web3 || false,
        blockchains: data.blockchains || data.chains || [],
        primaryContactName: data.primaryContactName || data.contactName || '',
        primaryContactEmail: data.primaryContactEmail || data.email || '',
        website: data.website || data.url || '',
      };

      setProfile(mappedProfile);
      onComplete(mappedProfile);
    } catch (error) {
      alert('Invalid JSON format. Please check and try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const renderField = (field: any) => {
    // Check showIf condition
    if (field.showIf && !profile[field.showIf as keyof typeof profile]) {
      return null;
    }

    const value = profile[field.id as keyof typeof profile];

    switch (field.type) {
      case 'text':
      case 'email':
        return (
          <input
            type={field.type}
            className="w-full px-4 py-3 bg-black/30 border border-white/20 rounded-lg focus:border-accent-purple focus:outline-none"
            value={value as string}
            onChange={(e) => setProfile({ ...profile, [field.id]: e.target.value })}
            required={field.required}
          />
        );

      case 'select':
        return (
          <select
            className="w-full px-4 py-3 bg-black/30 border border-white/20 rounded-lg focus:border-accent-purple focus:outline-none"
            value={value as string}
            onChange={(e) => setProfile({ ...profile, [field.id]: e.target.value })}
          >
            <option value="">Select...</option>
            {field.options?.map((opt: string) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        );

      case 'boolean':
        return (
          <div className="flex gap-4">
            <button
              type="button"
              className={`flex-1 px-4 py-3 rounded-lg border ${
                value ? 'bg-accent-purple/20 border-accent-purple text-accent-purple' : 'bg-black/30 border-white/20'
              }`}
              onClick={() => setProfile({ ...profile, [field.id]: true })}
            >
              Yes
            </button>
            <button
              type="button"
              className={`flex-1 px-4 py-3 rounded-lg border ${
                !value ? 'bg-accent-cyan/20 border-accent-cyan text-accent-cyan' : 'bg-black/30 border-white/20'
              }`}
              onClick={() => setProfile({ ...profile, [field.id]: false })}
            >
              No
            </button>
          </div>
        );

      case 'multi-select':
        const selectedValues = (value as string[]) || [];
        return (
          <div className="flex flex-wrap gap-2">
            {field.options?.map((opt: string) => (
              <button
                key={opt}
                type="button"
                className={`px-4 py-2 rounded-lg border text-sm ${
                  selectedValues.includes(opt)
                    ? 'bg-accent-purple/20 border-accent-purple text-accent-purple'
                    : 'bg-black/30 border-white/20 hover:border-white/40'
                }`}
                onClick={() => {
                  const newValues = selectedValues.includes(opt)
                    ? selectedValues.filter(v => v !== opt)
                    : [...selectedValues, opt];
                  setProfile({ ...profile, [field.id]: newValues });
                }}
              >
                {opt}
              </button>
            ))}
          </div>
        );

      default:
        return null;
    }
  };

  if (!method) {
    return (
      <GlassCard className="p-8">
        <h3 className="text-2xl font-bold mb-6">Update Company Profile</h3>
        <p className="text-[var(--text-secondary)] mb-8">Choose how you'd like to update your company information</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Questionnaire */}
          <div
            className="p-6 rounded-xl border-2 border-white/10 hover:border-accent-purple transition-all cursor-pointer group"
            onClick={() => setMethod('questionnaire')}
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-accent-purple/20 to-accent-purple/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6 text-accent-purple" />
            </div>
            <h4 className="text-lg font-semibold mb-2">Guided Questionnaire</h4>
            <p className="text-sm text-[var(--text-secondary)] mb-4">
              Step-by-step form with smart validation
            </p>
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2 text-accent-cyan">
                <Check className="w-4 h-4" />
                <span>5-7 minutes</span>
              </div>
              <div className="flex items-center gap-2 text-accent-cyan">
                <Check className="w-4 h-4" />
                <span>Auto-save progress</span>
              </div>
            </div>
          </div>

          {/* File Upload */}
          <div
            className="p-6 rounded-xl border-2 border-white/10 hover:border-accent-cyan transition-all cursor-pointer group"
            onClick={() => setMethod('file')}
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-accent-cyan/20 to-accent-cyan/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <FileUp className="w-6 h-6 text-accent-cyan" />
            </div>
            <h4 className="text-lg font-semibold mb-2">Upload File or Paste JSON</h4>
            <p className="text-sm text-[var(--text-secondary)] mb-4">
              Import data from JSON or CSV file
            </p>
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2 text-accent-purple">
                <Check className="w-4 h-4" />
                <span>Instant import</span>
              </div>
              <div className="flex items-center gap-2 text-accent-purple">
                <Check className="w-4 h-4" />
                <span>Auto field mapping</span>
              </div>
            </div>
          </div>
        </div>

        {onCancel && (
          <Button variant="ghost" className="w-full mt-6" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </GlassCard>
    );
  }

  if (method === 'file') {
    return (
      <GlassCard className="p-8">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-2xl font-bold">Upload Company Data</h3>
          <Button variant="ghost" size="sm" onClick={() => setMethod(null)}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Drag & Drop */}
        <div className="border-2 border-dashed border-white/20 rounded-xl p-12 text-center hover:border-accent-cyan transition-all mb-6">
          <input
            type="file"
            accept=".json,.csv"
            onChange={handleFileUpload}
            className="hidden"
            id="file-upload-builder"
          />
          <label htmlFor="file-upload-builder" className="cursor-pointer">
            <Upload className="w-16 h-16 text-accent-cyan mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">Drop your file here</h3>
            <p className="text-sm text-[var(--text-secondary)] mb-4">or click to browse</p>
            <p className="text-xs text-[var(--text-tertiary)]">Supports: .json, .csv (max 10MB)</p>
          </label>
        </div>

        {/* OR Divider */}
        <div className="flex items-center gap-4 my-6">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-sm text-[var(--text-secondary)]">OR</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        {/* JSON Paste */}
        {!showJsonInput ? (
          <Button variant="secondary" className="w-full" onClick={() => setShowJsonInput(true)}>
            <Code className="w-5 h-5 mr-2" />
            Paste JSON Data
          </Button>
        ) : (
          <div className="space-y-4">
            <textarea
              className="w-full h-64 bg-black/30 border border-white/20 rounded-lg p-4 font-mono text-sm focus:border-accent-purple focus:outline-none"
              placeholder='{"legalName": "Acme Corp", "industry": "Technology", ...}'
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
            />
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setShowJsonInput(false)}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={handleJsonPaste} disabled={!jsonInput}>
                Import Data
              </Button>
            </div>
          </div>
        )}

        {/* Example */}
        <div className="mt-8 p-4 bg-black/30 rounded-lg">
          <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
            <Code className="w-4 h-4" />
            Example JSON
          </h4>
          <pre className="text-xs text-[var(--text-secondary)] overflow-x-auto">
{`{
  "legalName": "Acme Corporation",
  "industry": "Technology",
  "businessType": "LLC",
  "isWeb3Native": true,
  "blockchains": ["Ethereum", "Polygon"],
  "primaryContactEmail": "john@acme.com"
}`}
          </pre>
        </div>
      </GlassCard>
    );
  }

  // Questionnaire
  const currentSection = questionSections[currentStep];
  const Icon = currentSection.icon;

  return (
    <GlassCard className="p-8">
      {/* Progress */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-accent-purple/20 to-accent-purple/10 flex items-center justify-center">
              {Icon === Sparkles
                ? <img src="/logo-white.png" alt="Pagga" className="w-5 h-5 object-contain" />
                : <Icon className="w-5 h-5 text-accent-purple" />}
            </div>
            <div>
              <h3 className="text-xl font-bold">{currentSection.title}</h3>
              <p className="text-sm text-[var(--text-secondary)]">
                Step {currentStep + 1} of {questionSections.length}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setMethod(null)}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Progress Bar */}
        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-accent-purple to-accent-cyan transition-all"
            style={{ width: `${((currentStep + 1) / questionSections.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-6 mb-8">
        {currentSection.fields.map((field) => (
          <div key={field.id}>
            {renderField(field) && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  {field.label}
                  {'required' in field && field.required && <span className="text-accent-red ml-1">*</span>}
                </label>
                {renderField(field)}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Navigation */}
      <div className="flex gap-3">
        {currentStep > 0 && (
          <Button variant="secondary" onClick={() => setCurrentStep(currentStep - 1)}>
            <ChevronLeft className="w-5 h-5 mr-1" />
            Previous
          </Button>
        )}
        <Button
          className="flex-1"
          onClick={() => {
            if (currentStep < questionSections.length - 1) {
              setCurrentStep(currentStep + 1);
            } else {
              onComplete(profile);
            }
          }}
        >
          {currentStep < questionSections.length - 1 ? (
            <>
              Next <ChevronRight className="w-5 h-5 ml-1" />
            </>
          ) : (
            <>
              Complete <Check className="w-5 h-5 ml-1" />
            </>
          )}
        </Button>
      </div>
    </GlassCard>
  );
}
