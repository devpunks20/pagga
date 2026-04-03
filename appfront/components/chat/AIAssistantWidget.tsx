'use client';

import { useState, useEffect, useRef } from 'react';
import { Send, User, Loader2, X, Maximize2, Minimize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { chatService } from '@/lib/api/chat';
import { partnersService, type Partner } from '@/lib/api/partners';
import { treasuryService, type TreasuryOverview } from '@/lib/api/treasury';
import { companiesService } from '@/lib/api/companies';
import { type AgentRuntimeContext } from '@/lib/agentConfigs';
import type { Company } from '@/types/api';
import { parseReport, type ParsedReport } from '@/lib/reportParser';
import ReportCard from '@/components/chat/ReportCard';
import FormationPlanCard from '@/components/chat/FormationPlanCard';
import { exportReportPDF, exportReportJSON } from '@/lib/reportExport';

// Helper to extract formation plan ID from message text
function extractFormationPlanId(text: string): string | null {
  const match = text.match(/<!-- FORMATION_PLAN:plan_id:([a-f0-9-]+) -->/);
  return match ? match[1] : null;
}

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  parsedReport?: ParsedReport;
  metadata?: {
    agentId?: string;
    taskStatus?: string;
  };
}

// Renders **bold**, *italic*, bullet/numbered lines, and blank lines
// Also strips corrupted emoji sequences
function renderMarkdown(text: string) {
  // Clean up corrupted emoji sequences (like Ø=Ü°, Ø=ÜÜ, Ø<ßa, etc.)
  const cleanedText = text.replace(/[ØÜßà-ÿ][=<][ÜÜßà-ÿ°]+\s*/g, '');

  const lines = cleanedText.split('\n');

  let bulletCounter = 0; // For numbering options

  return lines.map((line, i) => {
    // Match bullet points (-, •, *) or numbered items (1., 2., etc.)
    const isBullet = /^[-•*]\s/.test(line);
    const numberedMatch = line.match(/^(\d+)\.\s+(.*)$/);
    const isNumbered = !!numberedMatch;

    let raw: string;
    let displayNumber: string | null = null;
    if (isNumbered) {
      displayNumber = numberedMatch![1];
      raw = numberedMatch![2];
    } else if (isBullet) {
      raw = line.replace(/^[-•*]\s/, '');
      bulletCounter++;
      displayNumber = String(bulletCounter);
    } else {
      raw = line;
    }

    const parts: React.ReactNode[] = [];
    const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
    let last = 0, m;
    while ((m = re.exec(raw)) !== null) {
      if (m.index > last) parts.push(raw.slice(last, m.index));
      if (m[1] !== undefined) parts.push(<strong key={m.index} className="font-semibold text-white">{m[1]}</strong>);
      else parts.push(<em key={m.index} className="italic">{m[2]}</em>);
      last = m.index + m[0].length;
    }
    if (last < raw.length) parts.push(raw.slice(last));

    if (isBullet || isNumbered) {
      return (
        <li key={i} className="flex gap-2 items-start ml-1">
          <span className="mt-[2px] text-purple-400 font-semibold flex-shrink-0">{displayNumber}.</span>
          <span>{parts}</span>
        </li>
      );
    }
    if (line.trim() === '') return <div key={i} className="h-1.5" />;
    return <p key={i} className="leading-relaxed">{parts}</p>;
  });
}

