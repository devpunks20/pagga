'use client';

import { useState, useEffect, use } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { WizardState, EntityType, StateOfFormation } from '@/lib/types/incorporation';
import incorporationApi from '@/lib/api/incorporation';
import { useToast } from '@/components/ui/toast';

// Import step components (we'll create these next)
import CompanyDetailsStep from '@/components/incorporate/CompanyDetailsStep';
import FoundersStep from '@/components/incorporate/FoundersStep';
import ReviewSignStep from '@/components/incorporate/ReviewSignStep';
import StepProgress from '@/components/incorporate/StepProgress';

export default function IncorporationWizardPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const partnerId = resolvedParams.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast: addToast } = useToast();

  const [wizardState, setWizardState] = useState<WizardState>({
    step: 1,
    companyName: '',
    entityType: (searchParams.get('type') as EntityType) || 'c_corp',
    stateOfFormation: (searchParams.get('state') as StateOfFormation) || 'delaware',
    fiscalYearEnd: 'December 31',
    authorizedShares: '10,000,000',
    parValue: '$0.00001',
    incorporator: {
      name: '',
      email: '',
      address: '',
    },
    directors: [{
      name: '',
      email: '',
      address: '',
      sameAsIncorporator: true,
    }],
    ceoName: '',
    secretaryName: '',
    treasurerName: '',
    signatureName: '',
    agreedToTerms: false,
    incorporationId: null,
    status: 'draft',
    isSaving: false,
    errors: {},
  });

  // Load existing incorporation on mount
  useEffect(() => {
    loadExistingIncorporation();
  }, [partnerId]);

  // Auto-save on state changes (debounced)
  useEffect(() => {
    if (!wizardState.incorporationId) return;

    const timeout = setTimeout(() => {
      autoSave();
    }, 1000);

    return () => clearTimeout(timeout);
  }, [wizardState]);

  const loadExistingIncorporation = async () => {
    try {
      const incorporation = await incorporationApi.get(partnerId);

      // Populate wizard state from existing incorporation
      setWizardState(prev => ({
        ...prev,
        incorporationId: incorporation.id,
        step: incorporation.current_step as 1 | 2 | 3,
        companyName: incorporation.company_name || '',
        entityType: incorporation.entity_type,
        stateOfFormation: incorporation.state_of_formation,
        fiscalYearEnd: incorporation.fiscal_year_end || 'December 31',
        authorizedShares: incorporation.authorized_shares || '10,000,000',
        parValue: incorporation.par_value || '$0.00001',
        incorporator: {
          name: incorporation.incorporator_name || '',
          email: incorporation.incorporator_email || '',
          address: incorporation.incorporator_address || '',
        },
        directors: incorporation.directors?.length > 0
          ? incorporation.directors.map(d => ({ ...d, sameAsIncorporator: false }))
          : [{ name: '', email: '', address: '', sameAsIncorporator: true }],
        ceoName: incorporation.ceo_name || '',
        secretaryName: incorporation.secretary_name || '',
        treasurerName: incorporation.treasurer_name || '',
        status: incorporation.status,
      }));
    } catch (error) {
      // No existing incorporation, start fresh
      await startNewIncorporation();
    }
  };

  const startNewIncorporation = async () => {
    try {
      const response = await incorporationApi.start(partnerId, {
        entityType: wizardState.entityType,
        stateOfFormation: wizardState.stateOfFormation,
        fiscalYearEnd: wizardState.fiscalYearEnd,
        authorizedShares: wizardState.authorizedShares,
        parValue: wizardState.parValue,
      });

      setWizardState(prev => ({
        ...prev,
        incorporationId: response.id,
        status: response.status,
      }));
    } catch (error) {
      addToast('Failed to start incorporation', 'error');
    }
  };

  const autoSave = async () => {
    if (!wizardState.incorporationId || wizardState.isSaving) return;

    setWizardState(prev => ({ ...prev, isSaving: true }));

    try {
      await incorporationApi.update(partnerId, {
        currentStep: wizardState.step,
        companyName: wizardState.companyName,
        fiscalYearEnd: wizardState.fiscalYearEnd,
        authorizedShares: wizardState.authorizedShares,
        parValue: wizardState.parValue,
        incorporatorName: wizardState.incorporator.name,
        incorporatorEmail: wizardState.incorporator.email,
        incorporatorAddress: wizardState.incorporator.address,
        directors: wizardState.directors.map(({ sameAsIncorporator, ...d }) => d),
        ceoName: wizardState.ceoName,
        secretaryName: wizardState.secretaryName,
        treasurerName: wizardState.treasurerName,
      });
    } catch (error) {
      console.error('Auto-save failed:', error);
    } finally {
      setWizardState(prev => ({ ...prev, isSaving: false }));
    }
  };

  const updateState = (updates: Partial<WizardState>) => {
    setWizardState(prev => ({ ...prev, ...updates }));
  };

  const nextStep = () => {
    if (wizardState.step < 3) {
      updateState({ step: (wizardState.step + 1) as 1 | 2 | 3 });
    }
  };

  const prevStep = () => {
    if (wizardState.step > 1) {
      updateState({ step: (wizardState.step - 1) as 1 | 2 | 3 });
    }
  };

  const handleSign = async () => {
    if (!wizardState.incorporationId) return;

    try {
      setWizardState(prev => ({ ...prev, isSaving: true }));

      const result = await incorporationApi.sign(partnerId, {
        signatureName: wizardState.signatureName,
        agreedToTerms: wizardState.agreedToTerms,
      });

      addToast('Documents generated successfully!', 'success');
      router.push(`/dashboard/partners/${partnerId}/incorporate/complete`);
    } catch (error: any) {
      addToast(error.response?.data?.error || 'Failed to sign documents', 'error');
    } finally {
      setWizardState(prev => ({ ...prev, isSaving: false }));
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.back()}
            className="text-[#94A3B8] hover:text-[#F1F5F9] mb-4 flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Partner Profile
          </button>
          <h1 className="text-3xl font-bold text-[#F1F5F9]">
            {wizardState.stateOfFormation === 'delaware' ? 'Delaware' : 'Wyoming'} Incorporation
          </h1>
          <p className="text-[#94A3B8] mt-2">
            Complete the form below to generate your incorporation documents
          </p>
        </div>

        {/* Progress Bar */}
        <StepProgress currentStep={wizardState.step} />

        {/* Step Content */}
        <div className="mt-8">
          {wizardState.step === 1 && (
            <CompanyDetailsStep
              state={wizardState}
              updateState={updateState}
              onNext={nextStep}
            />
          )}

          {wizardState.step === 2 && (
            <FoundersStep
              state={wizardState}
              updateState={updateState}
              onNext={nextStep}
              onBack={prevStep}
            />
          )}

          {wizardState.step === 3 && (
            <ReviewSignStep
              state={wizardState}
              updateState={updateState}
              onBack={prevStep}
              onSign={handleSign}
              partnerId={partnerId}
            />
          )}
        </div>

        {/* Saving Indicator */}
        {wizardState.isSaving && (
          <div className="fixed bottom-4 right-4 bg-[#1A2742] border border-[#2DDAB1] rounded-lg px-4 py-2 flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-[#2DDAB1] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-[#F1F5F9]">Saving...</span>
          </div>
        )}
      </div>
    </div>
  );
}
