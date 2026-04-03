'use client';

import type { WizardState, EntityType } from '@/lib/types/incorporation';

interface Props {
  state: WizardState;
  updateState: (updates: Partial<WizardState>) => void;
  onNext: () => void;
}

export default function CompanyDetailsStep({ state, updateState, onNext }: Props) {
  const validate = () => {
    const errors: Record<string, string> = {};

    if (!state.companyName || state.companyName.trim() === '') {
      errors.companyName = 'Company name is required';
    }

    if (state.companyName && state.companyName.length < 3) {
      errors.companyName = 'Company name must be at least 3 characters';
    }

    if ((state.entityType === 'c_corp' || state.entityType === 's_corp') && !state.authorizedShares) {
      errors.authorizedShares = 'Authorized shares is required for corporations';
    }

    updateState({ errors });
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (validate()) {
      onNext();
    }
  };

  return (
    <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6">
      <h2 className="text-xl font-semibold text-[#F1F5F9] mb-6">Company Details</h2>

      {/* Company Name */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
          Legal Name *
        </label>
        <input
          type="text"
          value={state.companyName}
          onChange={(e) => updateState({ companyName: e.target.value, errors: { ...state.errors, companyName: '' } })}
          className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
          placeholder="Acme Technologies Inc."
        />
        <p className="text-xs text-[#64748B] mt-1">
          This is the name filed with the state. Must end with Inc., Corp., LLC, etc.
        </p>
        {state.errors.companyName && (
          <p className="text-xs text-[#EF4444] mt-1">{state.errors.companyName}</p>
        )}
      </div>

      {/* Entity Type Selection */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
          Entity Type
        </label>
        <select
          value={state.entityType}
          onChange={(e) => updateState({ entityType: e.target.value as EntityType })}
          className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
        >
          <option value="c_corp">C-Corporation</option>
          <option value="s_corp">S-Corporation</option>
          <option value="llc">LLC</option>
          <option value="dao_llc">DAO LLC</option>
        </select>
        <p className="text-xs text-[#64748B] mt-1">
          {state.entityType === 'c_corp' && 'Best for venture-backed startups. Can have unlimited shareholders.'}
          {state.entityType === 's_corp' && 'Pass-through taxation. Limited to 100 shareholders.'}
          {state.entityType === 'llc' && 'Flexible structure. Pass-through taxation.'}
          {state.entityType === 'dao_llc' && 'Blockchain-native governance structure.'}
        </p>
      </div>

      {/* Stock Structure (C-Corp and S-Corp only) */}
      {(state.entityType === 'c_corp' || state.entityType === 's_corp') && (
        <>
          <div className="mb-6">
            <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
              Authorized Shares
            </label>
            <input
              type="text"
              value={state.authorizedShares}
              onChange={(e) => updateState({ authorizedShares: e.target.value, errors: { ...state.errors, authorizedShares: '' } })}
              className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
              placeholder="10,000,000"
            />
            <p className="text-xs text-[#64748B] mt-1">
              YC standard is 10,000,000 shares. You'll issue a portion to founders initially.
            </p>
            {state.errors.authorizedShares && (
              <p className="text-xs text-[#EF4444] mt-1">{state.errors.authorizedShares}</p>
            )}
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
              Par Value
            </label>
            <select
              value={state.parValue}
              onChange={(e) => updateState({ parValue: e.target.value })}
              className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
            >
              <option value="$0.00001">$0.00001 (recommended)</option>
              <option value="$0.0001">$0.0001</option>
              <option value="$0.001">$0.001</option>
              <option value="$0.01">$0.01</option>
              <option value="No Par Value">No Par Value</option>
            </select>
            <p className="text-xs text-[#64748B] mt-1">
              Lower par value = lower Delaware franchise tax. $0.00001 is standard.
            </p>
          </div>
        </>
      )}

      {/* Fiscal Year End */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
          Fiscal Year End
        </label>
        <select
          value={state.fiscalYearEnd}
          onChange={(e) => updateState({ fiscalYearEnd: e.target.value })}
          className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
        >
          <option value="December 31">December 31</option>
          <option value="March 31">March 31</option>
          <option value="June 30">June 30</option>
          <option value="September 30">September 30</option>
        </select>
        <p className="text-xs text-[#64748B] mt-1">
          Most companies use December 31 to align with calendar year.
        </p>
      </div>

      <button
        onClick={handleNext}
        className="w-full px-6 py-3 bg-[#2DDAB1] text-[#0B1426] font-medium rounded-lg hover:bg-[#25C4A0] transition-colors"
      >
        Continue to Founders →
      </button>
    </div>
  );
}
