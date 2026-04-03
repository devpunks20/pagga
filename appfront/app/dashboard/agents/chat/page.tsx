'use client';

import { useState, useEffect, useRef, Suspense, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Send, Bot, User, Loader2, CheckCircle, Clock, AlertCircle, UserPlus, AtSign, SkipForward, FileText, Download, Activity, ShieldCheck, ThumbsUp, ThumbsDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { chatService } from '@/lib/api/chat';
import { partnersService, type Partner } from '@/lib/api/partners';
import { treasuryService, type TreasuryOverview } from '@/lib/api/treasury';
import { companiesService } from '@/lib/api/companies';
import { getAgentConfig, type FlowStep, type AgentRuntimeContext, type CompanyContext } from '@/lib/agentConfigs';
import type { Company } from '@/types/api';
import { parseReport, type ParsedReport } from '@/lib/reportParser';
import ReportCard from '@/components/chat/ReportCard';
import { exportReportPDF, exportReportJSON } from '@/lib/reportExport';
import { agentActionsService, type AgentAction as AgentActionType } from '@/lib/api/agent-actions';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  requestId?: string;
  createdAt: string;
  parsedReport?: ParsedReport;
  metadata?: {
    agentId?: string;
    taskStatus?: string;
    tokensUsed?: number;
  };
}
const AGENT_SECTIONS = [
  {
    label: 'CFO',
    agents: [
      { id: 'cfo', name: 'CFO', icon: '💰', desc: 'Finance & Treasury' },
      { id: 'intelligence', name: 'Analytics', icon: '📊', desc: 'Data & Insights' },
      { id: 'payroll', name: 'Payroll', icon: '💸', desc: 'Payments (USDC)' },
    ],
  },
  {
    label: 'COO',
    agents: [
      { id: 'legal', name: 'Legal', icon: '📜', desc: 'Contracts & Equity' },
      { id: 'formation', name: 'Formation', icon: '🏛️', desc: 'Incorporation' },
      { id: 'compliance', name: 'Compliance', icon: '🛡️', desc: 'KYC/AML' },
    ],
  },
];

const SPECIALIST_AGENTS = AGENT_SECTIONS.flatMap(s => s.agents);

// ─── Parse follow-up options from backend responses ─────────────────────────

interface SuggestedOption {
  label: string;
  value: string;
}

const NUM_EMOJI = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣'];

function parseResponseOptions(text: string): SuggestedOption[] {
  const lines = text.split('\n');
  const options: SuggestedOption[] = [];

  for (const line of lines) {
    // Match bullet points (-, •) or numbered items (1., 2., etc.)
    const bulletMatch = line.match(/^[-•]\s+(.+)$/);
    const numberedMatch = line.match(/^\d+\.\s+(.+)$/);
    const match = bulletMatch || numberedMatch;
    if (match) {
      const raw = match[1].trim();
      const label = raw.replace(/\*\*/g, '');
      options.push({ label, value: label });
    }
  }

  return options.length >= 2 ? options : [];
}

