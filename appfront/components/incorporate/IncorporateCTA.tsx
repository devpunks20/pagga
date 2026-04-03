'use client';

import { useRouter } from 'next/navigation';

interface IncorporateCTAProps {
  partnerId: string;
}

export default function IncorporateCTA({ partnerId }: IncorporateCTAProps) {
  const router = useRouter();

  const handleStartDelaware = () => {
    router.push(`/dashboard/partners/${partnerId}/incorporate?state=delaware&type=c_corp`);
  };

  const handleStartWyoming = () => {
    router.push(`/dashboard/partners/${partnerId}/incorporate?state=wyoming&type=llc`);
  };

  return (
    <div className="rounded-lg bg-[#111B2E] border border-[#1E3A5F] p-6">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 flex items-center justify-center">
          <svg className="w-6 h-6 text-[#2DDAB1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-[#F1F5F9] mb-2">
            Form your company in minutes
          </h3>
          <p className="text-sm text-[#94A3B8] mb-6">
            Get your Certificate of Incorporation, Bylaws, Board Consent, and EIN application — generated instantly.
            We handle the state filing.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            {/* Delaware C-Corp */}
            <div className="rounded-lg bg-[#1A2742] border border-[#1E3A5F] p-4 hover:border-[#2DDAB1]/50 transition-colors">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">🏛️</span>
                <h4 className="text-base font-semibold text-[#F1F5F9]">Delaware C-Corp</h4>
              </div>
              <p className="text-sm text-[#64748B] mb-3">
                YC standard. Venture-ready.
              </p>
              <div className="flex items-center justify-between mb-4">
                <span className="text-lg font-bold text-[#2DDAB1]">$399</span>
                <span className="text-xs text-[#64748B]">1-3 days</span>
              </div>
              <button
                onClick={handleStartDelaware}
                className="w-full px-4 py-2 rounded-lg bg-[#2DDAB1] text-[#0B1426] font-medium hover:bg-[#25C4A0] transition-colors"
              >
                Start →
              </button>
            </div>

            {/* Wyoming LLC */}
            <div className="rounded-lg bg-[#1A2742] border border-[#1E3A5F] p-4 hover:border-amber-500/50 transition-colors">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">🤠</span>
                <h4 className="text-base font-semibold text-[#F1F5F9]">Wyoming LLC</h4>
              </div>
              <p className="text-sm text-[#64748B] mb-3">
                DAO-friendly. Asset protection.
              </p>
              <div className="flex items-center justify-between mb-4">
                <span className="text-lg font-bold text-amber-400">$349</span>
                <span className="text-xs text-[#64748B]">1-3 days</span>
              </div>
              <button
                onClick={handleStartWyoming}
                className="w-full px-4 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 font-medium hover:bg-amber-500/20 transition-colors"
              >
                Start →
              </button>
            </div>
          </div>

          <div className="border-t border-[#1E3A5F] pt-4">
            <p className="text-xs text-[#64748B] mb-2">
              <span className="font-semibold text-[#94A3B8]">Both include:</span> Certificate/Articles, Bylaws/Operating Agreement, Board Consent, EIN application, registered agent (1 year), state filing.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Ready in 1-3 business days after signing</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
