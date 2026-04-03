'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  Building2, FileUp, FileText, Sparkles,
  ArrowRight, Check, Upload, Code, ChevronRight,
  Globe, DollarSign, Users, Target, Zap
} from 'lucide-react';
import { partnersService } from '@/lib/api';

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<'welcome' | 'method' | 'questionnaire' | 'upload' | 'complete'>('welcome');
  const [selectedMethod, setSelectedMethod] = useState<'questionnaire' | 'file' | 'manual' | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [showJsonInput, setShowJsonInput] = useState(false);

  // Profile state
  const [profile, setProfile] = useState({
    // Basic Information
    legalName: '',
    dba: '',
    industry: '',
    businessType: '',
    einTin: '',
    incorporationDate: '',
    incorporationState: '',
    businessAddress: {
      street: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'United States',
    },

    // Web3 & Crypto
    isWeb3Native: false,
    blockchains: [] as string[],
    walletAddresses: {} as Record<string, string>,
    primaryTokens: [] as string[],
    hasSmartContracts: false,
    contractAddresses: [] as string[],

    // Company Size & Financials
    employeeCount: '',
    annualRevenue: '',
    fundingStage: '',
    fundingTotal: '',

    // Goals & Automation
    primaryGoals: [] as string[],
    complianceNeeds: [] as string[],
    paymentProcessing: false,
    multiCurrencySupport: false,
    preferredCurrencies: [] as string[],
    automationPriorities: [] as string[],

    // Contact Information
    primaryContactName: '',
    primaryContactEmail: '',
    primaryContactPhone: '',
    techContactEmail: '',
    financeContactEmail: '',
    website: '',
    linkedinUrl: '',
  });

  const questions = [
    {
      section: 'Basic Information',
      icon: Building2,
      questions: [
        { id: 'legalName', label: 'What is your company\'s legal name?', type: 'text', required: true },
        { id: 'dba', label: 'DBA / Trading As (if different)', type: 'text' },
        { id: 'industry', label: 'Industry', type: 'select', options: ['Technology', 'Finance', 'Healthcare', 'Retail', 'Manufacturing', 'Other'] },
        { id: 'businessType', label: 'Business Type', type: 'select', options: ['LLC', 'Corporation', 'S-Corp', 'Partnership', 'Sole Proprietorship', 'DAO', 'Foundation'] },
      ]
    },
    {
      section: 'Web3 & Crypto',
      icon: Sparkles,
      questions: [
        { id: 'isWeb3Native', label: 'Is your company Web3-native?', type: 'boolean' },
        { id: 'blockchains', label: 'Which blockchains do you operate on?', type: 'multi-select', options: ['Ethereum', 'Polygon', 'Arbitrum', 'Optimism', 'Base', 'Solana', 'Avalanche'], condition: 'isWeb3Native' },
        { id: 'hasSmartContracts', label: 'Do you have deployed smart contracts?', type: 'boolean', condition: 'isWeb3Native' },
      ]
    },
    {
      section: 'Company Size',
      icon: Users,
      questions: [
        { id: 'employeeCount', label: 'Number of Employees', type: 'select', options: ['1-10', '11-50', '51-200', '201-500', '500+'] },
        { id: 'annualRevenue', label: 'Annual Revenue Range', type: 'select', options: ['< $100K', '$100K - $1M', '$1M - $10M', '$10M - $50M', '$50M+'] },
        { id: 'fundingStage', label: 'Funding Stage', type: 'select', options: ['Bootstrap', 'Pre-seed', 'Seed', 'Series A', 'Series B+', 'Public'] },
      ]
    },
    {
      section: 'Goals & Automation',
      icon: Target,
      questions: [
        { id: 'primaryGoals', label: 'What are your primary goals?', type: 'multi-select', options: ['Automate compliance', 'Streamline operations', 'Reduce costs', 'Scale globally', 'Improve cash flow'] },
        { id: 'automationPriorities', label: 'Which areas do you want to automate?', type: 'multi-select', options: ['Legal contracts', 'Invoicing', 'Payroll', 'Compliance reporting', 'Financial analytics'] },
      ]
    },
    {
      section: 'Contact Information',
      icon: Globe,
      questions: [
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

      // Map uploaded data to profile structure
      setProfile({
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
      });

      setStep('complete');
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

      setProfile({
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
      });

      setStep('complete');
    } catch (error) {
      alert('Invalid JSON format. Please check and try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleComplete = async () => {
    setIsProcessing(true);
    try {
      await partnersService.createPartner({
        ...profile,
        profileCompletionMethod: selectedMethod === 'questionnaire' ? 'questionnaire' : 'file_upload',
      });

      router.push('/dashboard');
    } catch (error) {
      console.error('Error creating profile:', error);
      alert('Error saving profile. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0A0B0F] via-[#1a1b26] to-[#0A0B0F] flex items-center justify-center p-6">
      <div className="w-full max-w-6xl">
        <AnimatePresence mode="wait">
          {/* Welcome Screen */}
          {step === 'welcome' && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <div className="text-center mb-12">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', duration: 0.6 }}
                  className="inline-block mb-6"
                >
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-accent-purple to-accent-cyan flex items-center justify-center">
                    <img src="/logo-white.png" alt="Pagga" className="w-12 h-12 object-contain" />
                  </div>
                </motion.div>
                <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-accent-purple to-accent-cyan bg-clip-text text-transparent">
                  Welcome to Pagga
                </h1>
                <p className="text-xl text-[var(--text-secondary)] max-w-2xl mx-auto">
                  Let's set up your company profile to unlock powerful automation, compliance, and financial tools
                </p>
              </div>

              <GlassCard className="max-w-2xl mx-auto p-8">
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-6 rounded-xl bg-white/5 border border-white/10">
                      <Zap className="w-8 h-8 text-accent-purple mx-auto mb-3" />
                      <h3 className="font-semibold mb-2">5 Minutes</h3>
                      <p className="text-sm text-[var(--text-secondary)]">Quick setup process</p>
                    </div>
                    <div className="text-center p-6 rounded-xl bg-white/5 border border-white/10">
                      <Check className="w-8 h-8 text-accent-cyan mx-auto mb-3" />
                      <h3 className="font-semibold mb-2">3 Methods</h3>
                      <p className="text-sm text-[var(--text-secondary)]">Choose what works for you</p>
                    </div>
                    <div className="text-center p-6 rounded-xl bg-white/5 border border-white/10">
                      <img src="/logo-white.png" alt="Pagga" className="w-8 h-8 object-contain mx-auto mb-3" />
                      <h3 className="font-semibold mb-2">AI-Powered</h3>
                      <p className="text-sm text-[var(--text-secondary)]">Smart automation ready</p>
                    </div>
                  </div>

                  <Button
                    onClick={() => setStep('method')}
                    className="w-full"
                    size="lg"
                  >
                    Get Started <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {/* Method Selection */}
          {step === 'method' && (
            <motion.div
              key="method"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <div className="text-center mb-8">
                <h2 className="text-3xl font-bold mb-2">Choose Your Setup Method</h2>
                <p className="text-[var(--text-secondary)]">Select the method that works best for you</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
                {/* Questionnaire */}
                <div
                  className="card p-8 cursor-pointer hover:border-accent-purple transition-all group"
                  onClick={() => {
                    setSelectedMethod('questionnaire');
                    setStep('questionnaire');
                  }}
                >
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-accent-purple/20 to-accent-purple/10 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                      <FileText className="w-8 h-8 text-accent-purple" />
                    </div>
                    <h3 className="text-xl font-bold mb-2">Guided Questionnaire</h3>
                    <p className="text-sm text-[var(--text-secondary)] mb-4">
                      Answer a few questions about your company
                    </p>
                    <div className="space-y-2 text-left text-sm">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-accent-cyan" />
                        <span>Step-by-step guidance</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-accent-cyan" />
                        <span>Smart field validation</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-accent-cyan" />
                        <span>~5 minutes</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* File Upload */}
                <div
                  className="card p-8 cursor-pointer hover:border-accent-cyan transition-all group"
                  onClick={() => {
                    setSelectedMethod('file');
                    setStep('upload');
                  }}
                >
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-accent-cyan/20 to-accent-cyan/10 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                      <FileUp className="w-8 h-8 text-accent-cyan" />
                    </div>
                    <h3 className="text-xl font-bold mb-2">Upload File</h3>
                    <p className="text-sm text-[var(--text-secondary)] mb-4">
                      Import your company data from a file
                    </p>
                    <div className="space-y-2 text-left text-sm">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-accent-purple" />
                        <span>JSON or CSV format</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-accent-purple" />
                        <span>Auto-field mapping</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-accent-purple" />
                        <span>Instant import</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Manual Entry */}
                <div
                  className="card p-8 cursor-pointer hover:border-white/30 transition-all group"
                  onClick={() => {
                    setSelectedMethod('manual');
                    router.push('/dashboard/company');
                  }}
                >
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-white/10 to-white/5 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                      <Building2 className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-xl font-bold mb-2">Skip for Now</h3>
                    <p className="text-sm text-[var(--text-secondary)] mb-4">
                      Set up your profile later
                    </p>
                    <div className="space-y-2 text-left text-sm">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-white/50" />
                        <span>Access dashboard immediately</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-white/50" />
                        <span>Complete profile anytime</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-white/50" />
                        <span>Limited features</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* File Upload */}
          {step === 'upload' && (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-3xl mx-auto"
            >
              <div className="text-center mb-8">
                <h2 className="text-3xl font-bold mb-2">Upload Your Company Data</h2>
                <p className="text-[var(--text-secondary)]">Import from JSON or CSV file</p>
              </div>

              <GlassCard className="p-8">
                {/* Drag & Drop Area */}
                <div className="border-2 border-dashed border-white/20 rounded-xl p-12 text-center hover:border-accent-cyan transition-all mb-6">
                  <input
                    type="file"
                    accept=".json,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <Upload className="w-16 h-16 text-accent-cyan mx-auto mb-4" />
                    <h3 className="text-xl font-semibold mb-2">Drop your file here</h3>
                    <p className="text-sm text-[var(--text-secondary)] mb-4">
                      or click to browse
                    </p>
                    <p className="text-xs text-[var(--text-tertiary)]">
                      Supports: .json, .csv (max 10MB)
                    </p>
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
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => setShowJsonInput(true)}
                  >
                    <Code className="w-5 h-5 mr-2" />
                    Paste JSON Data
                  </Button>
                ) : (
                  <div className="space-y-4">
                    <textarea
                      className="w-full h-64 bg-black/30 border border-white/20 rounded-lg p-4 font-mono text-sm"
                      placeholder='{"legalName": "Acme Corp", "industry": "Technology", ...}'
                      value={jsonInput}
                      onChange={(e) => setJsonInput(e.target.value)}
                    />
                    <div className="flex gap-3">
                      <Button
                        variant="secondary"
                        className="flex-1"
                        onClick={() => setShowJsonInput(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={handleJsonPaste}
                        disabled={!jsonInput}
                      >
                        Import Data
                      </Button>
                    </div>
                  </div>
                )}

                {/* Example Format */}
                <div className="mt-8 p-4 bg-black/30 rounded-lg">
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <Code className="w-4 h-4" />
                    Example JSON Format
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

                <Button
                  variant="ghost"
                  className="w-full mt-6"
                  onClick={() => setStep('method')}
                >
                  Back to Methods
                </Button>
              </GlassCard>
            </motion.div>
          )}

          {/* Questionnaire - Will be added in next response */}

          {/* Complete */}
          {step === 'complete' && (
            <motion.div
              key="complete"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-2xl mx-auto text-center"
            >
              <GlassCard className="p-12">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', delay: 0.2 }}
                  className="w-24 h-24 rounded-full bg-gradient-to-br from-accent-purple to-accent-cyan flex items-center justify-center mx-auto mb-6"
                >
                  <Check className="w-12 h-12 text-black" />
                </motion.div>

                <h2 className="text-3xl font-bold mb-4">Profile Complete!</h2>
                <p className="text-[var(--text-secondary)] mb-8">
                  Your company profile has been successfully created
                </p>

                <div className="space-y-3 mb-8">
                  <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                    <span className="text-sm">Company Name</span>
                    <span className="font-semibold">{profile.legalName}</span>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                    <span className="text-sm">Industry</span>
                    <span className="font-semibold">{profile.industry || 'Not specified'}</span>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                    <span className="text-sm">Web3 Native</span>
                    <span className="font-semibold">{profile.isWeb3Native ? 'Yes' : 'No'}</span>
                  </div>
                </div>

                <Button
                  onClick={handleComplete}
                  disabled={isProcessing}
                  className="w-full"
                  size="lg"
                >
                  {isProcessing ? 'Saving...' : 'Go to Dashboard'}
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
