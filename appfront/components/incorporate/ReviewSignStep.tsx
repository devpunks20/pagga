'use client';

import { useState } from 'react';
import type { WizardState } from '@/lib/types/incorporation';
import SignaturePad from './SignaturePad';
import DocumentPreviewModal from './DocumentPreviewModal';

interface Props {
  state: WizardState;
  updateState: (updates: Partial<WizardState>) => void;
  onBack: () => void;
  onSign: () => void;
  partnerId: string;
}

export default function ReviewSignStep({ state, updateState, onBack, onSign, partnerId }: Props) {
  const [previewDoc, setPreviewDoc] = useState<'certificate' | 'bylaws' | 'board_consent' | 'ss4' | null>(null);

  const validate = () => {
    const errors: Record<string, string> = {};

    if (!state.signatureName || state.signatureName.trim() === '') {
      errors.signatureName = 'Signature is required';
    }

    if (!state.agreedToTerms) {
      errors.agreedToTerms = 'You must agree to the terms';
    }

    updateState({ errors });
    return Object.keys(errors).length === 0;
  };

  const handleSign = () => {
    if (validate()) {
      onSign();
    }
  };

  const documents = [
    {
      type: 'certificate' as const,
      icon: '📜',
      title: 'Certificate of Incorporation',
      description: 'Primary formation document filed with the state',
    },
    {
      type: 'bylaws' as const,
      icon: '📋',
      title: state.entityType === 'llc' || state.entityType === 'dao_llc' ? 'Operating Agreement' : 'Bylaws',
      description: 'Internal governance rules and procedures',
    },
    {
      type: 'board_consent' as const,
      icon: '✅',
      title: 'Board Consent',
      description: 'Initial board resolutions and stock issuance',
    },
    {
      type: 'ss4' as const,
      icon: '🏦',
      title: 'SS-4 EIN Application',
      description: 'IRS form to obtain your Tax ID number',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Summary Card */}
      <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6">
        <h2 className="text-xl font-semibold text-[#F1F5F9] mb-4">Review Your Information</h2>

        <div className="space-y-6">
          {/* Company Details */}
          <div>
            <h3 className="text-sm font-semibold text-[#2DDAB1] mb-3">Company Details</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-[#64748B]">Legal Name:</span>
                <p className="text-[#F1F5F9] mt-1">{state.companyName}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Entity Type:</span>
                <p className="text-[#F1F5F9] mt-1">
                  {state.entityType === 'c_corp' && 'C-Corporation'}
                  {state.entityType === 's_corp' && 'S-Corporation'}
                  {state.entityType === 'llc' && 'LLC'}
                  {state.entityType === 'dao_llc' && 'DAO LLC'}
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">State:</span>
                <p className="text-[#F1F5F9] mt-1">
                  {state.stateOfFormation === 'delaware' ? 'Delaware' : 'Wyoming'}
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">Fiscal Year End:</span>
                <p className="text-[#F1F5F9] mt-1">{state.fiscalYearEnd}</p>
              </div>
              {(state.entityType === 'c_corp' || state.entityType === 's_corp') && (
                <>
                  <div>
                    <span className="text-[#64748B]">Authorized Shares:</span>
                    <p className="text-[#F1F5F9] mt-1">{state.authorizedShares}</p>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Par Value:</span>
                    <p className="text-[#F1F5F9] mt-1">{state.parValue}</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Incorporator */}
          <div>
            <h3 className="text-sm font-semibold text-[#2DDAB1] mb-3">Incorporator</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-[#64748B]">Name:</span>
                <p className="text-[#F1F5F9] mt-1">{state.incorporator.name}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Email:</span>
                <p className="text-[#F1F5F9] mt-1">{state.incorporator.email}</p>
              </div>
              <div className="col-span-2">
                <span className="text-[#64748B]">Address:</span>
                <p className="text-[#F1F5F9] mt-1">{state.incorporator.address}</p>
              </div>
            </div>
          </div>

          {/* Directors */}
          <div>
            <h3 className="text-sm font-semibold text-[#2DDAB1] mb-3">
              Directors ({state.directors.length})
            </h3>
            <div className="space-y-3">
              {state.directors.map((director, index) => (
                <div key={index} className="bg-[#1A2742] rounded-lg p-3">
                  <p className="text-sm font-medium text-[#F1F5F9] mb-1">{director.name}</p>
                  <p className="text-xs text-[#64748B]">{director.email}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Officers */}
          <div>
            <h3 className="text-sm font-semibold text-[#2DDAB1] mb-3">Officers</h3>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-[#64748B]">CEO:</span>
                <p className="text-[#F1F5F9] mt-1">{state.ceoName}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Secretary:</span>
                <p className="text-[#F1F5F9] mt-1">{state.secretaryName}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Treasurer:</span>
                <p className="text-[#F1F5F9] mt-1">{state.treasurerName}</p>
              </div>
            </div>
          </div>

          {/* Edit Button */}
          <button
            onClick={onBack}
            className="text-sm text-[#2DDAB1] hover:text-[#25C4A0] flex items-center gap-1"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Edit Information
          </button>
        </div>
      </div>

      {/* Document Previews */}
      <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6">
        <h2 className="text-xl font-semibold text-[#F1F5F9] mb-4">Documents to be Generated</h2>
        <p className="text-sm text-[#64748B] mb-6">
          These documents will be automatically generated and ready for download after signing.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map((doc) => (
            <div
              key={doc.type}
              className="bg-[#1A2742] border border-[#1E3A5F] rounded-lg p-4 hover:border-[#2DDAB1]/50 transition-colors"
            >
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl">{doc.icon}</span>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-[#F1F5F9] mb-1">
                    {doc.title}
                  </h4>
                  <p className="text-xs text-[#64748B]">{doc.description}</p>
                </div>
              </div>
              <button
                onClick={() => setPreviewDoc(doc.type)}
                className="w-full px-3 py-2 text-sm bg-[#111B2E] border border-[#1E3A5F] text-[#2DDAB1] rounded-lg hover:bg-[#1A2742] transition-colors"
              >
                Preview Document
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Signature Section */}
      <SignaturePad
        signatureName={state.signatureName}
        onChange={(name) => updateState({ signatureName: name, errors: { ...state.errors, signatureName: '' } })}
      />
      {state.errors.signatureName && (
        <p className="text-xs text-[#EF4444] -mt-4">{state.errors.signatureName}</p>
      )}

      {/* Terms and Conditions */}
      <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={state.agreedToTerms}
            onChange={(e) => updateState({ agreedToTerms: e.target.checked, errors: { ...state.errors, agreedToTerms: '' } })}
            className="w-5 h-5 mt-0.5 rounded border-[#1E3A5F] bg-[#1A2742] text-[#2DDAB1] focus:ring-[#2DDAB1]"
          />
          <div className="flex-1">
            <p className="text-sm text-[#F1F5F9]">
              I agree to the{' '}
              <a href="/terms" target="_blank" className="text-[#2DDAB1] hover:underline">
                Terms of Service
              </a>{' '}
              and authorize Pagga to file these documents with the state on my behalf. I understand
              that I am legally bound by my electronic signature above.
            </p>
          </div>
        </label>
        {state.errors.agreedToTerms && (
          <p className="text-xs text-[#EF4444] mt-2">{state.errors.agreedToTerms}</p>
        )}
      </div>

      {/* Pricing and Sign Button */}
      <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-[#F1F5F9]">Total</h3>
            <p className="text-sm text-[#64748B]">One-time incorporation fee</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-[#2DDAB1]">
              {state.stateOfFormation === 'delaware' ? '$399' : '$349'}
            </p>
            <p className="text-xs text-[#64748B]">Includes state filing fees</p>
          </div>
        </div>

        <div className="space-y-3">
          <button
            onClick={handleSign}
            disabled={state.isSaving || !state.signatureName || !state.agreedToTerms}
            className="w-full px-6 py-4 bg-[#2DDAB1] text-[#0B1426] font-semibold text-lg rounded-lg hover:bg-[#25C4A0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {state.isSaving ? (
              <>
                <div className="w-5 h-5 border-2 border-[#0B1426] border-t-transparent rounded-full animate-spin" />
                Generating Documents...
              </>
            ) : (
              <>
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Sign & Generate Documents
              </>
            )}
          </button>

          <button
            onClick={onBack}
            className="w-full px-6 py-3 bg-[#1A2742] border border-[#1E3A5F] text-[#F1F5F9] font-medium rounded-lg hover:bg-[#2A3752] transition-colors"
          >
            ← Back
          </button>
        </div>

        <div className="mt-6 pt-6 border-t border-[#1E3A5F]">
          <p className="text-xs text-[#64748B] text-center">
            🔒 Your information is encrypted and secure. Documents will be ready in 1-3 business days.
          </p>
        </div>
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <DocumentPreviewModal
          partnerId={partnerId}
          docType={previewDoc}
          isOpen={!!previewDoc}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
}
