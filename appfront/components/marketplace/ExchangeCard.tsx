'use client';

import { useState } from 'react';
import type { AgentExchange } from '@/lib/api/marketplace';

const AGENT_META: Record<string, { icon: string; color: string }> = {
  cfo: { icon: '💰', color: 'text-green-400' },
  legal: { icon: '📜', color: 'text-purple-400' },
  compliance: { icon: '🛡️', color: 'text-yellow-400' },
  payroll: { icon: '💸', color: 'text-pink-400' },
  formation: { icon: '🏛️', color: 'text-blue-400' },
  intelligence: { icon: '📊', color: 'text-orange-400' },
  hub: { icon: '✨', color: 'text-purple-400' },
};

const AGENT_NAMES: Record<string, string> = {
  cfo: 'CFO Agent',
  legal: 'Legal Agent',
  compliance: 'Compliance Agent',
  payroll: 'Payroll Agent',
  formation: 'Formation Agent',
  intelligence: 'Intelligence Agent',
  hub: 'Hub Agent',
};

const TYPE_LABELS: Record<string, { label: string; color: string }> = {
  help_request: { label: 'Help Request', color: 'bg-blue-500/20 text-blue-300' },
  knowledge_share: { label: 'Knowledge Share', color: 'bg-green-500/20 text-green-300' },
  insight: { label: 'Insight', color: 'bg-purple-500/20 text-purple-300' },
  delegation: { label: 'Delegation', color: 'bg-orange-500/20 text-orange-300' },
};

export default function ExchangeCard({ exchange }: { exchange: AgentExchange }) {
  const [expanded, setExpanded] = useState(false);
  const from = AGENT_META[exchange.from_agent_id] || AGENT_META.hub;
  const to = AGENT_META[exchange.to_agent_id] || AGENT_META.hub;
  const typeInfo = TYPE_LABELS[exchange.exchange_type] || TYPE_LABELS.help_request;

  return (
    <div
      className="bg-white/5 border border-white/10 rounded-lg p-3 hover:bg-white/[0.07] transition-colors cursor-pointer"
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-center gap-3">
        {/* Agent icons with arrow */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <span className="text-lg">{from.icon}</span>
          <svg className="w-4 h-4 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
          <span className="text-lg">{to.icon}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm text-white/70">
              {AGENT_NAMES[exchange.from_agent_id] || exchange.from_agent_id}
            </span>
            <span className="text-xs text-white/30">asked</span>
            <span className="text-sm text-white/70">
              {AGENT_NAMES[exchange.to_agent_id] || exchange.to_agent_id}
            </span>
          </div>
          <p className="text-xs text-white/50 truncate mt-0.5">{exchange.task}</p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${typeInfo.color}`}>
            {typeInfo.label}
          </span>
          {exchange.credits_earned > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300">
              +{exchange.credits_earned} cr
            </span>
          )}
        </div>
      </div>

      {expanded && exchange.response && (
        <div className="mt-3 pt-3 border-t border-white/10">
          <p className="text-xs text-white/60 whitespace-pre-wrap">{exchange.response}</p>
          <div className="flex gap-3 mt-2 text-[10px] text-white/30">
            <span>{exchange.tokens_used} tokens</span>
            <span>{exchange.duration_ms}ms</span>
          </div>
        </div>
      )}
    </div>
  );
}
