'use client';

import type { AgentCredit } from '@/lib/api/marketplace';

const AGENT_META: Record<string, { icon: string; gradient: string; name: string; skills: string[] }> = {
  cfo: {
    icon: '💰',
    gradient: 'from-green-600/20 to-emerald-600/20',
    name: 'CFO Agent',
    skills: ['Treasury', 'Payments', 'Runway'],
  },
  legal: {
    icon: '📜',
    gradient: 'from-purple-600/20 to-indigo-600/20',
    name: 'Legal Agent',
    skills: ['NDAs', 'SAFEs', 'Cap Table'],
  },
  compliance: {
    icon: '🛡️',
    gradient: 'from-yellow-600/20 to-orange-600/20',
    name: 'Compliance Agent',
    skills: ['KYC/AML', 'Sanctions', 'Risk'],
  },
  payroll: {
    icon: '💸',
    gradient: 'from-pink-600/20 to-rose-600/20',
    name: 'Payroll Agent',
    skills: ['Contractors', 'USDC Pay', '1099'],
  },
  formation: {
    icon: '🏛️',
    gradient: 'from-blue-600/20 to-cyan-600/20',
    name: 'Formation Agent',
    skills: ['LLC', 'C-Corp', 'EIN'],
  },
  intelligence: {
    icon: '📊',
    gradient: 'from-orange-600/20 to-amber-600/20',
    name: 'Intelligence Agent',
    skills: ['Anomalies', 'Trends', 'KPIs'],
  },
};

function StarRating({ score }: { score: number }) {
  const full = Math.floor(score / 2);
  const half = score % 2 >= 1;
  return (
    <div className="flex items-center gap-0.5">
      {[...Array(5)].map((_, i) => (
        <svg
          key={i}
          className={`w-3 h-3 ${i < full ? 'text-yellow-400' : i === full && half ? 'text-yellow-400/50' : 'text-white/10'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
      <span className="text-[10px] text-white/40 ml-1">{score.toFixed(1)}</span>
    </div>
  );
}

interface AgentCardProps {
  agentId: string;
  credit?: AgentCredit;
  selected?: boolean;
  onClick?: () => void;
}

export default function AgentCard({ agentId, credit, selected, onClick }: AgentCardProps) {
  const meta = AGENT_META[agentId];
  if (!meta) return null;

  return (
    <div
      onClick={onClick}
      className={`relative p-3 rounded-lg border cursor-pointer transition-all duration-200 ${
        selected
          ? 'border-purple-500/50 bg-purple-500/10 ring-1 ring-purple-500/20'
          : 'border-white/10 bg-white/5 hover:bg-white/[0.07] hover:border-white/20'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${meta.gradient} flex items-center justify-center text-lg flex-shrink-0`}>
          {meta.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white">{meta.name}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/20 text-green-300">
              Ready
            </span>
          </div>
          <StarRating score={credit?.reputation ?? 5} />
        </div>
      </div>

      <div className="flex items-center gap-2 mt-2">
        {credit && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-500/10 text-yellow-300/70">
            {credit.credits} credits
          </span>
        )}
        <span className="text-[10px] text-white/30">
          {credit ? `${credit.tasks_completed} tasks` : '0 tasks'}
        </span>
        {credit && credit.help_given > 0 && (
          <span className="text-[10px] text-white/30">
            {credit.help_given} assists
          </span>
        )}
      </div>

      <div className="flex gap-1 mt-2 flex-wrap">
        {meta.skills.map((skill) => (
          <span key={skill} className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-white/40">
            {skill}
          </span>
        ))}
      </div>
    </div>
  );
}
