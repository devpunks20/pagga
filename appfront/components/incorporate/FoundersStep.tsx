'use client';

import { useState } from 'react';
import type { WizardState } from '@/lib/types/incorporation';

interface Props {
  state: WizardState;
  updateState: (updates: Partial<WizardState>) => void;
  onNext: () => void;
  onBack: () => void;
}

export default function FoundersStep({ state, updateState, onNext, onBack }: Props) {
  const validate = () => {
    const errors: Record<string, string> = {};

    if (!state.incorporator.name || state.incorporator.name.trim() === '') {
      errors.incorporatorName = 'Incorporator name is required';
    }

    if (!state.incorporator.email || state.incorporator.email.trim() === '') {
      errors.incorporatorEmail = 'Incorporator email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.incorporator.email)) {
      errors.incorporatorEmail = 'Invalid email format';
    }

    if (!state.incorporator.address || state.incorporator.address.trim() === '') {
      errors.incorporatorAddress = 'Incorporator address is required';
    }

    // Validate directors
    state.directors.forEach((director, index) => {
      if (!director.name || director.name.trim() === '') {
        errors[`director${index}Name`] = 'Director name is required';
      }
      if (!director.email || director.email.trim() === '') {
        errors[`director${index}Email`] = 'Director email is required';
      }
    });

    // Validate officers
    if (!state.ceoName || state.ceoName.trim() === '') {
      errors.ceoName = 'CEO is required';
    }

    if (!state.secretaryName || state.secretaryName.trim() === '') {
      errors.secretaryName = 'Secretary is required';
    }

    if (!state.treasurerName || state.treasurerName.trim() === '') {
      errors.treasurerName = 'Treasurer is required';
    }

    updateState({ errors });
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (validate()) {
      onNext();
    }
  };

  const addDirector = () => {
    updateState({
      directors: [
        ...state.directors,
        { name: '', email: '', address: '', sameAsIncorporator: false },
      ],
    });
  };

  const removeDirector = (index: number) => {
    const newDirectors = state.directors.filter((_, i) => i !== index);
    updateState({ directors: newDirectors });
  };

  const updateDirector = (index: number, field: 'name' | 'email' | 'address' | 'sameAsIncorporator', value: string | boolean) => {
    const newDirectors = [...state.directors];

    if (field === 'sameAsIncorporator' && value === true) {
      // Copy incorporator data to this director
      newDirectors[index] = {
        ...newDirectors[index],
        name: state.incorporator.name,
        email: state.incorporator.email,
        address: state.incorporator.address,
        sameAsIncorporator: true,
      };
    } else if (field === 'sameAsIncorporator' && value === false) {
      newDirectors[index].sameAsIncorporator = false;
    } else {
      newDirectors[index] = {
        ...newDirectors[index],
        [field]: value,
        sameAsIncorporator: false, // Uncheck if manually editing
      };
    }

    updateState({ directors: newDirectors });
  };

  // Get list of people for officer dropdowns
  const peopleOptions = [
    state.incorporator.name,
    ...state.directors.map(d => d.name),
  ].filter(name => name && name.trim() !== '');

  return (
    <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6">
      <h2 className="text-xl font-semibold text-[#F1F5F9] mb-6">Founders & Officers</h2>

      {/* Incorporator Section */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-[#F1F5F9] mb-4 flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 flex items-center justify-center text-sm">
            1
          </span>
          Incorporator
        </h3>
        <p className="text-sm text-[#64748B] mb-4">
          The person signing the initial incorporation documents.
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
              Full Name *
            </label>
            <input
              type="text"
              value={state.incorporator.name}
              onChange={(e) => updateState({
                incorporator: { ...state.incorporator, name: e.target.value },
                errors: { ...state.errors, incorporatorName: '' }
              })}
              className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
              placeholder="John Doe"
            />
            {state.errors.incorporatorName && (
              <p className="text-xs text-[#EF4444] mt-1">{state.errors.incorporatorName}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
              Email *
            </label>
            <input
              type="email"
              value={state.incorporator.email}
              onChange={(e) => updateState({
                incorporator: { ...state.incorporator, email: e.target.value },
                errors: { ...state.errors, incorporatorEmail: '' }
              })}
              className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
              placeholder="john@example.com"
            />
            {state.errors.incorporatorEmail && (
              <p className="text-xs text-[#EF4444] mt-1">{state.errors.incorporatorEmail}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
              Address *
            </label>
            <input
              type="text"
              value={state.incorporator.address}
              onChange={(e) => updateState({
                incorporator: { ...state.incorporator, address: e.target.value },
                errors: { ...state.errors, incorporatorAddress: '' }
              })}
              className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
              placeholder="123 Main St, City, State 12345"
            />
            {state.errors.incorporatorAddress && (
              <p className="text-xs text-[#EF4444] mt-1">{state.errors.incorporatorAddress}</p>
            )}
          </div>
        </div>
      </div>

      {/* Directors Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-[#F1F5F9] flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 flex items-center justify-center text-sm">
              2
            </span>
            Initial Directors
          </h3>
          <button
            onClick={addDirector}
            className="px-3 py-1 text-sm bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 text-[#2DDAB1] rounded-lg hover:bg-[#2DDAB1]/20 transition-colors"
          >
            + Add Director
          </button>
        </div>
        <p className="text-sm text-[#64748B] mb-4">
          The initial board of directors. Most startups start with 1-3 directors.
        </p>

        {state.directors.map((director, index) => (
          <div key={index} className="bg-[#1A2742] border border-[#1E3A5F] rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-medium text-[#F1F5F9]">Director {index + 1}</h4>
              {state.directors.length > 1 && (
                <button
                  onClick={() => removeDirector(index)}
                  className="text-xs text-[#EF4444] hover:text-[#DC2626]"
                >
                  Remove
                </button>
              )}
            </div>

            {index === 0 && (
              <div className="mb-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={director.sameAsIncorporator}
                    onChange={(e) => updateDirector(index, 'sameAsIncorporator', e.target.checked)}
                    className="w-4 h-4 rounded border-[#1E3A5F] bg-[#1A2742] text-[#2DDAB1] focus:ring-[#2DDAB1]"
                  />
                  <span className="text-sm text-[#94A3B8]">Same as incorporator</span>
                </label>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
                  Name *
                </label>
                <input
                  type="text"
                  value={director.name}
                  onChange={(e) => updateDirector(index, 'name', e.target.value)}
                  disabled={director.sameAsIncorporator}
                  className="w-full px-4 py-2 bg-[#111B2E] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                  placeholder="Jane Smith"
                />
                {state.errors[`director${index}Name`] && (
                  <p className="text-xs text-[#EF4444] mt-1">{state.errors[`director${index}Name`]}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
                  Email *
                </label>
                <input
                  type="email"
                  value={director.email}
                  onChange={(e) => updateDirector(index, 'email', e.target.value)}
                  disabled={director.sameAsIncorporator}
                  className="w-full px-4 py-2 bg-[#111B2E] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                  placeholder="jane@example.com"
                />
                {state.errors[`director${index}Email`] && (
                  <p className="text-xs text-[#EF4444] mt-1">{state.errors[`director${index}Email`]}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
                  Address
                </label>
                <input
                  type="text"
                  value={director.address}
                  onChange={(e) => updateDirector(index, 'address', e.target.value)}
                  disabled={director.sameAsIncorporator}
                  className="w-full px-4 py-2 bg-[#111B2E] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                  placeholder="456 Oak Ave, City, State 67890"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Officers Section */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-[#F1F5F9] mb-4 flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 flex items-center justify-center text-sm">
            3
          </span>
          Initial Officers
        </h3>
        <p className="text-sm text-[#64748B] mb-4">
          Select who will serve as CEO, Secretary, and Treasurer. One person can hold multiple roles.
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
              CEO *
            </label>
            <select
              value={state.ceoName}
              onChange={(e) => updateState({ ceoName: e.target.value, errors: { ...state.errors, ceoName: '' } })}
              className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
            >
              <option value="">Select CEO</option>
              {peopleOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            {state.errors.ceoName && (
              <p className="text-xs text-[#EF4444] mt-1">{state.errors.ceoName}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
              Secretary *
            </label>
            <select
              value={state.secretaryName}
              onChange={(e) => updateState({ secretaryName: e.target.value, errors: { ...state.errors, secretaryName: '' } })}
              className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
            >
              <option value="">Select Secretary</option>
              {peopleOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            {state.errors.secretaryName && (
              <p className="text-xs text-[#EF4444] mt-1">{state.errors.secretaryName}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
              Treasurer *
            </label>
            <select
              value={state.treasurerName}
              onChange={(e) => updateState({ treasurerName: e.target.value, errors: { ...state.errors, treasurerName: '' } })}
              className="w-full px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
            >
              <option value="">Select Treasurer</option>
              {peopleOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            {state.errors.treasurerName && (
              <p className="text-xs text-[#EF4444] mt-1">{state.errors.treasurerName}</p>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="flex gap-4">
        <button
          onClick={onBack}
          className="flex-1 px-6 py-3 bg-[#1A2742] border border-[#1E3A5F] text-[#F1F5F9] font-medium rounded-lg hover:bg-[#2A3752] transition-colors"
        >
          ← Back
        </button>
        <button
          onClick={handleNext}
          className="flex-1 px-6 py-3 bg-[#2DDAB1] text-[#0B1426] font-medium rounded-lg hover:bg-[#25C4A0] transition-colors"
        >
          Continue to Review →
        </button>
      </div>
    </div>
  );
}
