'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Send, ArrowLeft, Loader2, FileText, Building2, DollarSign, Scale, TrendingUp, Shield, Users, ThumbsUp, ThumbsDown, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { Input } from '@/components/ui/input';
import ReactMarkdown from 'react-markdown';
import { chatService } from '@/lib/api';
import type { ChatMessage } from '@/types/api';

interface QuickAction {
  id: string;
  label: string;
  description: string;
  icon: any;
  action: string;
}

interface Agent {
  id: string;
  name: string;
  icon: any;
  emoji: string;
  description: string;
  color: string;
  lastUsed?: Date;
}

export default function ChatPage() {
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showQuickActions, setShowQuickActions] = useState(true);
  const [recentAgents, setRecentAgents] = useState<Agent[]>([]);
  const [messageIds, setMessageIds] = useState<Record<number, string>>({});
  const [feedbackGiven, setFeedbackGiven] = useState<Record<number, 'positive' | 'negative'>>({});
  const [correctionIndex, setCorrectionIndex] = useState<number | null>(null);
  const [correctionText, setCorrectionText] = useState('');
  const [streamStatus, setStreamStatus] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // CFO agents (active focus)
  const cfoAgents: Agent[] = [
    {
      id: 'cfo',
      name: 'CFO',
      icon: DollarSign,
      emoji: '💰',
      description: 'Finance, Treasury & M&A',
      color: 'from-green-500 to-emerald-500',
    },
    {
      id: 'intelligence',
      name: 'Analytics',
      icon: TrendingUp,
      emoji: '📊',
      description: 'BI & Financial Analysis',
      color: 'from-orange-500 to-red-500',
    },
    {
      id: 'payroll',
      name: 'Payroll',
      icon: Users,
      emoji: '💸',
      description: 'Payments & Contractors',
      color: 'from-indigo-500 to-blue-500',
    },
  ];

  // COO agents
  const cooAgents: Agent[] = [
    {
      id: 'legal',
      name: 'Legal',
      icon: Scale,
      emoji: '⚖️',
      description: 'Corporate Law & Deals',
      color: 'from-purple-500 to-pink-500',
    },
    {
      id: 'formation',
      name: 'Formation',
      icon: Building2,
      emoji: '🏛️',
      description: 'Incorporation & Setup',
      color: 'from-blue-500 to-cyan-500',
    },
    {
      id: 'compliance',
      name: 'Compliance',
      icon: Shield,
      emoji: '🛡️',
      description: 'KYC/AML & Sanctions',
      color: 'from-yellow-500 to-amber-500',
    },
  ];

  const allAgents: Agent[] = [...cfoAgents, ...cooAgents];

  const quickActions: QuickAction[] = [
    {
      id: 'incorporate-company',
      label: 'Incorporate a company',
      description: 'Register a new business entity',
      icon: Building2,
      action: 'I want to incorporate a new company',
    },
    {
      id: 'create-agreement',
      label: 'Draft an agreement',
      description: 'NDA, employment, consulting, etc.',
      icon: FileText,
      action: 'I want to create an agreement',
    },
    {
      id: 'create-invoice',
      label: 'Create an invoice',
      description: 'Bill a client or partner',
      icon: DollarSign,
      action: 'I want to create an invoice',
    },
    {
      id: 'compliance-check',
      label: 'Run a compliance check',
      description: 'KYC, AML & regulatory screening',
      icon: Shield,
      action: 'I want to run a compliance check',
    },
  ];

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Initial greeting
    if (messages.length === 0) {
      setMessages([
        {
          role: 'assistant',
          content: 'Hello! I\'m your AI-powered back office. I combine the expertise of a CFO, corporate lawyer, compliance officer, and financial analyst — all in one place.\n\n• Finance & treasury — modeling, M&A, PE advisory, accounting\n• Corporate law — contracts, governance, deal documentation\n• Compliance — KYC/AML, sanctions screening, regulatory calendar\n• Incorporation — Delaware, Wyoming, EIN filing\n• Payroll — contractor payments, tax compliance, 1099s\n• Intelligence — analytics, anomaly detection, investor reports\n\nWhat would you like to do today?',
          timestamp: new Date().toISOString(),
        },
      ]);
    }

    // Load recently used agents from localStorage
    const storedAgents = localStorage.getItem('pagga_recent_agents');
    if (storedAgents) {
      try {
        const parsed = JSON.parse(storedAgents);
        setRecentAgents(parsed.slice(0, 6)); // Max 6 agents
      } catch (e) {
        console.error('Failed to parse recent agents:', e);
      }
    } else {
      // Default: show first 4 agents
      setRecentAgents(allAgents.slice(0, 4));
    }
  }, []);

  const handleAgentClick = (agent: Agent) => {
    // Update recent agents
    const updatedAgents = [
      agent,
      ...recentAgents.filter(a => a.id !== agent.id)
    ].slice(0, 6);

    setRecentAgents(updatedAgents);
    localStorage.setItem('pagga_recent_agents', JSON.stringify(updatedAgents));

    // Send initial message describing what they need help with
    handleSendMessage(`I need help with ${agent.description.toLowerCase()}`);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleQuickAction = (action: QuickAction) => {
    handleSendMessage(action.action);
    setShowQuickActions(false);
  };

  const handleSendMessage = async (messageText?: string) => {
    const textToSend = messageText || input.trim();
    if (!textToSend || loading) return;

    const userMessage: ChatMessage = {
      role: 'user',
      content: textToSend,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    setShowQuickActions(false);
    setStreamStatus('Connecting...');

    // Add empty assistant placeholder for streaming
    const assistantPlaceholder: ChatMessage = {
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, assistantPlaceholder]);

    try {
      // Pass recent conversation history so backend has context
      // even if DB history is empty (e.g., different backend)
      const recentHistory = messages
        .filter(m => m.content) // skip empty placeholders
        .slice(-10) // last 10 messages
        .map(m => ({ role: m.role, content: m.content.slice(0, 500) }));

      const controller = await chatService.sendAgentMessageStream(
        textToSend,
        {
          context: { agent_type: 'default' },
          conversationHistory: recentHistory,
        },
        {
          onStatus: (statusType, message) => {
            setStreamStatus(message || statusType);
          },
          onDelta: (text) => {
            setStreamStatus(null); // Clear status once text starts flowing
            setMessages((prev) => {
              const updated = [...prev];
              const lastIdx = updated.length - 1;
              if (lastIdx >= 0 && updated[lastIdx].role === 'assistant') {
                updated[lastIdx] = {
                  ...updated[lastIdx],
                  content: updated[lastIdx].content + text,
                };
              }
              return updated;
            });
          },
          onDone: (messageId, agentsUsed, tokensUsed) => {
            if (messageId) {
              setMessages((prev) => {
                const lastAssistantIdx = prev.length - 1;
                setMessageIds((ids) => ({ ...ids, [lastAssistantIdx]: messageId }));
                return prev;
              });
            }
            setLoading(false);
            setStreamStatus(null);
            abortControllerRef.current = null;
          },
          onError: (error) => {
            setMessages((prev) => {
              const updated = [...prev];
              const lastIdx = updated.length - 1;
              if (lastIdx >= 0 && updated[lastIdx].role === 'assistant') {
                updated[lastIdx] = {
                  ...updated[lastIdx],
                  content: error || 'An error occurred while processing your request.',
                };
              }
              return updated;
            });
            setLoading(false);
            setStreamStatus(null);
            abortControllerRef.current = null;
          },
        }
      );
      abortControllerRef.current = controller;
    } catch (error: any) {
      console.error('Error starting stream:', error);
      setMessages((prev) => {
        const updated = [...prev];
        const lastIdx = updated.length - 1;
        if (lastIdx >= 0 && updated[lastIdx].role === 'assistant') {
          updated[lastIdx] = {
            ...updated[lastIdx],
            content: 'Sorry, I encountered an error connecting to the agent. Please try again.',
          };
        }
        return updated;
      });
      setLoading(false);
      setStreamStatus(null);
    }
  };

  const handleFeedback = async (index: number, rating: 'positive' | 'negative') => {
    const msgId = messageIds[index];
    if (!msgId || feedbackGiven[index]) return;

    if (rating === 'negative') {
      setCorrectionIndex(index);
      return;
    }

    try {
      await chatService.submitFeedback(msgId, rating);
      setFeedbackGiven((prev) => ({ ...prev, [index]: rating }));
    } catch (e) {
      console.error('Failed to submit feedback:', e);
    }
  };

  const handleSubmitCorrection = async (index: number) => {
    const msgId = messageIds[index];
    if (!msgId) return;

    try {
      await chatService.submitFeedback(msgId, 'negative', correctionText || undefined);
      setFeedbackGiven((prev) => ({ ...prev, [index]: 'negative' }));
      setCorrectionIndex(null);
      setCorrectionText('');
    } catch (e) {
      console.error('Failed to submit correction:', e);
    }
  };

  return (
    <div className="h-[calc(100vh-80px)] flex flex-col">
      {/* Header */}
      <div className="border-b border-white/10 bg-[#0A0B1A]/80 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-4">
          <Button variant="ghost" onClick={() => router.back()} className="hover:bg-white/5">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold text-white">Pagga AI</h1>
          </div>
        </div>
      </div>

      {/* Recently Used Agents */}
      {recentAgents.length > 0 && (
        <div className="border-b border-white/10 bg-[#0A0B1A]/60 backdrop-blur-xl">
          <div className="max-w-4xl mx-auto px-6 py-4">
            <div className="flex items-center gap-2 mb-3">
              <img src="/logo-white.png" alt="Pagga" className="w-4 h-4 object-contain" />
              <h2 className="text-sm font-medium text-gray-400">Your CFO + COO Agents</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
              {recentAgents.map((agent) => {
                const Icon = agent.icon;
                return (
                  <button
                    key={agent.id}
                    onClick={() => handleAgentClick(agent)}
                    className="flex-shrink-0 group"
                  >
                    <div className="w-20 flex flex-col items-center gap-2">
                      <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${agent.color} p-0.5 group-hover:scale-110 transition-transform`}>
                        <div className="w-full h-full rounded-[10px] bg-[#0A0B1A] flex items-center justify-center">
                          <span className="text-2xl">{agent.emoji}</span>
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-xs font-medium text-white group-hover:text-purple-400 transition-colors">
                          {agent.name}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Chat Container */}
      <div className="flex-1 overflow-hidden flex flex-col bg-[#0A0B1A]">
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex gap-4 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'} group`}
            >
              {message.role === 'assistant' && (
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-purple-500 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-4 h-4 text-white" />
                </div>
              )}
              <div className="flex-1 space-y-2">
                {message.role === 'assistant' && index === 0 && (
                  <div className="text-sm font-medium text-gray-400">Pagga AI</div>
                )}
                <div className={`max-w-none ${
                  message.role === 'user'
                    ? 'bg-purple-600 text-white rounded-2xl px-5 py-3 inline-block ml-auto'
                    : 'text-gray-100'
                }`}>
                  {message.role === 'user' ? (
                    <p className="text-[15px] leading-relaxed whitespace-pre-wrap m-0">{message.content}</p>
                  ) : (
                    <div className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-li:my-0.5 prose-ul:my-2 prose-ol:my-2 prose-headings:my-2 prose-strong:text-white prose-a:text-purple-400">
                      <ReactMarkdown>{message.content}</ReactMarkdown>
                    </div>
                  )}
                </div>
                {message.role === 'assistant' && messageIds[index] && (
                  <div className="flex items-center gap-1 pt-1">
                    {feedbackGiven[index] ? (
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Check className="w-3 h-3" />
                        <span>{feedbackGiven[index] === 'positive' ? 'Helpful' : 'Feedback sent'}</span>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => handleFeedback(index, 'positive')}
                          className="p-1 rounded hover:bg-white/5 text-gray-500 hover:text-green-400 transition-colors"
                          title="Helpful"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleFeedback(index, 'negative')}
                          className="p-1 rounded hover:bg-white/5 text-gray-500 hover:text-red-400 transition-colors"
                          title="Not helpful"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                )}
                {correctionIndex === index && (
                  <div className="flex gap-2 pt-1">
                    <Input
                      value={correctionText}
                      onChange={(e) => setCorrectionText(e.target.value)}
                      placeholder="What should the correct answer be? (optional)"
                      className="flex-1 bg-[#14152E] border-white/10 h-9 text-sm"
                      onKeyDown={(e) => e.key === 'Enter' && handleSubmitCorrection(index)}
                    />
                    <Button
                      size="sm"
                      onClick={() => handleSubmitCorrection(index)}
                      className="bg-red-600 hover:bg-red-700 h-9 text-xs"
                    >
                      Submit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => { setCorrectionIndex(null); setCorrectionText(''); }}
                      className="h-9 text-xs text-gray-400"
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Quick Actions */}
          {showQuickActions && messages.length > 0 && (
            <div className="space-y-4 pl-12">
              <div className="grid grid-cols-1 gap-2">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      onClick={() => handleQuickAction(action)}
                      className="px-4 py-3 rounded-lg border border-white/10 bg-[#14152E] hover:bg-[#1A1B3A] hover:border-purple-500/30 transition-all text-left group"
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-5 h-5 text-gray-400 group-hover:text-purple-400 flex-shrink-0" />
                        <div className="flex-1">
                          <div className="font-medium text-gray-200 text-sm">{action.label}</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="text-center text-sm text-gray-500">
                Or type your own message below
              </div>
            </div>
          )}

          {loading && streamStatus && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-purple-500 flex items-center justify-center flex-shrink-0">
                <Loader2 className="w-4 h-4 text-white animate-spin" />
              </div>
              <div className="flex-1">
                <div className="text-gray-400 text-[15px]">{streamStatus}</div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

        {/* Input */}
        <div className="border-t border-white/10 p-4 bg-[#0A0B1A]">
          <div className="max-w-3xl mx-auto flex gap-3">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
              placeholder="Send a message..."
              disabled={loading}
              className="flex-1 bg-[#14152E] border-white/10 h-12 text-[15px] placeholder:text-gray-500"
            />
            <Button
              onClick={() => handleSendMessage()}
              disabled={!input.trim() || loading}
              className="bg-purple-600 hover:bg-purple-700 h-12 px-6 flex-shrink-0"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