function stripOptionsFromContent(text: string): string {
  const lines = text.split('\n');
  const filtered = lines.filter(line => !line.match(/^[-•]\s+.+$/) && !line.match(/^\d+\.\s+.+$/));
  return filtered.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Generate contextual quick-reply suggestions from response keywords — always returns at least generic options */
function generateContextualSuggestions(text: string): SuggestedOption[] {
  const lower = text.toLowerCase();
  const suggestions: SuggestedOption[] = [];

  if (/transaction|history|wallet|balance/.test(lower)) {
    suggestions.push({ label: 'Show transaction history', value: 'Show me the full transaction history' });
    suggestions.push({ label: 'Summarize recent activity', value: 'Summarize my recent transaction activity' });
  }
  if (/treasury|yield|usdc|stablecoin/.test(lower)) {
    suggestions.push({ label: 'Treasury overview', value: 'Show me the treasury overview' });
    suggestions.push({ label: 'Yield opportunities', value: 'What yield opportunities are available?' });
  }
  if (/invoice|billing|payment terms/.test(lower)) {
    suggestions.push({ label: 'Create an invoice', value: 'I want to create an invoice' });
    suggestions.push({ label: 'Outstanding invoices', value: 'Show me outstanding invoices' });
  }
  if (/legal|contract|agreement|nda|safe/.test(lower)) {
    suggestions.push({ label: 'Draft a contract', value: 'I want to draft a contract' });
    suggestions.push({ label: 'Review agreements', value: 'Show me my existing agreements' });
  }
  if (/payroll|salary|compensation|contractor/.test(lower)) {
    suggestions.push({ label: 'Set up payroll', value: 'I want to set up payroll' });
    suggestions.push({ label: 'Payment schedule', value: 'Show me the payment schedule' });
  }
  if (/incorporat|formation|company|entity/.test(lower)) {
    suggestions.push({ label: 'Start incorporation', value: 'I want to incorporate a company' });
    suggestions.push({ label: 'Formation status', value: 'What is my formation status?' });
  }
  if (/compliance|kyc|aml|regulat/.test(lower)) {
    suggestions.push({ label: 'Compliance check', value: 'Run a compliance check' });
    suggestions.push({ label: 'Compliance status', value: 'Show me compliance status' });
  }
  if (/expense|spending|cost|budget/.test(lower)) {
    suggestions.push({ label: 'Categorize expenses', value: 'Categorize my recent expenses' });
    suggestions.push({ label: 'Spending breakdown', value: 'Show me a spending breakdown' });
  }

  // Deduplicate (keywords can overlap)
  const seen = new Set<string>();
  const unique = suggestions.filter(s => {
    if (seen.has(s.value)) return false;
    seen.add(s.value);
    return true;
  });

  const result = unique.slice(0, 3);

  // Always add a generic "tell me more" so there's always at least one option
  result.push({ label: 'Tell me more', value: 'Can you tell me more about this?' });

  // If no keyword matched at all, provide useful generic fallbacks
  if (result.length === 1) {
    return [
      { label: 'Summarize this', value: 'Can you summarize what you just said?' },
      { label: 'What should I do next?', value: 'What should I do next?' },
      { label: 'Tell me more', value: 'Can you tell me more about this?' },
    ];
  }

  return result.slice(0, 4);
}

// ─── Flow step indicator ──────────────────────────────────────────────────────

function StepDots({ total, current }: { total: number; current: number }) {
  if (total <= 1) return null;
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`rounded-full transition-all ${
            i < current
              ? 'w-2 h-2 bg-[#2DDAB1]'
              : i === current
              ? 'w-3 h-2 bg-[#2DDAB1] opacity-80'
              : 'w-2 h-2 bg-[#1E3A5F]'
          }`}
        />
      ))}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