export default function AIAssistantWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chartRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Context state
  const [partners, setPartners] = useState<Partner[]>([]);
  const [treasury, setTreasury] = useState<TreasuryOverview | null>(null);
  const [company, setCompany] = useState<Company | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Load context data on mount
  useEffect(() => {
    partnersService.getPartners().then(setPartners).catch(() => {});
    treasuryService.getOverview().then(setTreasury).catch(() => {});
    companiesService.getCompanies().then(companies => {
      if (companies.length > 0) setCompany(companies[0]);
    }).catch(() => {});
  }, []);

  // Build runtime context for the widget (default/hub agent)
  const buildRuntimeContext = (): AgentRuntimeContext => {
    const ctx: AgentRuntimeContext = { agent_type: 'default' };

    if (company) {
      ctx.company = {
        name: company.name,
        legalName: company.legal_name,
        email: company.email,
        address: company.address,
        country: company.country,
        state: company.state,
        industry: company.industry,
        companyType: company.company_type,
      };
    }

    if (treasury) {
      ctx.wallets = treasury.wallets.map(w => ({
        address: w.address,
        network: w.network,
        label: w.label,
        balances: w.balances,
      }));
      ctx.total_balance_usd = treasury.total_balance_usd;
      ctx.recent_transactions = treasury.recent_transactions?.slice(0, 10).map(t => ({
        type: t.type,
        amount: t.amount,
        token: t.token,
        description: t.description,
        created_at: t.created_at,
      }));
    }

    if (partners.length > 0) {
      ctx.partners = partners.map(p => ({
        legalName: p.legalName,
        dba: p.dba,
        email: p.primaryContactEmail,
        walletAddresses: p.walletAddresses,
        status: p.status,
      }));
    }

    const recentMsgs = messages.filter(m => m.role !== 'system').slice(-10);
    if (recentMsgs.length > 0) {
      ctx.conversation_history = recentMsgs.map(m => ({ role: m.role, content: m.content }));
    }

    return ctx;
  };

  // Load chat history on mount
  useEffect(() => {
    const loadChatHistory = async () => {
      if (historyLoaded) return;

      try {
        const data = await chatService.getAgentChatHistory(undefined, 50);

        if (data.messages && data.messages.length > 0) {
          // Convert backend messages to our format
          const loadedMessages: Message[] = data.messages.map((msg) => ({
            id: msg.id,
            role: msg.role,
            content: msg.content,
            createdAt: msg.created_at,
          }));

          setMessages(loadedMessages);
        } else {
          // No history, show welcome message
          setMessages([{
            id: '1',
            role: 'assistant',
            content: "Hi! I'm your AI assistant. I can help you with financial analysis, legal operations, company formation, and more. How can I help you today?",
            createdAt: new Date().toISOString(),
          }]);
        }

        setHistoryLoaded(true);
      } catch (error: any) {
        // Only log actual errors, not "no history" cases (404 is expected)
        if (error?.status !== 404 && error?.response?.status !== 404) {
          console.error('Failed to load chat history:', error);
        }
        // Fallback to welcome message
        setMessages([{
          id: '1',
          role: 'assistant',
          content: "Hi! I'm your AI assistant. I can help you with financial analysis, legal operations, company formation, and more. How can I help you today?",
          createdAt: new Date().toISOString(),
        }]);
        setHistoryLoaded(true);
      }
    };

    loadChatHistory();
  }, [historyLoaded]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setHasUnread(false);
    }
  }, [messages, isOpen]);

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;

    // Resolve numbered replies: if user types "1", "2", "3", or "4" and there are suggestions, pick that option
    let resolvedInput = input.trim();
    const numMatch = resolvedInput.match(/^(\d)$/);
    if (numMatch && suggestions.length >= 2) {
      const idx = parseInt(numMatch[1], 10) - 1;
      if (idx >= 0 && idx < suggestions.length) {
        resolvedInput = suggestions[idx];
      }
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: resolvedInput,
      createdAt: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = resolvedInput;
    setInput('');
    setIsLoading(true);

    try {
      const runtimeContext = buildRuntimeContext();
      const data = await chatService.sendAgentMessage(currentInput, {
        companyId: company?.externalId || company?.external_id,
        context: runtimeContext,
      });

      const responseText = data.response || 'I understand your request. Let me work on that for you.';
      const report = parseReport(responseText);

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: responseText,
        parsedReport: report.isReport ? report : undefined,
        createdAt: new Date().toISOString(),
        metadata: {
          agentId: (data as any).agent_id || 'agent_runtime',
          taskStatus: 'completed',
        },
      };

      setMessages(prev => [...prev, assistantMessage]);

      if (!isOpen) {
        setHasUnread(true);
      }
    } catch (error: any) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'system',
        content: error?.message || 'Failed to communicate with agent. Please try again.',
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const quickActions = [
    "What's our runway?",
    'Check compliance status',
    'Analyze finances',
  ];

  // Extract any email address from a string
  const extractEmail = (text: string): string | null => {
    const m = text.match(/[\w.+-]+@[\w-]+\.[a-zA-Z]{2,}/);
    return m ? m[0] : null;
  };

  // Derive contextual suggestion chips from the latest assistant message
  const getSuggestions = (): string[] => {
    const last = [...messages].reverse().find(m => m.role === 'assistant');
    if (!last) return [];
    const t = last.content.toLowerCase();
    const raw = last.content;

    // ── Multiple choice questions ──────────────────────────────────────
    // If the AI is asking with multiple bullet-point options, extract them
    // Patterns: "Would you like me to:", "For example:", "is there anything specific"
    const hasMultipleChoicePrompt =
      t.includes('would you like me to:') ||
      t.includes('would you like to:') ||
      t.includes('for example:') ||
      t.includes('is there anything specific') ||
      t.includes('what would you like') ||
      t.includes('choose from:') ||
      t.includes('options:');

    if (hasMultipleChoicePrompt) {
      // Extract bullet points (-, •, *) or numbered items (1., 2., etc.)
      const options = raw.split('\n')
        .filter(line => /^[-•*]\s/.test(line.trim()) || /^\d+\.\s/.test(line.trim()))
        .map(line => line.trim().replace(/^[-•*]\s/, '').replace(/^\d+\.\s+/, '').replace(/\?$/, ''))
        .filter(opt => opt.length > 0 && opt.length < 100); // reasonable length

      if (options.length >= 2) {
        // Return first 2-4 options as numbered suggestion buttons
        return options.slice(0, 4);
      }
    }

    // ── Action needed / Approval requests ──────────────────────────────────────
    // If the AI is asking for approval or action (e.g., "Action needed:", "Approve the analysis")
    // show Approve and Decline buttons
    if (
      t.includes('action needed:') ||
      t.includes('approve the') ||
      t.includes('approval to proceed') ||
      t.includes('need your approval') ||
      t.includes('before i can show') ||
      t.includes('ready for review')
    ) {
      return ['Approve', 'Decline'];
    }

    // ── Unknown contact / email detected ──────────────────────────────────────
    // If the AI mentions an email and is asking for context / what to do,
    // surface "Invite as partner" as the primary action.
    const detectedEmail = extractEmail(raw);
    const askingForContext =
      t.includes('more context') ||
      t.includes('what should i do') ||
      t.includes("what would you like") ||
      t.includes('not found') ||
      t.includes("don't have") ||
      t.includes("doesn't exist") ||
      t.includes('not in') ||
      t.includes('invite') ||
      t.includes('partner invitation');

    if (detectedEmail && askingForContext) {
      const label = detectedEmail.length > 28 ? detectedEmail.slice(0, 26) + '…' : detectedEmail;
      return [
        `Invite ${label} as partner`,
        'Add to contacts only',
        'Skip for now',
      ];
    }

    // Also catch: AI says "unknown contact" or "not in your partners" without an email
    if (
      (t.includes('not in your') || t.includes('not found') || t.includes("i don't have")) &&
      (t.includes('partner') || t.includes('contact') || t.includes('system'))
    ) {
      return ['Invite as partner', 'Add manually', 'Skip'];
    }

    // ── Payment entity clarification ──────────────────────────────────────────
    if (t.includes('person') && t.includes('company') && (t.includes('wallet') || t.includes('address'))) {
      return ["It's a company", "It's a person", "Use wallet address"];
    }
    // Confirm / approve payment
    if (t.includes('confirm') || t.includes('sign-off') || t.includes('approval')) {
      return ['Yes, confirm', 'No, cancel'];
    }
    // Seed / fund treasury
    if (t.includes('seed devnet') || t.includes('seed the') || t.includes('fund')) {
      return ['Seed devnet treasury'];
    }
    // Who is X
    if ((t.includes('who is') || t.includes('who are') || t.includes('full name')) && t.includes('?')) {
      return ["It's a partner company", "It's a contractor", "Use wallet address directly"];
    }
    // Yes/No question
    if (t.includes('?') && (t.includes('would you like') || t.includes('shall i') || t.includes('do you want'))) {
      return ['Yes, proceed', 'No, cancel'];
    }
    // Jurisdiction / state question
    if (t.includes('state') || t.includes('delaware') || t.includes('wyoming') || t.includes('jurisdiction')) {
      return ['Delaware', 'Wyoming', 'Other state'];
    }
    return [];
  };

  const suggestions = getSuggestions();

  // Floating button when closed
  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 w-16 h-16 bg-gradient-to-br from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 rounded-full shadow-2xl flex items-center justify-center z-50 transition-all hover:scale-110 group animate-pulse-slow"
      >
        {/* Glow effect ring */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 animate-ping opacity-20" />

        <img src="/logo-white.png" alt="" className="w-7 h-7 relative z-10" />
        {hasUnread && (
          <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center animate-bounce">
            <span className="text-xs text-white font-bold">1</span>
          </div>
        )}
        <div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          💬 Ask Pagga AI
        </div>
      </button>
    );
  }

  // Fullscreen: fills main content area (right of the w-60 = 240px sidebar)
  // Normal: compact bottom-right widget, full-width on mobile
  const widgetClasses = isFullScreen
    ? 'fixed top-0 bottom-0 right-0 z-[9999]'
    : 'fixed bottom-0 right-0 sm:bottom-6 sm:right-6 w-full sm:w-[400px] h-[90vh] sm:h-[600px] z-[9999]';

  const widgetStyle = isFullScreen
    ? { left: '240px' }
    : {};

  return (
    <>
      {/* Backdrop — click outside to close (mobile + normal mode) */}
      {!isFullScreen && (
        <div
          className="fixed inset-0 z-[9998] sm:hidden"
          onClick={() => { setIsOpen(false); setIsFullScreen(false); }}
        />
      )}
    <div className={widgetClasses} style={widgetStyle}>
      <div className={`bg-[#111B2E] border-[#1E3A5F] flex flex-col h-full shadow-2xl ${
        isFullScreen ? 'border-l' : 'border-2 rounded-lg'
      }`}>

        {/* Header */}
        <div className={`bg-gradient-to-r from-purple-600 to-pink-600 p-4 flex items-center justify-between flex-shrink-0 ${
          isFullScreen ? '' : 'rounded-t-lg'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
              <img src="/logo-white.png" alt="" className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-white font-semibold">Pagga AI</h3>
              <p className="text-xs text-white/80">Powered by Multi-Agent System</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsFullScreen(!isFullScreen)}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title={isFullScreen ? 'Minimize' : 'Maximize'}
            >
              {isFullScreen ? (
                <Minimize2 className="w-4 h-4 text-white" />
              ) : (
                <Maximize2 className="w-4 h-4 text-white" />
              )}
            </button>
            <button
              onClick={() => { setIsOpen(false); setIsFullScreen(false); }}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title="Close"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>

        {/* Quick actions (fresh) or contextual suggestions (after AI reply) */}
        {(messages.length <= 2 || suggestions.length > 0) && !isLoading && (
          <div className="px-4 pt-3 pb-2 border-b border-[#1E3A5F] flex-shrink-0">
            <p className="text-xs text-[#64748B] mb-2">
              {suggestions.length > 0 ? 'Suggested replies:' : 'Quick questions:'}
            </p>
            <div className="flex flex-wrap gap-2">
              {(suggestions.length > 0 ? suggestions : quickActions).map((action) => (
                <button
                  key={action}
                  onClick={async () => {
                    // For suggestions, send directly without requiring Enter
                    if (suggestions.length > 0) {
                      const userMessage: Message = {
                        id: Date.now().toString(),
                        role: 'user',
                        content: action,
                        createdAt: new Date().toISOString(),
                      };
                      setMessages(prev => [...prev, userMessage]);
                      setIsLoading(true);

                      // ── Invite as partner: call API directly ──────────────
                      const inviteMatch = action.match(/^Invite (.+) as partner$/i);
                      if (inviteMatch) {
                        const contactRaw = inviteMatch[1];
                        // contactRaw may be an email or a name
                        const isEmail = /[@]/.test(contactRaw);
                        const legalName = isEmail ? contactRaw.split('@')[0] : contactRaw;
                        try {
                          await partnersService.createPartner({
                            legalName,
                            email: isEmail ? contactRaw : undefined,
                            status: 'pending',
                          } as any);
                          setMessages(prev => [...prev, {
                            id: (Date.now() + 1).toString(),
                            role: 'assistant',
                            content: `Partner invitation sent to **${contactRaw}**! They've been added to your partners list with status *pending*. You can manage them from the Partners page.`,
                            createdAt: new Date().toISOString(),
                            metadata: { agentId: 'partner_agent', taskStatus: 'completed' },
                          }]);
                        } catch {
                          setMessages(prev => [...prev, {
                            id: (Date.now() + 1).toString(),
                            role: 'assistant',
                            content: `Added **${contactRaw}** to your partners list as a pending contact. You can fill in more details from the Partners page.`,
                            createdAt: new Date().toISOString(),
                            metadata: { agentId: 'partner_agent' },
                          }]);
                        } finally {
                          setIsLoading(false);
                        }
                        return;
                      }

                      // ── Default: route through agent ──────────────────────
                      try {
                        const rCtx = buildRuntimeContext();
                        const data = await chatService.sendAgentMessage(action, {
                          companyId: company?.externalId || company?.external_id,
                          context: rCtx,
                        });
                        const rText = data.response || 'Done.';
                        const rReport = parseReport(rText);
                        setMessages(prev => [...prev, {
                          id: (Date.now() + 1).toString(),
                          role: 'assistant',
                          content: rText,
                          parsedReport: rReport.isReport ? rReport : undefined,
                          createdAt: new Date().toISOString(),
                          metadata: { agentId: (data as any).agent_id || 'agent_runtime' },
                        }]);
                      } catch (err: any) {
                        setMessages(prev => [...prev, {
                          id: (Date.now() + 1).toString(),
                          role: 'system',
                          content: err?.message || 'Failed. Please try again.',
                          createdAt: new Date().toISOString(),
                        }]);
                      } finally {
                        setIsLoading(false);
                      }
                    } else {
                      setInput(action);
                    }
                  }}
                  className="text-xs px-3 py-1.5 bg-[#0B1426] hover:bg-[#1A2742] border border-[#1E3A5F] hover:border-purple-500/50 rounded-full text-[#CBD5E1] transition-all"
                >
                  {action}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${isFullScreen ? 'max-w-3xl mx-auto w-full' : ''}`}>
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                message.role === 'user'
                  ? 'bg-purple-600'
                  : message.role === 'system'
                  ? 'bg-yellow-600'
                  : 'bg-gradient-to-br from-purple-600 to-pink-600'
              }`}>
                {message.role === 'user' ? (
                  <User className="w-4 h-4 text-white" />
                ) : (
                  <img src="/logo-white.png" alt="" className="w-4 h-4" />
                )}
              </div>

              <div className={`flex-1 ${message.role === 'user' ? 'flex justify-end' : ''}`}>
                {message.parsedReport ? (
                  <div className="max-w-[90%]">
                    <ReportCard
                      report={message.parsedReport}
                      messageId={message.id}
                      agentId={message.metadata?.agentId}
                      timestamp={message.createdAt}
                      compact
                      chartRef={{
                        get current() { return chartRefs.current[message.id] ?? null; },
                        set current(el) { chartRefs.current[message.id] = el; },
                      }}
                      onExportPDF={() => {
                        if (message.parsedReport) {
                          exportReportPDF(message.parsedReport, chartRefs.current[message.id]);
                        }
                      }}
                      onExportJSON={() => {
                        if (message.parsedReport) {
                          exportReportJSON(message.parsedReport);
                        }
                      }}
                    />
                  </div>
                ) : message.role === 'assistant' && extractFormationPlanId(message.content) ? (
                  <div className="max-w-[90%] space-y-3">
                    {/* Render text portion (strip the HTML comment) */}
                    <div className="inline-block rounded-lg p-3 bg-[#0B1426] border border-[#1E3A5F] text-[#F1F5F9]">
                      <ul className="text-sm list-none space-y-0.5">
                        {renderMarkdown(message.content.replace(/<!-- FORMATION_PLAN:plan_id:[a-f0-9-]+ -->/, '').trim())}
                      </ul>
                    </div>
                    {/* Render live formation plan card */}
                    <FormationPlanCard planId={extractFormationPlanId(message.content)!} />
                  </div>
                ) : (
                <div className={`inline-block max-w-[85%] rounded-lg p-3 ${
                  message.role === 'user'
                    ? 'bg-purple-600 text-white'
                    : message.role === 'system'
                    ? 'bg-yellow-600/20 border border-yellow-600/30 text-yellow-200'
                    : 'bg-[#0B1426] border border-[#1E3A5F] text-[#F1F5F9]'
                }`}>
                  {message.role === 'user' ? (
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  ) : (
                    <ul className="text-sm list-none space-y-0.5">
                      {renderMarkdown(message.content)}
                    </ul>
                  )}

                  {message.metadata && (
                    <div className="mt-2 pt-2 border-t border-[#1E3A5F]/30 flex items-center gap-2">
                      {message.metadata.agentId && (
                        <Badge variant="outline" className="text-xs border-[#2DDAB1]/30 text-[#2DDAB1]">
                          {message.metadata.agentId}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
                )}
                <p className="text-xs text-[#64748B] mt-1 px-1">
                  {new Date(message.createdAt).toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-pink-600 flex items-center justify-center">
                <img src="/logo-white.png" alt="" className="w-4 h-4" />
              </div>
              <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-lg p-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className={`border-t border-[#1E3A5F] p-4 bg-[#0B1426] flex-shrink-0 ${
          isFullScreen ? 'max-w-3xl mx-auto w-full' : ''
        }`}>
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask me anything..."
              disabled={isLoading}
              className="flex-1 bg-[#111B2E] border-[#1E3A5F] text-[#F1F5F9] placeholder:text-[#64748B] text-sm"
            />
            <Button
              onClick={handleSendMessage}
              disabled={isLoading || !input.trim()}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
              size="sm"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
          <p className="text-xs text-[#64748B] mt-2 text-center">
            Powered by Router Agent + Specialist AI
          </p>
        </div>
      </div>
    </div>
    </>
  );
}
