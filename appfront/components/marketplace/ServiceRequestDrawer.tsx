'use client';

import { useState, useRef, useEffect } from 'react';
import { AGENT_CONFIGS } from '@/lib/agentConfigs';
import { chatService } from '@/lib/api/chat';
import { marketplaceService } from '@/lib/api/marketplace';

const AGENT_ICONS: Record<string, string> = {
  cfo: '💰', legal: '📜', compliance: '🛡️',
  payroll: '💸', formation: '🏛️', intelligence: '📊',
};

const SERVICE_PROMPTS: Record<string, string> = {
  get_treasury_overview: 'Show me our complete treasury overview with all wallets and balances',
  calculate_runway: 'Calculate our current runway and burn rate',
  analyze_cash_flow: 'Analyze our cash flow patterns',
  create_invoice: 'Create an invoice',
  send_payment: 'Send a payment',
  generate_nda: 'Generate an NDA agreement',
  generate_safe: 'Generate a SAFE agreement',
  generate_contractor_agreement: 'Generate a contractor agreement',
  generate_ip_assignment: 'Generate an IP assignment agreement',
  update_cap_table: 'Update our cap table',
  screen_counterparty: 'Run a KYC/AML screening check',
  batch_screen_payees: 'Batch screen payees for compliance',
  init_compliance_deadlines: 'Initialize our compliance filing deadlines',
  setup_contractor: 'Set up a new contractor',
  process_single_payment: 'Process a contractor payment',
  check_name_availability: 'Check company name availability',
  create_entity: 'Create a new legal entity',
  generate_formation_docs: 'Generate formation documents',
  create_formation_plan: 'Create a formation provisioning plan',
  detect_anomalies: 'Detect anomalies in our financial data',
  log_team_change: 'Log a team change',
};

interface ServiceRequestDrawerProps {
  open: boolean;
  agentId: string | null;
  serviceName: string | null;
  onClose: () => void;
}

export default function ServiceRequestDrawer({
  open, agentId, serviceName, onClose,
}: ServiceRequestDrawerProps) {
  const [message, setMessage] = useState('');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'running' | 'completed' | 'failed'>('idle');
  const [tokensUsed, setTokensUsed] = useState(0);
  const responseRef = useRef<HTMLDivElement>(null);

  // Pre-fill message from service prompt
  useEffect(() => {
    if (serviceName && open) {
      setMessage(SERVICE_PROMPTS[serviceName] || '');
      setResponse('');
      setStatus('idle');
      setTokensUsed(0);
    }
  }, [serviceName, open]);

  const handleSubmit = async () => {
    if (!agentId || !message.trim()) return;
    setLoading(true);
    setStatus('running');
    setResponse('');

    try {
      // Use direct agent message for real-time response
      const result = await chatService.sendDirectAgentMessage(agentId, message);
      setResponse(result.response || 'No response received.');
      setTokensUsed(result.tokens_used || 0);
      setStatus('completed');

      // Also log as service request for the activity feed
      if (serviceName) {
        marketplaceService.createServiceRequest({
          agent_id: agentId,
          service_name: serviceName,
          message: message,
        }).catch(() => {}); // best-effort
      }
    } catch (err) {
      setResponse('Service request failed. Please try again.');
      setStatus('failed');
    } finally {
      setLoading(false);
    }
  };

  // Scroll to bottom on response update
  useEffect(() => {
    if (responseRef.current) {
      responseRef.current.scrollTop = responseRef.current.scrollHeight;
    }
  }, [response]);

  if (!open || !agentId) return null;

  const config = AGENT_CONFIGS[agentId];
  const icon = AGENT_ICONS[agentId] || '🤖';

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed right-0 top-0 bottom-0 w-full max-w-lg bg-[#0a0a1a] border-l border-white/10 z-50 flex flex-col animate-slide-in-right">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="text-xl">{icon}</span>
            <div>
              <h3 className="text-sm font-medium text-white">
                {config?.name || agentId}
              </h3>
              <p className="text-xs text-white/40">
                {serviceName?.replace(/_/g, ' ') || 'Direct request'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4" ref={responseRef}>
          {/* Quick options from agent config */}
          {status === 'idle' && config?.flow && config.flow.length > 0 && (
            <div>
              <p className="text-xs text-white/40 mb-2">Quick options:</p>
              <div className="grid grid-cols-2 gap-2">
                {config.flow[0].options?.slice(0, 6).map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setMessage(opt.value)}
                    className="text-left p-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <span className="text-xs text-white/70">
                      {opt.emoji && `${opt.emoji} `}{opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Response */}
          {response && (
            <div className="rounded-lg bg-white/5 border border-white/10 p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm">{icon}</span>
                <span className="text-xs text-white/50">{config?.name || agentId}</span>
                {status === 'completed' && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/20 text-green-300">
                    Done
                  </span>
                )}
                {status === 'failed' && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-300">
                    Failed
                  </span>
                )}
              </div>
              <div className="text-sm text-white/80 whitespace-pre-wrap leading-relaxed">
                {response}
              </div>
              {tokensUsed > 0 && (
                <p className="text-[10px] text-white/20 mt-3">
                  {tokensUsed} tokens used
                </p>
              )}
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div className="flex items-center gap-2 p-4">
              <div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              <span className="text-xs text-white/40">
                {config?.name || 'Agent'} is working...
              </span>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-white/10">
          <div className="flex gap-2">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !loading && handleSubmit()}
              placeholder={`Message ${config?.name || 'agent'}...`}
              className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-purple-500/50"
              disabled={loading}
            />
            <button
              onClick={handleSubmit}
              disabled={loading || !message.trim()}
              className="px-4 py-2 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                'Send'
              )}
            </button>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes slide-in-right {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slide-in-right {
          animation: slide-in-right 0.2s ease-out;
        }
      `}</style>
    </>
  );
}
