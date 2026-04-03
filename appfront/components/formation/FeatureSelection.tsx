'use client';

import { useState, useEffect } from 'react';
import {
  Wallet, CreditCard, FileSignature, ShieldCheck, PieChart, Building2, Check, Loader2
} from 'lucide-react';
import { agentActionsService } from '@/lib/api/agent-actions';
import type { FeatureInfo } from '@/lib/api/agent-actions';

const featureIcons: Record<string, React.ReactNode> = {
  wallet: <Wallet className="w-5 h-5" />,
  bank_account: <Building2 className="w-5 h-5" />,
  virtual_card: <CreditCard className="w-5 h-5" />,
  onchain_signature: <FileSignature className="w-5 h-5" />,
  compliance_monitoring: <ShieldCheck className="w-5 h-5" />,
  cap_table: <PieChart className="w-5 h-5" />,
};

const providerColors: Record<string, string> = {
  wirex: 'text-blue-400 bg-blue-400/10',
  solana: 'text-purple-400 bg-purple-400/10',
  internal: 'text-zinc-400 bg-zinc-400/10',
};

interface FeatureSelectionProps {
  workflowId: string;
  onComplete?: () => void;
}

export default function FeatureSelection({ workflowId, onComplete }: FeatureSelectionProps) {
  const [features, setFeatures] = useState<FeatureInfo[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [entityName, setEntityName] = useState('');
  const [entityType, setEntityType] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    loadFeatures();
  }, [workflowId]);

  const loadFeatures = async () => {
    try {
      const data = await agentActionsService.getDefaultFeatures(workflowId);
      setFeatures(data.features);
      setEntityName(data.entity_name);
      setEntityType(data.entity_type);
      setSelected(new Set(data.defaults));
    } catch (err) {
      console.error('Failed to load features:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleFeature = (type: string) => {
    const next = new Set(selected);
    if (next.has(type)) {
      next.delete(type);
    } else {
      next.add(type);
    }
    setSelected(next);
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await agentActionsService.confirmFeatures(workflowId, Array.from(selected));
      onComplete?.();
    } catch (err) {
      console.error('Failed to confirm features:', err);
    } finally {
      setConfirming(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-500" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-semibold text-white mb-2">
          Set Up {entityName}
        </h2>
        <p className="text-zinc-400">
          Select the features to provision for your {entityType}. Our agents will set these up automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {features.map((feature) => {
          const isSelected = selected.has(feature.type);
          return (
            <button
              key={feature.type}
              onClick={() => toggleFeature(feature.type)}
              className={`
                relative p-4 rounded-xl border text-left transition-all
                ${isSelected
                  ? 'border-purple-500/50 bg-purple-500/5'
                  : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                }
              `}
            >
              <div className="flex items-start gap-3">
                <div className={`
                  p-2 rounded-lg
                  ${isSelected ? 'bg-purple-500/20 text-purple-400' : 'bg-zinc-800 text-zinc-500'}
                `}>
                  {featureIcons[feature.type] || <Building2 className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-white text-sm">{feature.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${providerColors[feature.provider] || providerColors.internal}`}>
                      {feature.provider}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 leading-relaxed">{feature.description}</p>
                </div>
                <div className={`
                  w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0
                  ${isSelected
                    ? 'border-purple-500 bg-purple-500'
                    : 'border-zinc-600'
                  }
                `}>
                  {isSelected && <Check className="w-3 h-3 text-white" />}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-500">
          {selected.size} feature{selected.size !== 1 ? 's' : ''} selected
        </p>
        <button
          onClick={handleConfirm}
          disabled={selected.size === 0 || confirming}
          className="
            px-6 py-2.5 rounded-lg font-medium text-sm
            bg-purple-600 hover:bg-purple-500 text-white
            disabled:opacity-50 disabled:cursor-not-allowed
            transition-colors flex items-center gap-2
          "
        >
          {confirming ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Setting up...
            </>
          ) : (
            'Confirm & Set Up'
          )}
        </button>
      </div>
    </div>
  );
}