function AgentChatContent() {
  const searchParams = useSearchParams();
  const agentType = searchParams.get('agent');
  const config = getAgentConfig(agentType);

  // ── Flow state ──────────────────────────────────────────────────────────────
  const flowSteps = config.flow;
  const [flowStep, setFlowStep] = useState<number>(0);          // -1 = free chat
  const [flowAnswers, setFlowAnswers] = useState<Record<string, string>>({});
  const isInFlow = flowStep >= 0 && flowStep < flowSteps.length;
  const currentStep: FlowStep | null = isInFlow ? flowSteps[flowStep] : null;

  // ── Chat state ──────────────────────────────────────────────────────────────
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'system',
      content: flowSteps.length > 0 ? flowSteps[0].question : config.welcomeMessage,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [pendingInvite, setPendingInvite] = useState<string | null>(null);
  const [suggestedOptions, setSuggestedOptions] = useState<SuggestedOption[]>([]);

  // ── Context state (treasury, company) ──────────────────────────────────────
  const [treasury, setTreasury] = useState<TreasuryOverview | null>(null);
  const [company, setCompany] = useState<Company | null>(null);

  // ── @mention state ──────────────────────────────────────────────────────────
  const [mentionQuery, setMentionQuery] = useState('');
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);
  const [mentionStartIndex, setMentionStartIndex] = useState(-1);

  // ── Pending agent actions state ──────────────────────────────────────────────
  const [pendingActions, setPendingActions] = useState<AgentActionType[]>([]);
  const [approvingAction, setApprovingAction] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const chartRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => { scrollToBottom(); }, [messages]);

  // Load partners, treasury, and company data on mount
  useEffect(() => {
    partnersService.getPartners().then(setPartners).catch(() => {});
    treasuryService.getOverview().then(setTreasury).catch(() => {});
    companiesService.getCompanies().then(companies => {
      if (companies.length > 0) setCompany(companies[0]);
    }).catch(() => {});
  }, []);

  // Poll for pending agent actions every 20s
  useEffect(() => {
    const loadActions = () => {
      agentActionsService.getActions({ status: 'pending_approval' })
        .then(res => setPendingActions(res.actions || []))
        .catch(() => {});
    };
    loadActions();
    const interval = setInterval(loadActions, 20000);
    return () => clearInterval(interval);
  }, []);

  const handleApproveAction = async (actionId: string) => {
    setApprovingAction(actionId);
    try {
      await agentActionsService.approveAction(actionId);
      setPendingActions(prev => prev.filter(a => a.id !== actionId));
      const sysMsg: Message = {
        id: Date.now().toString(),
        role: 'system',
        content: `Action approved and execution started.`,
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, sysMsg]);
    } catch {
      // stay in list
    } finally {
      setApprovingAction(null);
    }
  };

  const handleRejectAction = async (actionId: string) => {
    setApprovingAction(actionId);
    try {
      await agentActionsService.rejectAction(actionId);
      setPendingActions(prev => prev.filter(a => a.id !== actionId));
    } catch {
      // stay in list
    } finally {
      setApprovingAction(null);
    }
  };

  // Build runtime context from loaded data
  const buildRuntimeContext = (): AgentRuntimeContext => {
    const ctx: AgentRuntimeContext = {
      agent_type: (config.id as AgentRuntimeContext['agent_type']),
    };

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

    // Include recent conversation history (last 10 messages)
    const recentMsgs = messages.filter(m => m.role !== 'system').slice(-10);
    if (recentMsgs.length > 0) {
      ctx.conversation_history = recentMsgs.map(m => ({
        role: m.role,
        content: m.content,
      }));
    }

    return ctx;
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowMentionDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredMentions = partners.filter(p =>
    p.legalName.toLowerCase().includes(mentionQuery.toLowerCase()) ||
    (p.dba?.toLowerCase() || '').includes(mentionQuery.toLowerCase())
  ).slice(0, 6);

  // ── Flow answer handler ─────────────────────────────────────────────────────

  const handleFlowAnswer = async (answer: string, stepOverride?: FlowStep, stepIndexOverride?: number) => {
    const step = stepOverride ?? currentStep;
    const stepIndex = stepIndexOverride ?? flowStep;
    if (!step || !answer.trim()) return;

    const newAnswers = { ...flowAnswers, [step.field]: answer.trim() };
    setFlowAnswers(newAnswers);

    // Add user bubble
    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: answer.trim(),
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');

    const nextIndex = stepIndex + 1;

    if (nextIndex < flowSteps.length) {
      // Show next question as assistant bubble
      const nextStep = flowSteps[nextIndex];
      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'system',
        content: nextStep.question,
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, botMsg]);
      setFlowStep(nextIndex);
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      // All steps answered → compose and send
      setFlowStep(-1);
      const composed = config.composePrompt(newAnswers);
      await sendToBackend(composed);
    }
  };

  // ── Skip flow ───────────────────────────────────────────────────────────────

  const skipFlow = () => {
    setFlowStep(-1);
    const skipMsg: Message = {
      id: Date.now().toString(),
      role: 'system',
      content: "Sure! Just type your request below and I'll help you.",
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, skipMsg]);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  // ── Send to backend ─────────────────────────────────────────────────────────

  // Determine if we're in direct-agent mode (bypass hub) or hub mode
  const isDirectMode = !!agentType && agentType !== 'default';

  const sendToBackend = async (messageText: string) => {
    if (!messageText.trim() || isLoading) return;

    setIsLoading(true);
    setPendingInvite(null);

    try {
      const cleanMessage = messageText.replace(/\u00A0/g, ' ');
      const runtimeContext = buildRuntimeContext();
      const companyId = company?.externalId || company?.external_id;

      let responseText: string;
      let agentIdUsed: string;
      let toolsUsed: string[] | undefined;
      let tokensUsed: number | undefined;

      if (isDirectMode) {
        // Direct agent mode — bypass hub, talk to specialist directly
        const data = await chatService.sendDirectAgentMessage(agentType!, cleanMessage, {
          companyId,
          context: runtimeContext,
        });
        responseText = data.response || 'I understand your request. Let me work on that for you.';
        agentIdUsed = data.agent_id || agentType!;
        toolsUsed = data.tools_used;
        tokensUsed = data.tokens_used;
      } else {
        // Hub mode — let the orchestrator route to the right agent(s)
        const data = await chatService.sendAgentMessage(cleanMessage, {
          companyId,
          context: runtimeContext,
        });
        responseText = data.response || 'I understand your request. Let me work on that for you.';
        agentIdUsed = 'hub';
      }

      // Parse follow-up options from the response (bullet points first, then contextual)
      const parsed = parseResponseOptions(responseText);
      const displayContent = parsed.length > 0 ? stripOptionsFromContent(responseText) : responseText;
      const suggestions = parsed.length > 0 ? parsed : generateContextualSuggestions(responseText);

      // Detect structured report content
      const report = parseReport(displayContent);

      // Add export suggestions for report responses
      if (report.isReport) {
        suggestions.unshift(
          { label: 'Download PDF', value: '__export_pdf__' },
          { label: 'Download JSON', value: '__export_json__' },
        );
      }
      setSuggestedOptions(suggestions);

      const msgId = Date.now().toString();
      const assistantMessage: Message = {
        id: msgId,
        role: 'assistant',
        content: displayContent,
        parsedReport: report.isReport ? report : undefined,
        createdAt: new Date().toISOString(),
        metadata: {
          agentId: agentIdUsed,
          taskStatus: 'completed',
          tokensUsed,
        },
      };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error: any) {
      let errorContent = error?.message || 'Failed to communicate with agent runtime';

      // Check if this is a 500 error from the CFO agent - likely due to missing treasury data
      if (error?.response?.status === 500 && isDirectMode && agentType === 'cfo') {
        errorContent = "I'm unable to generate financial projections at the moment. This typically happens when:\n\n" +
          "• No treasury wallet is configured\n" +
          "• No transaction history is available\n" +
          "• Required financial data is missing\n\n" +
          "Please ensure your company has a primary wallet configured and some transaction history, then try again.";
      } else if (error?.response?.status === 500) {
        errorContent = `I encountered an error processing your request${agentType ? ` (${agentType} agent)` : ''}. ${errorContent}\n\n` +
          "This might be due to missing data or a temporary service issue. Please try again or contact support if the problem persists.";
      }

      const errorMessage: Message = {
        id: Date.now().toString(),
        role: 'system',
        content: errorContent,
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // ── Free chat send ──────────────────────────────────────────────────────────

  const extractCompanyName = (text: string): string | null => {
    const mention = text.match(/@([A-Za-z][\w\s]{0,30}?)(?:\s|$)/);
    if (mention) return mention[1].trim();
    const withPattern = text.match(
      /\b(?:nda|contract|agreement|invoice|deal)\b.*?\b(?:with|for|to)\s+([A-Z][a-zA-Z&\s]{1,40}?)(?:\s+(?:to|for|about|on|and|at|\.|,|$)|\s*$)/i
    );
    if (withPattern) return withPattern[1].trim();
    const quoted = text.match(/["']([A-Za-z][\w\s]{1,30}?)["']/);
    if (quoted) return quoted[1].trim();
    return null;
  };

  const isActionableMessage = (text: string): boolean =>
    /\b(nda|contract|agreement|invoice|incorporate|formation|invite|send|create|draft|generate|partner|counterpart)\b/i.test(text);

  const handleSendFreeChat = async () => {
    let text = input.trim();
    if (!text) return;

    // Resolve numbered replies: if user types "1", "2", "3", or "4" and there are suggested options, pick that option
    const numMatch = text.match(/^(\d)$/);
    if (numMatch && suggestedOptions.length >= 2) {
      const idx = parseInt(numMatch[1], 10) - 1;
      if (idx >= 0 && idx < suggestedOptions.length) {
        text = suggestedOptions[idx].value;
      }
    }

    setInput('');
    setSuggestedOptions([]);

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMessage]);

    if (isActionableMessage(text)) {
      const detected = extractCompanyName(text);
      if (detected) {
        const alreadyPartner = partners.some(
          p =>
            p.legalName.toLowerCase().includes(detected.toLowerCase()) ||
            (p.dba?.toLowerCase() || '').includes(detected.toLowerCase())
        );
        if (!alreadyPartner) setPendingInvite(detected);
      }
    }

    await sendToBackend(text);
  };

  // ── Input change with @mention detection ───────────────────────────────────

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cursorPos = e.target.selectionStart ?? value.length;
    setInput(value);

    const textBeforeCursor = value.slice(0, cursorPos);
    const atIndex = textBeforeCursor.lastIndexOf('@');
    if (atIndex !== -1) {
      const charBeforeAt = atIndex > 0 ? textBeforeCursor[atIndex - 1] : ' ';
      const afterAt = textBeforeCursor.slice(atIndex + 1);
      if (/\s/.test(charBeforeAt) && !afterAt.includes(' ')) {
        setMentionQuery(afterAt);
        setMentionStartIndex(atIndex);
        setShowMentionDropdown(true);
        return;
      }
    }
    setShowMentionDropdown(false);
    setMentionStartIndex(-1);
  };

  const handleSelectMention = (partner: Partner) => {
    const name = partner.legalName;
    const tag = '@' + name.replace(/ /g, '\u00A0');
    const before = input.slice(0, mentionStartIndex);
    const after = input.slice(mentionStartIndex + 1 + mentionQuery.length);
    setInput(`${before}${tag}${after}`);
    setShowMentionDropdown(false);
    setMentionStartIndex(-1);
    setMentionQuery('');
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setShowMentionDropdown(false); return; }
    if (e.key === 'Enter' && !e.shiftKey && !showMentionDropdown) {
      e.preventDefault();
      if (isInFlow) {
        handleFlowAnswer(input);
      } else {
        handleSendFreeChat();
      }
    }
  };

  // ── Helpers ─────────────────────────────────────────────────────────────────

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-500/10 text-green-400 border-green-500/30';
      case 'running': return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
      case 'failed': return 'bg-red-500/10 text-red-400 border-red-500/30';
      default: return 'bg-[#94A3B8]/10 text-[#94A3B8] border-[#94A3B8]/30';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-3 h-3" />;
      case 'running': return <Loader2 className="w-3 h-3 animate-spin" />;
      case 'failed': return <AlertCircle className="w-3 h-3" />;
      default: return <Clock className="w-3 h-3" />;
    }
  };

  const renderMessageContent = (content: string) => {
    const nodes: ReactNode[] = [];
    const escRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const partnerAlts = partners.length > 0
      ? partners.slice().sort((a, b) => b.legalName.length - a.legalName.length)
          .map(p => escRx(p.legalName).replace(/ /g, '[\u00A0 ]'))
      : [];
    const namePattern = partnerAlts.length > 0
      ? `(?:${partnerAlts.join('|')}|\\w[\\w\u00A0]{0,40}?)`
      : `\\w[\\w\u00A0]{0,40}?`;
    const mentionRegex = new RegExp(
      `((?:^|[ \\t\\n]))(@${namePattern})(?=[ \\t\\n]|$|[^\\w\u00A0])`, 'g',
    );
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = mentionRegex.exec(content)) !== null) {
      const prefix = match[1];
      const mention = match[2];
      const matchStart = match.index;
      nodes.push(<span key={lastIndex}>{content.slice(lastIndex, matchStart + prefix.length)}</span>);
      nodes.push(
        <span key={matchStart + prefix.length} className="inline-flex items-center gap-0.5 bg-purple-500/20 text-purple-300 rounded px-1 font-medium">
          <AtSign className="w-3 h-3" />
          {mention.slice(1).replace(/\u00A0/g, ' ')}
        </span>
      );
      lastIndex = matchStart + prefix.length + mention.length;
    }
    if (lastIndex < content.length) nodes.push(<span key={lastIndex}>{content.slice(lastIndex)}</span>);
    return nodes.length > 0 ? nodes : <span>{content}</span>;
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className={`w-12 h-12 bg-gradient-to-br ${config.gradient} rounded-full flex items-center justify-center`}>
              <span className="text-xl">{config.icon}</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#F1F5F9]">{config.title}</h1>
              <p className="text-sm text-[#94A3B8]">{config.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chat Interface */}
          <div className="lg:col-span-2">
            <Card className="bg-[#111B2E] border-[#1E3A5F] flex flex-col h-[calc(100vh-200px)]">
              <CardHeader className="border-b border-[#1E3A5F]">
                <CardTitle className="text-[#F1F5F9] flex items-center gap-2">
                  <Bot className="w-5 h-5 text-[#2DDAB1]" />
                  {config.id === 'default' ? 'Hub Agent Chat' : `${config.name} (Direct)`}
                  {isDirectMode && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 font-normal">
                      DIRECT
                    </span>
                  )}
                  {!isDirectMode && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-400 border border-purple-500/30 font-normal">
                      HUB
                    </span>
                  )}
                  {isInFlow && (
                    <span className="ml-auto flex items-center gap-2">
                      <StepDots total={flowSteps.length} current={flowStep} />
                      <span className="text-xs text-[#64748B]">
                        Step {flowStep + 1} / {flowSteps.length}
                      </span>
                    </span>
                  )}
                  {!isInFlow && partners.length > 0 && (
                    <span className="text-xs text-[#64748B] ml-auto font-normal">
                      {partners.length} partner{partners.length !== 1 ? 's' : ''} • type @ to mention
                    </span>
                  )}
                </CardTitle>
              </CardHeader>

              <CardContent className="flex-1 flex flex-col p-0">
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                        message.role === 'user'
                          ? 'bg-purple-600'
                          : message.role === 'system'
                          ? 'bg-[#2DDAB1]'
                          : `bg-gradient-to-br ${config.gradient}`
                      }`}>
                        {message.role === 'user' ? (
                          <User className="w-4 h-4 text-white" />
                        ) : (
                          <Bot className="w-4 h-4 text-white" />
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
                        ) : (
                        <div className={`inline-block max-w-[80%] rounded-lg p-4 ${
                          message.role === 'user'
                            ? 'bg-purple-600 text-white'
                            : 'bg-[#0B1426] border border-[#1E3A5F] text-[#F1F5F9]'
                        }`}>
                          <p className="text-sm whitespace-pre-wrap">
                            {renderMessageContent(message.content)}
                          </p>
                          {message.metadata && (
                            <div className="mt-3 pt-3 border-t border-[#1E3A5F]/30 flex items-center gap-2 flex-wrap">
                              {message.metadata.agentId && (
                                <span className="text-xs px-2 py-0.5 rounded border border-[#2DDAB1]/30 text-[#2DDAB1]">
                                  {message.metadata.agentId}
                                </span>
                              )}
                              {message.metadata.taskStatus && (
                                <span className={`text-xs px-2 py-0.5 rounded border flex items-center gap-1 ${getStatusColor(message.metadata.taskStatus)}`}>
                                  {getStatusIcon(message.metadata.taskStatus)}
                                  <span>{message.metadata.taskStatus}</span>
                                </span>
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
                      <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${config.gradient} flex items-center justify-center`}>
                        <Bot className="w-4 h-4 text-white" />
                      </div>
                      <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-lg p-4">
                        <div className="flex items-center gap-2">
                          <Loader2 className="w-4 h-4 text-[#2DDAB1] animate-spin" />
                          <span className="text-sm text-[#94A3B8]">Agent is thinking...</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Invite banner */}
                {pendingInvite && (
                  <div className="mx-4 mb-2 bg-gradient-to-r from-purple-500/15 to-pink-500/10 border border-purple-500/40 rounded-xl p-4 animate-in slide-in-from-bottom-2 duration-300">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-purple-600/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <UserPlus className="w-4 h-4 text-purple-400" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[#F1F5F9]">
                            Invite <span className="text-purple-300">{pendingInvite}</span> to Pagga
                          </p>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            They can onboard, sign documents, and transact directly on the platform
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                          size="sm"
                          className="bg-purple-600 hover:bg-purple-700 text-white text-xs h-8 px-3"
                          onClick={() => {
                            sendToBackend(`Send an invitation to ${pendingInvite} to join Pagga as a partner`);
                            setPendingInvite(null);
                          }}
                        >
                          <UserPlus className="w-3 h-3 mr-1.5" />
                          Send Invite
                        </Button>
                        <button onClick={() => setPendingInvite(null)} className="text-xs text-[#64748B] hover:text-[#94A3B8] px-1">✕</button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Flow option buttons ─────────────────────────────────── */}
                {isInFlow && currentStep?.options && currentStep.options.length > 0 && !isLoading && (
                  <div className="px-4 pb-3">
                    <div className="grid grid-cols-2 gap-2">
                      {currentStep.options.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => handleFlowAnswer(opt.value)}
                          className="flex items-center gap-2 px-4 py-3 bg-[#0B1426] hover:bg-[#162035] border border-[#1E3A5F] hover:border-[#2DDAB1]/50 rounded-xl text-sm text-[#F1F5F9] transition-all text-left group"
                        >
                          {opt.emoji && <span className="text-base leading-none">{opt.emoji}</span>}
                          <span className="leading-tight">{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Suggested follow-up options ─────────────────────────── */}
                {!isInFlow && suggestedOptions.length > 0 && !isLoading && (
                  <div className="px-4 pb-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className="flex items-center gap-2 mb-2 px-1">
                      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#1E3A5F] to-transparent" />
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#64748B]">Quick replies</span>
                      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#1E3A5F] to-transparent" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {suggestedOptions.map((opt, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            const selected = opt.value;

                            // Handle export actions
                            if (selected === '__export_pdf__' || selected === '__export_json__') {
                              const lastReport = [...messages].reverse().find(m => m.parsedReport);
                              if (lastReport?.parsedReport) {
                                if (selected === '__export_pdf__') {
                                  exportReportPDF(lastReport.parsedReport, chartRefs.current[lastReport.id]);
                                } else {
                                  exportReportJSON(lastReport.parsedReport);
                                }
                              }
                              return;
                            }

                            setSuggestedOptions([]);
                            const userMsg: Message = {
                              id: Date.now().toString(),
                              role: 'user',
                              content: selected,
                              createdAt: new Date().toISOString(),
                            };
                            setMessages(prev => [...prev, userMsg]);
                            sendToBackend(selected);
                          }}
                          className="flex items-center gap-2.5 px-4 py-3 bg-[#0B1426] hover:bg-[#162035] border border-[#1E3A5F] hover:border-[#2DDAB1]/50 rounded-xl text-sm text-[#F1F5F9] transition-all text-left group"
                        >
                          <span className="text-base leading-none flex-shrink-0">
                            {opt.value === '__export_pdf__' ? '📄' : opt.value === '__export_json__' ? '{ }' : (NUM_EMOJI[i] ?? '·')}
                          </span>
                          <span className="leading-tight">{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Input area ──────────────────────────────────────────── */}
                <div className="border-t border-[#1E3A5F] p-4">
                  <div className="relative">
                    {/* @mention dropdown */}
                    {showMentionDropdown && filteredMentions.length > 0 && (
                      <div
                        ref={dropdownRef}
                        className="absolute bottom-full mb-2 left-0 right-0 bg-[#111B2E] border border-[#1E3A5F] rounded-lg shadow-xl z-50 overflow-hidden"
                      >
                        <div className="px-3 py-2 border-b border-[#1E3A5F]">
                          <p className="text-xs text-[#64748B]">Partners — select to mention</p>
                        </div>
                        {filteredMentions.map((partner) => (
                          <button
                            key={partner.id}
                            onMouseDown={(e) => { e.preventDefault(); handleSelectMention(partner); }}
                            className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-[#1A2742] transition-colors text-left"
                          >
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-pink-600 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                              {partner.legalName.charAt(0)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-[#F1F5F9] truncate">{partner.legalName}</p>
                              {partner.primaryContactEmail && (
                                <p className="text-xs text-[#64748B] truncate">{partner.primaryContactEmail}</p>
                              )}
                            </div>
                            <Badge variant={partner.status === 'active' ? 'success' : 'warning'} className="text-xs flex-shrink-0">
                              {partner.status}
                            </Badge>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Input
                        ref={inputRef}
                        value={input}
                        onChange={handleInputChange}
                        onKeyDown={handleKeyPress}
                        placeholder={
                          isInFlow
                            ? (currentStep?.placeholder ?? 'Type your answer…')
                            : 'Ask anything… type @ to mention a partner'
                        }
                        disabled={isLoading}
                        className="flex-1 bg-[#0B1426] border-[#1E3A5F] text-[#F1F5F9] placeholder:text-[#64748B]"
                      />
                      <Button
                        onClick={isInFlow ? () => handleFlowAnswer(input) : handleSendFreeChat}
                        disabled={isLoading || !input.trim()}
                        className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                      >
                        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>

                  {/* Skip guided flow */}
                  {isInFlow && (
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-xs text-[#64748B]">{config.footerText}</p>
                      <button
                        onClick={skipFlow}
                        className="flex items-center gap-1 text-xs text-[#64748B] hover:text-[#94A3B8] transition-colors"
                      >
                        <SkipForward className="w-3 h-3" />
                        Skip guide
                      </button>
                    </div>
                  )}
                  {!isInFlow && (
                    <p className="text-xs text-[#64748B] mt-2">{config.footerText}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9] text-sm">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {config.quickActions.map((item) => (
                  <button
                    key={item.q}
                    onClick={() => {
                      // Exit flow and send directly
                      setFlowStep(-1);
                      setSuggestedOptions([]);
                      const userMsg: Message = {
                        id: Date.now().toString(),
                        role: 'user',
                        content: item.q,
                        createdAt: new Date().toISOString(),
                      };
                      setMessages(prev => [...prev, userMsg]);
                      sendToBackend(item.q);
                    }}
                    disabled={isLoading}
                    className="w-full text-left text-sm p-3 bg-[#0B1426] hover:bg-[#1A2742] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span>{item.icon}</span>
                    <span className="flex-1">{item.action}</span>
                  </button>
                ))}
              </CardContent>
            </Card>

            {/* Partners for @mention */}
            {partners.length > 0 && (
              <Card className="bg-[#111B2E] border-[#1E3A5F]">
                <CardHeader>
                  <CardTitle className="text-[#F1F5F9] text-sm flex items-center gap-2">
                    <AtSign className="w-4 h-4 text-[#2DDAB1]" />
                    Mentionable Partners
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {partners.slice(0, 5).map((partner) => (
                    <button
                      key={partner.id}
                      onClick={() => {
                        const mention = `@${partner.legalName} `;
                        setInput(prev => prev + mention);
                        inputRef.current?.focus();
                      }}
                      className="w-full flex items-center gap-2 p-2 bg-[#0B1426] hover:bg-[#1A2742] border border-[#1E3A5F] rounded-lg transition-colors text-left"
                    >
                      <div className="w-6 h-6 rounded bg-gradient-to-br from-purple-600 to-pink-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                        {partner.legalName.charAt(0)}
                      </div>
                      <span className="text-xs text-[#F1F5F9] truncate">{partner.legalName}</span>
                    </button>
                  ))}
                  {partners.length > 5 && (
                    <p className="text-xs text-[#64748B] text-center">+{partners.length - 5} more • type @ to search</p>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Pending Agent Approvals */}
            {pendingActions.length > 0 && (
              <Card className="bg-[#111B2E] border-amber-500/30">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[#F1F5F9] text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    Pending Approvals
                    <span className="ml-auto text-xs bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full">
                      {pendingActions.length}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-0">
                  {pendingActions.slice(0, 4).map((action) => (
                    <div key={action.id} className="bg-[#0B1426] border border-[#1E3A5F] rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs px-1.5 py-0.5 rounded border border-purple-500/30 text-purple-400">
                          {action.agent_id}
                        </span>
                        <span className="text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
                          needs approval
                        </span>
                      </div>
                      <p className="text-xs text-[#F1F5F9] mb-2">
                        {action.action_type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApproveAction(action.id)}
                          disabled={approvingAction === action.id}
                          className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-green-500/10 hover:bg-green-500/20 border border-green-500/30 rounded text-xs text-green-400 transition-colors disabled:opacity-50"
                        >
                          {approvingAction === action.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ThumbsUp className="w-3 h-3" />
                          )}
                          Approve
                        </button>
                        <button
                          onClick={() => handleRejectAction(action.id)}
                          disabled={approvingAction === action.id}
                          className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded text-xs text-red-400 transition-colors disabled:opacity-50"
                        >
                          <ThumbsDown className="w-3 h-3" />
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                  {pendingActions.length > 4 && (
                    <Link href="/dashboard/agent-activity">
                      <p className="text-xs text-center text-purple-400 hover:text-purple-300 transition-colors py-1">
                        +{pendingActions.length - 4} more — View all
                      </p>
                    </Link>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Specialist Agents */}
            <Card className="bg-[#111B2E] border-[#1E3A5F]">
              <CardHeader>
                <CardTitle className="text-[#F1F5F9] text-sm">Your Agents</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {AGENT_SECTIONS.map((section) => (
                  <div key={section.label}>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-2 px-1">
                      {section.label}
                    </div>
                    <div className="space-y-2">
                {section.agents.map((agent) => {
                  const isActive = agentType === agent.id;
                  const href = `/dashboard/agents/chat?agent=${agent.id}`;
                  return (
                    <Link key={agent.id} href={href}>
                      <div className={`bg-[#0B1426] border rounded-lg p-3 transition-all cursor-pointer hover:border-[#2DDAB1]/50 ${
                        isActive ? 'border-[#2DDAB1] bg-[#2DDAB1]/5' : 'border-[#1E3A5F]'
                      }`}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{agent.icon}</span>
                            <span className={`text-sm font-medium ${isActive ? 'text-[#2DDAB1]' : 'text-[#F1F5F9]'}`}>
                              {agent.name}
                            </span>
                          </div>
                          <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-[#2DDAB1] animate-pulse' : 'bg-green-400'}`} />
                        </div>
                        <p className="text-xs text-[#64748B] ml-7">{agent.desc}</p>
                      </div>
                    </Link>
                  );
                })}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Link to full activity dashboard */}
            <Link href="/dashboard/agent-activity">
              <div className="flex items-center gap-3 px-4 py-3 bg-[#111B2E] border border-[#1E3A5F] hover:border-purple-500/40 rounded-lg transition-colors group">
                <Activity className="w-4 h-4 text-purple-400 group-hover:text-purple-300" />
                <span className="text-sm text-[#94A3B8] group-hover:text-[#F1F5F9] transition-colors">
                  Agent Activity Dashboard
                </span>
                {pendingActions.length > 0 && (
                  <span className="ml-auto text-xs bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full">
                    {pendingActions.length}
                  </span>
                )}
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function AgentChatRouter() {
  const searchParams = useSearchParams();
  const agentType = searchParams.get('agent');
  return <AgentChatContent key={agentType || 'default'} />;
}

export default function AgentChatPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full" />
      </div>
    }>
      <AgentChatRouter />
    </Suspense>
  );
}
