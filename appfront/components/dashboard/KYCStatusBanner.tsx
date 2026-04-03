'use client';

import { AlertCircle, CheckCircle, Clock, XCircle, ChevronRight } from 'lucide-react';
import type { WirexUserStatus } from '@/lib/types/wirex';

interface KYCStatusBannerProps {
  status: WirexUserStatus | null;
  onStartKYC?: () => void;
}

export function KYCStatusBanner({ status, onStartKYC }: KYCStatusBannerProps) {
  if (!status || status.kycStatus === 'verified') return null;

  const configs = {
    none: {
      icon: AlertCircle,
      color: 'border-yellow-500/30 bg-yellow-500/5',
      iconColor: 'text-yellow-400',
      title: 'Verify your identity to activate cards',
      message: 'A quick identity check unlocks card issuance and bank accounts.',
      cta: 'Start now',
      showCta: true,
    },
    pending: {
      icon: Clock,
      color: 'border-blue-500/30 bg-blue-500/5',
      iconColor: 'text-blue-400',
      title: 'Verification in progress',
      message: 'Your ID is being reviewed — usually done within 1–2 business days.',
      cta: null,
      showCta: false,
    },
    rejected: {
      icon: XCircle,
      color: 'border-red-500/30 bg-red-500/5',
      iconColor: 'text-red-400',
      title: 'Verification unsuccessful',
      message: 'We couldn\'t verify your identity. Please try again with a clear ID photo.',
      cta: 'Try again',
      showCta: true,
    },
  };

  const cfg = configs[status.kycStatus as keyof typeof configs];
  if (!cfg) return null;

  const Icon = cfg.icon;

  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${cfg.color}`}>
      <Icon className={`w-5 h-5 flex-shrink-0 ${cfg.iconColor}`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white">{cfg.title}</p>
        <p className="text-xs text-[#94A3B8] mt-0.5">{cfg.message}</p>
      </div>
      {cfg.showCta && onStartKYC && (
        <button
          onClick={onStartKYC}
          className="flex items-center gap-1 text-xs font-medium text-purple-400 hover:text-purple-300 transition-colors whitespace-nowrap"
        >
          {cfg.cta}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
