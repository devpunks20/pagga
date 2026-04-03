'use client';

import type { AgentCredit } from '@/lib/api/marketplace';

const AGENT_ICONS: Record<string, string> = {
  cfo: '💰',
  legal: '📜',
  compliance: '🛡️',
  payroll: '💸',
  formation: '🏛️',
  intelligence: '📊',
};

const AGENT_NAMES: Record<string, string> = {
  cfo: 'CFO',
  legal: 'Legal',
  compliance: 'Compliance',
  payroll: 'Payroll',
  formation: 'Formation',
  intelligence: 'Intelligence',
};

export default function ReputationBoard({ credits }: { credits: AgentCredit[] }) {
  const sorted = [...credits].sort((a, b) => b.reputation - a.reputation);
  const maxCredits = Math.max(...sorted.map((c) => c.credits), 1);

  return (
    <div className="bg-white/5 border border-white/10 rounded-lg p-3">
      <h3 className="text-xs font-medium text-white/60 uppercase tracking-wider mb-3">
        Leaderboard
      </h3>
      <div className="space-y-2">
        {sorted.map((credit, i) => (
          <div key={credit.agent_id} className="flex items-center gap-2">
            <span className="text-[10px] text-white/30 w-3 text-right">
              #{i + 1}
            </span>
            <span className="text-sm flex-shrink-0">{AGENT_ICONS[credit.agent_id] || '🤖'}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-xs text-white/80">
                  {AGENT_NAMES[credit.agent_id] || credit.agent_id}
                </span>
                <span className="text-[10px] text-yellow-300/70">{credit.credits} cr</span>
              </div>
              <div className="h-1 rounded-full bg-white/5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500"
                  style={{ width: `${(credit.credits / maxCredits) * 100}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
