'use client';

import { useState, useEffect } from 'react';
import { ArrowLeft, Sparkles, Radio, DollarSign, Zap, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { useRouter } from 'next/navigation';

interface NetworkMessage {
  id: string;
  from_node_id: string;
  to_node_id: string;
  content: string;
  message_type: string;
  api_fee: number;
  api_latency_ms: number;
  created_at: string;
}

interface APILog {
  endpoint: string;
  latency_ms: number;
  fee: number;
  message_type: string;
  timestamp: string;
}

interface Settlement {
  id: string;
  amount: number;
  currency: string;
  tx_hash: string;
  pagga_fee: number;
  status: string;
}

interface Report {
  id: string;
  title: string;
  summary: string;
  deal_value: number;
  counterparty_name: string;
  recommendation: string;
}

type Phase = 'idle' | 'handshake' | 'negotiating' | 'settlement' | 'report_generation' | 'completed';

export default function NetworkDemoPage() {
  const router = useRouter();
  const [sessionCode, setSessionCode] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [messages, setMessages] = useState<NetworkMessage[]>([]);
  const [apiLogs, setAPILogs] = useState<APILog[]>([]);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [isStarting, setIsStarting] = useState(false);
  const [ws, setWs] = useState<WebSocket | null>(null);

  const initiatorName = 'NovaTech CFO';
  const receiverName = 'BlockForge CFO';

  useEffect(() => {
    // Calculate total revenue from API logs and settlement
    const apiTotal = apiLogs.reduce((sum, log) => sum + log.fee, 0);
    const settlementFee = settlement?.pagga_fee || 0;
    setTotalRevenue(apiTotal + settlementFee);
  }, [apiLogs, settlement]);

  useEffect(() => {
    // Cleanup WebSocket on unmount
    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, [ws]);

  const startDemo = async () => {
    setIsStarting(true);
    try {
      const response = await fetch('http://localhost:8006/api/v1/network/demo/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to start demo');
      }

      const data = await response.json();
      setSessionCode(data.session_code);

      // Connect to WebSocket
      connectWebSocket(data.session_code);
    } catch (error) {
      console.error('Failed to start demo:', error);
      alert('Failed to start demo. Make sure the backend is running on port 8006.');
    } finally {
      setIsStarting(false);
    }
  };

  const connectWebSocket = (code: string) => {
    const socket = new WebSocket(`ws://localhost:8006/network/ws/${code}`);

    socket.onopen = () => {
      console.log('WebSocket connected');
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      switch (data.type) {
        case 'connected':
          console.log('Connected to session:', data.session);
          break;
        case 'message':
          setMessages(prev => [...prev, data.payload]);
          break;
        case 'api_log':
          setAPILogs(prev => [...prev, data.payload]);
          break;
        case 'settlement':
          setSettlement(data.payload);
          break;
        case 'report':
          setReport(data.payload);
          break;
        case 'phase_change':
          setPhase(data.payload.phase);
          break;
      }
    };

    socket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    socket.onclose = () => {
      console.log('WebSocket disconnected');
    };

    setWs(socket);
  };

  const resetDemo = () => {
    if (ws) {
      ws.close();
    }
    setSessionCode(null);
    setPhase('idle');
    setMessages([]);
    setAPILogs([]);
    setSettlement(null);
    setReport(null);
    setTotalRevenue(0);
    setWs(null);
  };

  const getPhaseDisplay = () => {
    const phases = {
      idle: { label: 'Ready', color: 'text-gray-400', icon: '⚪' },
      handshake: { label: 'Handshake', color: 'text-blue-400', icon: '🤝' },
      negotiating: { label: 'Negotiating', color: 'text-yellow-400', icon: '💬' },
      settlement: { label: 'Settlement', color: 'text-green-400', icon: '💰' },
      report_generation: { label: 'Generating Report', color: 'text-purple-400', icon: '📋' },
      completed: { label: 'Completed', color: 'text-green-500', icon: '✅' },
    };
    return phases[phase] || phases.idle;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/dashboard')}
              className="text-white/60 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                <Sparkles className="w-8 h-8 text-purple-400" />
                Pagga Agent Network
              </h1>
              <p className="text-white/60 text-sm mt-1">
                Agent-to-Agent B2B Commerce — Live Demo
              </p>
            </div>
          </div>

          {sessionCode && (
            <Button
              onClick={resetDemo}
              variant="outline"
              className="text-white border-white/20 hover:bg-white/10"
            >
              Reset Demo
            </Button>
          )}
        </div>

        {/* Phase Indicator */}
        {sessionCode && (
          <div className="flex items-center gap-3 px-4 py-3 bg-white/5 rounded-lg border border-white/10">
            <Radio className={`w-5 h-5 ${phase === 'negotiating' || phase === 'handshake' ? 'animate-pulse' : ''} ${getPhaseDisplay().color}`} />
            <span className="text-white/80">Status:</span>
            <span className={`font-semibold ${getPhaseDisplay().color}`}>
              {getPhaseDisplay().icon} {getPhaseDisplay().label}
            </span>
            <div className="flex-1" />
            <div className="flex items-center gap-2 px-3 py-1 bg-green-500/20 rounded-full">
              <DollarSign className="w-4 h-4 text-green-400" />
              <span className="text-green-400 font-semibold">
                ${totalRevenue.toFixed(4)} Revenue
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto">
        {!sessionCode ? (
          // Start Screen
          <GlassCard className="p-12 text-center">
            <div className="max-w-2xl mx-auto">
              <div className="mb-8">
                <div className="flex items-center justify-center gap-8 mb-6">
                  <div className="text-center">
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center mx-auto mb-3">
                      <span className="text-3xl">💼</span>
                    </div>
                    <p className="text-white font-semibold">NovaTech CFO</p>
                    <p className="text-white/40 text-sm">Buyer</p>
                  </div>

                  <div className="flex items-center gap-2 text-white/40">
                    <div className="w-8 h-0.5 bg-white/20" />
                    <Zap className="w-6 h-6" />
                    <span className="font-semibold">PAGGA</span>
                    <Zap className="w-6 h-6" />
                    <div className="w-8 h-0.5 bg-white/20" />
                  </div>

                  <div className="text-center">
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center mx-auto mb-3">
                      <span className="text-3xl">🛡️</span>
                    </div>
                    <p className="text-white font-semibold">BlockForge CFO</p>
                    <p className="text-white/40 text-sm">Seller</p>
                  </div>
                </div>
              </div>

              <h2 className="text-2xl font-bold text-white mb-3">
                Watch Two AI Agents Negotiate a Deal
              </h2>
              <p className="text-white/60 mb-8 text-lg">
                NovaTech needs smart contract audits. BlockForge provides them.
                Their agents will negotiate terms, agree on pricing, settle in USDC,
                and generate a partnership report — all autonomously.
              </p>

              <Button
                onClick={startDemo}
                disabled={isStarting}
                size="lg"
                className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white px-8 py-6 text-lg"
              >
                {isStarting ? (
                  <><Sparkles className="w-5 h-5 mr-2 animate-spin" /> Starting...</>
                ) : (
                  <><Sparkles className="w-5 h-5 mr-2" /> Start Negotiation</>
                )}
              </Button>
            </div>
          </GlassCard>
        ) : (
          // Demo Screen
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Messages Feed */}
            <div className="lg:col-span-2 space-y-4">
              <GlassCard className="p-6">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <Radio className="w-5 h-5" />
                  Agent Messages
                </h3>
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                  {messages.length === 0 ? (
                    <div className="text-white/40 text-center py-8">
                      Waiting for agents to start negotiating...
                    </div>
                  ) : (
                    messages.map((msg, idx) => {
                      const isInitiator = idx % 2 === 0;
                      return (
                        <div
                          key={msg.id}
                          className={`p-4 rounded-lg ${
                            isInitiator
                              ? 'bg-blue-500/10 border border-blue-500/20'
                              : 'bg-purple-500/10 border border-purple-500/20'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className={`font-semibold ${isInitiator ? 'text-blue-400' : 'text-purple-400'}`}>
                              {isInitiator ? initiatorName : receiverName}
                            </span>
                            <span className="text-white/40 text-xs">
                              {msg.message_type}
                            </span>
                          </div>
                          <p className="text-white/80 text-sm">{msg.content}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </GlassCard>

              {/* Settlement */}
              {settlement && (
                <GlassCard className="p-6 bg-gradient-to-br from-green-500/10 to-emerald-500/10 border-green-500/30">
                  <h3 className="text-lg font-semibold text-green-400 mb-4 flex items-center gap-2">
                    <DollarSign className="w-5 h-5" />
                    Settlement Completed
                  </h3>
                  <div className="space-y-2 text-white/80">
                    <div className="flex justify-between">
                      <span>Deal Value:</span>
                      <span className="font-semibold text-green-400">
                        ${settlement.amount.toLocaleString()} {settlement.currency}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pagga Fee:</span>
                      <span className="font-semibold">${settlement.pagga_fee.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span>Tx Hash:</span>
                      <span className="font-mono truncate ml-2">{settlement.tx_hash.substring(0, 20)}...</span>
                    </div>
                  </div>
                </GlassCard>
              )}

              {/* Report */}
              {report && (
                <GlassCard className="p-6 bg-gradient-to-br from-purple-500/10 to-pink-500/10 border-purple-500/30">
                  <h3 className="text-lg font-semibold text-purple-400 mb-4 flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    {report.title}
                  </h3>
                  <div className="space-y-3 text-white/80">
                    <div>
                      <span className="text-white/60 text-sm block mb-1">Summary:</span>
                      <p className="text-sm">{report.summary}</p>
                    </div>
                    <div>
                      <span className="text-white/60 text-sm block mb-1">Deal Value:</span>
                      <span className="font-semibold text-green-400">${report.deal_value.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-white/60 text-sm block mb-1">Agent Recommendation:</span>
                      <p className="text-sm">{report.recommendation}</p>
                    </div>
                  </div>
                </GlassCard>
              )}
            </div>

            {/* API Log Sidebar */}
            <div className="space-y-4">
              <GlassCard className="p-6">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <Zap className="w-5 h-5 text-yellow-400" />
                  API Revenue Log
                </h3>
                <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2">
                  {apiLogs.length === 0 ? (
                    <div className="text-white/40 text-center text-sm py-4">
                      No API calls yet
                    </div>
                  ) : (
                    apiLogs.map((log, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded bg-white/5 border border-white/10 text-sm"
                      >
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-white/60 text-xs font-mono">
                            {log.message_type}
                          </span>
                          <span className="text-green-400 font-semibold">
                            +${log.fee.toFixed(4)}
                          </span>
                        </div>
                        <div className="text-white/40 text-xs">
                          {log.latency_ms}ms
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {apiLogs.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/10">
                    <div className="flex justify-between items-center">
                      <span className="text-white/60">Total Revenue:</span>
                      <span className="text-green-400 font-bold text-lg">
                        ${totalRevenue.toFixed(4)}
                      </span>
                    </div>
                  </div>
                )}
              </GlassCard>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
