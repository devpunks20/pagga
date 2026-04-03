'use client';

import { useState, useEffect, useCallback } from 'react';
import { marketplaceService } from '@/lib/api/marketplace';
import type { ActivityFeedItem } from '@/lib/api/marketplace';
import ExchangeCard from './ExchangeCard';

const AGENT_ICONS: Record<string, string> = {
  cfo: '💰',
  legal: '📜',
  compliance: '🛡️',
  payroll: '💸',
  formation: '🏛️',
  intelligence: '📊',
  hub: '✨',
};

const TYPE_STYLES: Record<string, { bg: string; label: string }> = {
  service_request: { bg: 'bg-blue-500/20 text-blue-300', label: 'Service' },
  exchange: { bg: 'bg-purple-500/20 text-purple-300', label: 'Exchange' },
  chat: { bg: 'bg-white/10 text-white/50', label: 'Chat' },
  report: { bg: 'bg-green-500/20 text-green-300', label: 'Report' },
};

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default function ActivityFeed() {
  const [items, setItems] = useState<ActivityFeedItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFeed = useCallback(() => {
    marketplaceService.getActivityFeed({ limit: 30 }).then((data) => {
      setItems(data.items || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchFeed();
    const interval = setInterval(fetchFeed, 30000); // Poll every 30s
    return () => clearInterval(interval);
  }, [fetchFeed]);

  if (loading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-16 rounded-lg bg-white/5 animate-pulse" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-3xl mb-3">🔄</div>
        <p className="text-white/50 text-sm">No activity yet</p>
        <p className="text-white/30 text-xs mt-1">
          Start using agent services to see activity here
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const style = TYPE_STYLES[item.type] || TYPE_STYLES.chat;

        // For exchange items, render full ExchangeCard if we have the data
        if (item.type === 'exchange' && item.to_agent_id) {
          return (
            <ExchangeCard
              key={item.id}
              exchange={{
                id: item.id,
                company_id: '',
                from_agent_id: item.agent_id,
                to_agent_id: item.to_agent_id,
                exchange_type: 'help_request',
                task: item.description || item.title,
                response: '',
                status: item.status || 'completed',
                credits_earned: item.credits || 0,
                tokens_used: item.tokens_used || 0,
                duration_ms: 0,
                created_at: item.created_at,
              }}
            />
          );
        }

        return (
          <div
            key={item.id}
            className="flex items-start gap-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/[0.07] transition-colors"
          >
            {/* Agent icon */}
            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-sm flex-shrink-0">
              {AGENT_ICONS[item.agent_id] || '🤖'}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm text-white">{item.title}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${style.bg}`}>
                  {style.label}
                </span>
              </div>
              {item.description && (
                <p className="text-xs text-white/40 mt-0.5 truncate">{item.description}</p>
              )}
            </div>

            <div className="flex flex-col items-end flex-shrink-0">
              <span className="text-[10px] text-white/30">{timeAgo(item.created_at)}</span>
              {item.credits && item.credits > 0 && (
                <span className="text-[10px] text-yellow-300/60 mt-0.5">+{item.credits} cr</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
