'use client';

import { useState } from 'react';
import { CheckCircle, Loader2, Shield, Wallet, CreditCard, ChevronRight, AlertCircle, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { wirexService } from '@/lib/api/wirex';
import { isSandboxMode } from '@/lib/api/wirex-sandbox';
import { useWirexOnboarding } from '@/hooks/useWirexOnboarding';
import type { WirexUserStatus } from '@/lib/types/wirex';

interface KYCOnboardingProps {
  onComplete: (status: WirexUserStatus) => void;
}

type Step = 'welcome' | 'account' | 'wallet' | 'kyc' | 'complete';

const STEPS: { id: Step; label: string; icon: React.ElementType }[] = [
  { id: 'account', label: 'Create account', icon: Shield },
  { id: 'wallet', label: 'Setup wallet', icon: Wallet },
  { id: 'kyc', label: 'Verify identity', icon: CheckCircle },
];

export function KYCOnboarding({ onComplete }: KYCOnboardingProps) {
  const [currentStep, setCurrentStep] = useState<Step>('welcome');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kycUrl, setKycUrl] = useState<string | null>(null);

  const { step: walletStep, createAAWallet, error: walletError } = useWirexOnboarding();

  const stepIndex = (s: Step) => STEPS.findIndex(x => x.id === s);

  const handleCreateAccount = async () => {
    setLoading(true);
    setError(null);
    try {
      await wirexService.createOrGetUser();
      setCurrentStep('wallet');
    } catch (err: any) {
      setError(err?.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWallet = async () => {
    setError(null);
    const address = await createAAWallet();
    if (address) {
      setCurrentStep('kyc');
    } else {
      setError(walletError || 'Wallet creation failed');
    }
  };

  const handleStartKYC = async () => {
    setLoading(true);
    setError(null);
    try {
      const { url } = await wirexService.startKYC();
      setKycUrl(url);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setError(err?.message || 'Failed to get verification link');
    } finally {
      setLoading(false);
    }
  };

  const handleKYCDone = async () => {
    setLoading(true);
    try {
      const status = await wirexService.getUserStatus();
      setCurrentStep('complete');
      onComplete(status);
    } finally {
      setLoading(false);
    }
  };

  const walletStepLabels: Record<string, string> = {
    creating_wallet: 'Creating your smart wallet…',
    installing_modules: 'Installing security modules…',
    registering: 'Registering on-chain…',
    saving: 'Saving wallet address…',
    complete: 'Wallet ready!',
    error: 'Wallet creation failed',
  };

  return (
    <div className="max-w-md mx-auto space-y-6">
      {/* Step indicators */}
      {currentStep !== 'welcome' && currentStep !== 'complete' && (
        <div className="flex items-center gap-2">
          {STEPS.map((s, i) => {
            const done = stepIndex(currentStep) > i;
            const active = stepIndex(currentStep) === i;
            return (
              <div key={s.id} className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                  done ? 'bg-green-500 text-white' : active ? 'bg-purple-600 text-white' : 'bg-[#1E3A5F] text-[#64748B]'
                }`}>
                  {done ? <CheckCircle className="w-4 h-4" /> : i + 1}
                </div>
                <span className={`text-xs ${active ? 'text-white' : 'text-[#64748B]'}`}>{s.label}</span>
                {i < STEPS.length - 1 && <div className="w-8 h-px bg-[#1E3A5F]" />}
              </div>
            );
          })}
        </div>
      )}

      {/* Welcome */}
      {currentStep === 'welcome' && (
        <div className="text-center space-y-6 py-4">
          <div className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 55%, #24243e 100%)' }}>
            <p className="text-white font-bold italic tracking-[0.15em] text-lg select-none">pg</p>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Unlock Cards & Banking</h2>
            <p className="text-[#94A3B8] mt-2 text-sm leading-relaxed">
              Activate your <span className="text-white font-semibold italic">pagga</span> account to issue cards, open bank accounts, and send fiat transfers — all from one dashboard.
            </p>
          </div>
          <div className="space-y-3 text-left">
            {[
              { icon: '💳', text: 'Visa virtual & physical cards with custom styles' },
              { icon: '🏦', text: 'SEPA, ACH, and Faster Payments bank accounts' },
              { icon: '🔐', text: 'Self-custody smart wallet — you hold the keys' },
              { icon: '✅', text: 'One-time identity verification, fully compliant' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 text-sm text-[#94A3B8]">
                <span className="text-base">{item.icon}</span>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
          <Button
            variant="primary"
            className="w-full gap-2"
            onClick={() => setCurrentStep('account')}
          >
            Get Started <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Step 1: Create Account */}
      {currentStep === 'account' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Create your account</h3>
            <p className="text-sm text-[#94A3B8] mt-1">
              We'll set up your <span className="text-white italic font-medium">pagga</span> account linked to your email. This only takes a moment.
            </p>
          </div>
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}
          <Button
            variant="primary"
            className="w-full gap-2"
            onClick={handleCreateAccount}
            disabled={loading}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
            {loading ? 'Setting up…' : 'Create Account'}
          </Button>
        </div>
      )}

      {/* Step 2: AA Wallet */}
      {currentStep === 'wallet' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Setup your smart wallet</h3>
            <p className="text-sm text-[#94A3B8] mt-1">
              We'll deploy a smart contract wallet on Base that powers your cards and banking. Gas is sponsored — no ETH needed.
            </p>
          </div>
          {(error || walletError) && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error || walletError}
            </div>
          )}
          {walletStep !== 'idle' && walletStep !== 'error' && (
            <div className="flex items-center gap-3 p-3 bg-purple-500/10 border border-purple-500/30 rounded-xl text-sm text-purple-300">
              <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
              {walletStepLabels[walletStep] || 'Processing…'}
            </div>
          )}
          <Button
            variant="primary"
            className="w-full gap-2"
            onClick={handleCreateWallet}
            disabled={walletStep !== 'idle' && walletStep !== 'error'}
          >
            {(walletStep !== 'idle' && walletStep !== 'error') ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wallet className="w-4 h-4" />
            )}
            {(walletStep !== 'idle' && walletStep !== 'error') ? 'Creating wallet…' : 'Create Smart Wallet'}
          </Button>
        </div>
      )}

      {/* Step 3: KYC */}
      {currentStep === 'kyc' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Verify your identity</h3>
            <p className="text-sm text-[#94A3B8] mt-1">
              A quick identity check is required to issue cards. Have your government ID ready — it takes about 2 minutes.
            </p>
          </div>

          {/* Sandbox: skip real verification */}
          {isSandboxMode() ? (
            <div className="space-y-3">
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-sm text-amber-300 flex items-center gap-2">
                <span className="text-base">🧪</span>
                <span><strong>Sandbox mode</strong> — KYC is auto-approved. Click below to continue.</span>
              </div>
              <Button variant="primary" className="w-full gap-2" onClick={handleKYCDone} disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                {loading ? 'Activating…' : 'Complete Verification (Sandbox)'}
              </Button>
            </div>
          ) : (
            <>
              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {error}
                </div>
              )}
              {kycUrl ? (
                <div className="space-y-3">
                  <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl text-sm text-blue-300">
                    A verification tab was opened. Complete the process there, then click below.
                  </div>
                  <Button variant="primary" className="w-full gap-2" onClick={handleKYCDone} disabled={loading}>
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                    I completed verification
                  </Button>
                  <button
                    onClick={handleStartKYC}
                    className="w-full text-xs text-[#64748B] hover:text-[#94A3B8] transition-colors flex items-center justify-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" /> Open verification link again
                  </button>
                </div>
              ) : (
                <Button
                  variant="primary"
                  className="w-full gap-2"
                  onClick={handleStartKYC}
                  disabled={loading}
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                  {loading ? 'Loading…' : 'Start Verification'}
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {/* Complete */}
      {currentStep === 'complete' && (
        <div className="text-center space-y-4 py-4">
          <div className="w-16 h-16 mx-auto bg-green-500/20 border border-green-500/30 rounded-2xl flex items-center justify-center">
            <CheckCircle className="w-8 h-8 text-green-400" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">You're all set!</h3>
            <p className="text-sm text-[#94A3B8] mt-1">
              Your verification is under review. Once approved (typically 1–2 business days), your cards and bank accounts will be ready to use.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
