'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Code, Key, Plus, Trash2, Copy, Check, Eye, EyeOff,
  BarChart3, DollarSign, Activity, Zap, Bot, Terminal,
  Shield, RefreshCw, AlertTriangle, ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatsCard } from '@/components/dashboard/StatsCard';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
  LineChart, Line,
} from 'recharts';
import {
  developerService,
  type APIKeyResponse,
  type APIKeyCreateResponse,
  type UsageSummary,
  type PricingResponse,
  type AgentBudget,
  type AgentPayment,
} from '@/lib/api/developer';

type Tab = 'keys' | 'usage' | 'pricing' | 'quickstart' | 'agents';

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'keys', label: 'API Keys', icon: Key },
  { id: 'usage', label: 'Usage', icon: BarChart3 },
  { id: 'pricing', label: 'Pricing', icon: DollarSign },
  { id: 'quickstart', label: 'Quick Start', icon: Terminal },
  { id: 'agents', label: 'Agent Economics', icon: Bot },
];

function CodeBlock({ code, language = 'bash' }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group">
      <pre className="bg-[#0d0d0d] border border-[var(--border-subtle)] rounded-xl p-4 overflow-x-auto text-sm font-mono text-[var(--text-secondary)] leading-relaxed">
        <code>{code}</code>
      </pre>
      <button
        onClick={handleCopy}
        className="absolute top-3 right-3 p-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors opacity-0 group-hover:opacity-100"
      >
        {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-[var(--text-tertiary)]" />}
      </button>
    </div>
  );
}

export default function DeveloperPage() {
  const [activeTab, setActiveTab] = useState<Tab>('keys');

  // API Keys state
  const [keys, setKeys] = useState<APIKeyResponse[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdKey, setCreatedKey] = useState<APIKeyCreateResponse | null>(null);
  const [showCreatedKey, setShowCreatedKey] = useState(false);
  const [keyCopied, setKeyCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Usage state
  const [usage, setUsage] = useState<UsageSummary | null>(null);

  // Pricing state
  const [pricing, setPricing] = useState<PricingResponse | null>(null);

  // Agent economics state
  const [budgets, setBudgets] = useState<AgentBudget[]>([]);
  const [payments, setPayments] = useState<AgentPayment[]>([]);

  // Loading states
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [keysRes, usageRes, pricingRes, budgetsRes, paymentsRes] = await Promise.allSettled([
        developerService.listKeys(),
        developerService.getUsage(),
        developerService.getPricing(),
        developerService.getAgentBudgets(),
        developerService.getAgentPayments(),
      ]);

      if (keysRes.status === 'fulfilled') setKeys(keysRes.value.keys || []);
      if (usageRes.status === 'fulfilled') setUsage(usageRes.value);
      if (pricingRes.status === 'fulfilled') setPricing(pricingRes.value);
      if (budgetsRes.status === 'fulfilled') setBudgets(budgetsRes.value.budgets || []);
      if (paymentsRes.status === 'fulfilled') setPayments(paymentsRes.value.payments || []);
    } catch {
      // silently handle
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleGenerateKey = async () => {
    if (!newKeyName.trim()) return;
    setIsGenerating(true);
    try {
      const res = await developerService.generateKey(newKeyName.trim());
      setCreatedKey(res);
      setShowCreatedKey(true);
      setNewKeyName('');
      // Refresh keys list
      const keysRes = await developerService.listKeys();
      setKeys(keysRes.keys || []);
    } catch {
      // handle error
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    try {
      await developerService.revokeKey(id);
      setKeys(keys.filter(k => k.id !== id));
    } catch {
      // handle error
    }
  };

  const copyCreatedKey = () => {
    if (createdKey) {
      navigator.clipboard.writeText(createdKey.key);
      setKeyCopied(true);
      setTimeout(() => setKeyCopied(false), 2000);
    }
  };

  const formatAgentName = (id: string) => {
    const names: Record<string, string> = {
      cfo: 'CFO Agent',
      legal: 'Legal Agent',
      compliance: 'Compliance Agent',
      payroll: 'Payroll Agent',
      formation: 'Formation Agent',
      intelligence: 'Intelligence Agent',
      'internal-cfo': 'Internal CFO',
    };
    return names[id] || id;
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-3">
            <Code className="w-7 h-7 text-[var(--accent-purple)]" />
            Developer Portal
          </h1>
          <p className="text-[var(--text-secondary)] mt-1">
            Manage API keys, monitor usage, and integrate Pagga&apos;s AI agents into your applications
          </p>
        </div>
        <Button onClick={loadData} variant="outline" className="gap-2">
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-[var(--bg-secondary)] p-1 rounded-xl overflow-x-auto">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[var(--accent-purple)] text-white shadow-lg'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'keys' && (
        <div className="space-y-6">
          {/* Create Key */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Plus className="w-5 h-5 text-[var(--accent-purple)]" />
                Generate New API Key
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleGenerateKey()}
                  placeholder="Key name (e.g., Production App, Test Bot)"
                  className="flex-1 px-4 py-3 bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-purple)] transition-colors"
                />
                <Button onClick={handleGenerateKey} disabled={isGenerating || !newKeyName.trim()} className="px-6 gap-2">
                  <Key className="w-4 h-4" />
                  {isGenerating ? 'Generating...' : 'Generate Key'}
                </Button>
              </div>

              {/* Newly created key */}
              {createdKey && (
                <div className="mt-4 p-4 rounded-xl bg-green-500/10 border border-green-500/20">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span className="text-sm font-medium text-amber-400">
                      Save this key now — it cannot be retrieved again
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <code className="flex-1 px-3 py-2 bg-[#0d0d0d] rounded-lg font-mono text-sm text-[var(--text-primary)] overflow-x-auto">
                      {showCreatedKey ? createdKey.key : '•'.repeat(40)}
                    </code>
                    <button
                      onClick={() => setShowCreatedKey(!showCreatedKey)}
                      className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                    >
                      {showCreatedKey ? <EyeOff className="w-4 h-4 text-[var(--text-secondary)]" /> : <Eye className="w-4 h-4 text-[var(--text-secondary)]" />}
                    </button>
                    <button
                      onClick={copyCreatedKey}
                      className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                    >
                      {keyCopied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-[var(--text-secondary)]" />}
                    </button>
                  </div>
                  <div className="mt-2 text-xs text-[var(--text-tertiary)]">
                    Balance: ${createdKey.balance_usdc.toFixed(2)} USDC (devnet credit)
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Keys List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Shield className="w-5 h-5 text-[var(--accent-cyan)]" />
                Your API Keys
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-[var(--text-tertiary)]">Loading keys...</div>
              ) : keys.length === 0 ? (
                <div className="text-center py-8">
                  <Key className="w-8 h-8 text-[var(--text-tertiary)] mx-auto mb-3" />
                  <p className="text-[var(--text-secondary)]">No API keys yet</p>
                  <p className="text-sm text-[var(--text-tertiary)] mt-1">Generate your first key above to get started</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[var(--text-tertiary)] border-b border-[var(--border-subtle)]">
                        <th className="text-left py-3 font-medium">Name</th>
                        <th className="text-left py-3 font-medium">Key</th>
                        <th className="text-right py-3 font-medium">Balance</th>
                        <th className="text-right py-3 font-medium">Spent</th>
                        <th className="text-right py-3 font-medium">Rate Limit</th>
                        <th className="text-left py-3 font-medium">Created</th>
                        <th className="text-right py-3 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {keys.map((key) => (
                        <tr key={key.id} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-secondary)]/50 transition-colors">
                          <td className="py-3 font-medium text-[var(--text-primary)]">{key.name}</td>
                          <td className="py-3 font-mono text-xs text-[var(--text-secondary)]">{key.key_prefix}</td>
                          <td className="py-3 text-right">
                            <span className="text-green-400 font-semibold">${key.balance_usdc.toFixed(2)}</span>
                          </td>
                          <td className="py-3 text-right text-[var(--text-secondary)]">${key.total_spent_usdc.toFixed(2)}</td>
                          <td className="py-3 text-right text-[var(--text-secondary)]">{key.rate_limit}/min</td>
                          <td className="py-3 text-[var(--text-tertiary)] text-xs">
                            {new Date(key.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => handleRevokeKey(key.id)}
                              className="p-1.5 rounded-lg hover:bg-red-500/20 text-[var(--text-tertiary)] hover:text-red-400 transition-colors"
                              title="Revoke key"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'usage' && (
        <div className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatsCard
              label="Total API Calls"
              value={usage?.total_calls?.toLocaleString() || '0'}
              subValue="all time"
            />
            <StatsCard
              label="Total Cost"
              value={`$${(usage?.total_cost_usdc || 0).toFixed(2)}`}
              subValue="USDC"
            />
            <StatsCard
              label="Endpoints Used"
              value={String(usage?.by_endpoint?.length || 0)}
              subValue="unique endpoints"
            />
          </div>

          {/* Daily Usage Chart */}
          {usage?.by_day && usage.by_day.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Activity className="w-5 h-5 text-[var(--accent-cyan)]" />
                  Daily API Usage (Last 30 Days)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={[...usage.by_day].reverse()} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      stroke="#71717A"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    />
                    <YAxis stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(26, 26, 26, 0.95)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '12px',
                        padding: '12px',
                      }}
                      labelStyle={{ color: '#A1A1AA', marginBottom: '4px' }}
                    />
                    <Line type="monotone" dataKey="calls" name="API Calls" stroke="#A78BFA" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="cost_usdc" name="Cost (USDC)" stroke="#10b981" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* By Endpoint */}
          {usage?.by_endpoint && usage.by_endpoint.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BarChart3 className="w-5 h-5 text-[var(--accent-purple)]" />
                  Usage by Endpoint
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[var(--text-tertiary)] border-b border-[var(--border-subtle)]">
                        <th className="text-left py-3 font-medium">Endpoint</th>
                        <th className="text-right py-3 font-medium">Calls</th>
                        <th className="text-right py-3 font-medium">Cost (USDC)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usage.by_endpoint.map((ep, i) => (
                        <tr key={i} className="border-b border-[var(--border-subtle)] last:border-0">
                          <td className="py-3 font-mono text-xs text-[var(--text-primary)]">{ep.endpoint}</td>
                          <td className="py-3 text-right text-[var(--text-secondary)]">{ep.calls.toLocaleString()}</td>
                          <td className="py-3 text-right text-green-400 font-semibold">${ep.cost_usdc.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {!usage?.by_day?.length && !usage?.by_endpoint?.length && !loading && (
            <Card>
              <CardContent className="p-12 text-center">
                <BarChart3 className="w-8 h-8 text-[var(--text-tertiary)] mx-auto mb-3" />
                <p className="text-[var(--text-secondary)]">No usage data yet</p>
                <p className="text-sm text-[var(--text-tertiary)] mt-1">Start making API calls to see your usage stats here</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'pricing' && (
        <div className="space-y-6">
          {/* Network Info */}
          {pricing && (
            <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)] bg-[var(--bg-secondary)] px-4 py-3 rounded-xl">
              <Badge variant="info" dot>{pricing.network}</Badge>
              <span>Currency: {pricing.currency}</span>
              <span className="text-[var(--text-tertiary)]">|</span>
              <span className="font-mono text-xs">{pricing.platform_wallet?.slice(0, 8)}...{pricing.platform_wallet?.slice(-4)}</span>
            </div>
          )}

          {/* Pricing Table */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <DollarSign className="w-5 h-5 text-green-400" />
                Service Pricing
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pricing?.services && pricing.services.length > 0 ? (
                <div className="grid gap-3">
                  {pricing.services.map((service, i) => (
                    <div key={i} className="flex items-center justify-between p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--accent-purple)]/30 transition-colors">
                      <div className="flex-1">
                        <div className="font-medium text-[var(--text-primary)]">{service.description}</div>
                        <div className="text-xs font-mono text-[var(--text-tertiary)] mt-1">{service.endpoint}</div>
                        {service.model && (
                          <Badge variant="default" className="mt-2 text-xs">{service.model}</Badge>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-green-400">${service.price_usdc.toFixed(2)}</div>
                        <div className="text-xs text-[var(--text-tertiary)]">USDC / request</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-[var(--text-tertiary)]">Loading pricing...</div>
              )}
            </CardContent>
          </Card>

          {/* Payment Flow */}
          {pricing?.payment_flow && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Zap className="w-5 h-5 text-amber-400" />
                  x402 Payment Flow
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { step: '1', label: pricing.payment_flow.step_1, color: 'purple' },
                    { step: '2', label: pricing.payment_flow.step_2, color: 'cyan' },
                    { step: '3', label: pricing.payment_flow.step_3, color: 'green' },
                  ].map((item) => (
                    <div key={item.step} className="flex items-start gap-3 p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                      <div className={`flex-shrink-0 w-8 h-8 rounded-full bg-[var(--accent-${item.color})]/20 flex items-center justify-center text-sm font-bold text-[var(--accent-${item.color})]`}>
                        {item.step}
                      </div>
                      <p className="text-sm text-[var(--text-secondary)] mt-1">{item.label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-2 text-sm text-[var(--text-tertiary)]">
                  <ArrowRight className="w-4 h-4" />
                  {pricing.alternative}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'quickstart' && (
        <div className="space-y-6">
          {/* x402 Flow */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Zap className="w-5 h-5 text-amber-400" />
                x402 Per-Request Payment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">
                Make a request without payment to get pricing, then pay USDC on Solana and resend with the transaction signature.
              </p>
              <div>
                <h4 className="text-sm font-medium text-[var(--text-primary)] mb-2">Step 1: Get pricing (receive HTTP 402)</h4>
                <CodeBlock code={`curl -X POST ${typeof window !== 'undefined' ? window.location.origin : 'https://api.pagga.io'}/x402/api/chat/message \\
  -H "Content-Type: application/json" \\
  -d '{"message": "What is DeFi?"}'

# Response: 402 Payment Required
# {
#   "x402_version": 2,
#   "accepts": [{
#     "scheme": "exact",
#     "network": "devnet",
#     "amount": "0.050000",
#     "currency": "USDC",
#     "recipient": "<platform_wallet>"
#   }]
# }`} />
              </div>
              <div>
                <h4 className="text-sm font-medium text-[var(--text-primary)] mb-2">Step 2: Pay USDC on Solana, then resend with tx signature</h4>
                <CodeBlock code={`curl -X POST ${typeof window !== 'undefined' ? window.location.origin : 'https://api.pagga.io'}/x402/api/chat/message \\
  -H "Content-Type: application/json" \\
  -H "X-Payment: <solana_tx_signature>" \\
  -d '{"message": "What is DeFi?"}'

# Response: 200 OK
# {
#   "response": "DeFi (Decentralized Finance) refers to...",
#   "agent": "cfo",
#   "model": "claude-sonnet-4-5-20250929",
#   "payment_method": "x402"
# }`} />
              </div>
            </CardContent>
          </Card>

          {/* API Key Flow */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Key className="w-5 h-5 text-[var(--accent-purple)]" />
                Prepaid API Key
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">
                Generate an API key with prepaid USDC balance. Each request deducts from your balance — no on-chain payment per call.
              </p>
              <CodeBlock code={`curl -X POST ${typeof window !== 'undefined' ? window.location.origin : 'https://api.pagga.io'}/x402/api/chat/message \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: pgk_your_api_key_here" \\
  -d '{"message": "Analyze my company cash flow", "agent": "cfo"}'

# Response: 200 OK
# {
#   "response": "Based on your financial data...",
#   "agent": "cfo",
#   "model": "claude-opus-4-5-20250929",
#   "payment_method": "api_key"
# }`} />
            </CardContent>
          </Card>

          {/* Wallet Analysis */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Activity className="w-5 h-5 text-[var(--accent-cyan)]" />
                Wallet Analysis API
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">
                Get a full financial analysis of any Solana wallet — transaction history, cash flows, counterparties, and AI insights.
              </p>
              <CodeBlock code={`curl -X POST ${typeof window !== 'undefined' ? window.location.origin : 'https://api.pagga.io'}/x402/api/wallets/9u7PUcjeM7bdpv5dB7DRC5kG2U4WMbtcZJHbWEoCrv6n/analyze \\
  -H "X-API-Key: pgk_your_api_key_here"

# Response: 200 OK
# {
#   "address": "9u7PUc...",
#   "network": "mainnet",
#   "balance": { "sol_balance": 12.5, "usdc_balance": 1500.00 },
#   "transaction_kpis": { "total_transactions": 342, ... },
#   "cash_flow": { "total_inflow": 85.2, "total_outflow": 72.7, ... },
#   "ai_suggestions": { ... }
# }`} />
            </CardContent>
          </Card>

          {/* Python SDK */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Code className="w-5 h-5 text-blue-400" />
                Python Example
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CodeBlock language="python" code={`import requests

API_KEY = "pgk_your_api_key_here"
BASE_URL = "${typeof window !== 'undefined' ? window.location.origin : 'https://api.pagga.io'}/x402/api"

# Chat with AI agent
response = requests.post(
    f"{BASE_URL}/chat/message",
    headers={"X-API-Key": API_KEY, "Content-Type": "application/json"},
    json={"message": "What are our biggest expenses?", "agent": "cfo"}
)
print(response.json()["response"])

# Analyze a wallet
response = requests.post(
    f"{BASE_URL}/wallets/9u7PUcjeM7bdpv5dB7DRC5kG2U4WMbtcZJHbWEoCrv6n/analyze",
    headers={"X-API-Key": API_KEY}
)
report = response.json()
print(f"Balance: {report['balance']['sol_balance']} SOL")`} />
            </CardContent>
          </Card>

          {/* JavaScript SDK */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Code className="w-5 h-5 text-yellow-400" />
                JavaScript / TypeScript Example
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CodeBlock language="javascript" code={`const API_KEY = "pgk_your_api_key_here";
const BASE_URL = "${typeof window !== 'undefined' ? window.location.origin : 'https://api.pagga.io'}/x402/api";

// Chat with AI agent
const chatResponse = await fetch(\`\${BASE_URL}/chat/message\`, {
  method: "POST",
  headers: {
    "X-API-Key": API_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    message: "Draft an NDA for our new partnership",
    agent: "legal",
  }),
});
const { response } = await chatResponse.json();
console.log(response);

// Analyze a wallet
const walletResponse = await fetch(
  \`\${BASE_URL}/wallets/9u7PUcjeM7bdpv5dB7DRC5kG2U4WMbtcZJHbWEoCrv6n/analyze\`,
  { method: "POST", headers: { "X-API-Key": API_KEY } }
);
const report = await walletResponse.json();
console.log(\`Balance: \${report.balance.sol_balance} SOL\`);`} />
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'agents' && (
        <div className="space-y-6">
          {/* Agent Budget Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {budgets.length > 0 ? budgets.map((budget) => {
              const pct = budget.budget_usdc > 0 ? (budget.spent_usdc / budget.budget_usdc) * 100 : 0;
              const isWarning = pct > 75;
              const isDanger = pct > 90;

              return (
                <Card key={budget.id} className={isDanger ? 'border-red-500/30' : isWarning ? 'border-amber-500/30' : ''}>
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Bot className="w-4 h-4 text-[var(--accent-purple)]" />
                        <span className="font-medium text-[var(--text-primary)]">{formatAgentName(budget.agent_id)}</span>
                      </div>
                      <Badge variant={isDanger ? 'error' : isWarning ? 'warning' : 'success'}>
                        {pct.toFixed(0)}%
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-[var(--text-secondary)]">Spent</span>
                        <span className="text-[var(--text-primary)] font-semibold">${budget.spent_usdc.toFixed(2)} / ${budget.budget_usdc.toFixed(2)}</span>
                      </div>
                      <div className="w-full h-2 bg-[var(--bg-secondary)] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isDanger ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-green-500'
                          }`}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-[var(--text-tertiary)]">
                        <span>{budget.period}</span>
                        <span>Remaining: ${(budget.budget_usdc - budget.spent_usdc).toFixed(2)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            }) : (
              <Card className="col-span-full">
                <CardContent className="p-12 text-center">
                  <Bot className="w-8 h-8 text-[var(--text-tertiary)] mx-auto mb-3" />
                  <p className="text-[var(--text-secondary)]">No agent budgets configured yet</p>
                  <p className="text-sm text-[var(--text-tertiary)] mt-1">Budgets are auto-created when agents process their first request</p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Agent Budget Bar Chart */}
          {budgets.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BarChart3 className="w-5 h-5 text-[var(--accent-purple)]" />
                  Agent Cost Overview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={budgets.map(b => ({
                      name: formatAgentName(b.agent_id),
                      spent: b.spent_usdc,
                      remaining: Math.max(b.budget_usdc - b.spent_usdc, 0),
                    }))}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="name" stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(26, 26, 26, 0.95)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: '12px',
                        padding: '12px',
                      }}
                      formatter={(value: number) => [`$${value.toFixed(2)}`, '']}
                      labelStyle={{ color: '#A1A1AA', marginBottom: '4px' }}
                    />
                    <Bar dataKey="spent" name="Spent" stackId="a" fill="#ef4444" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="remaining" name="Remaining" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Inter-Agent Payment Log */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Zap className="w-5 h-5 text-amber-400" />
                Inter-Agent Payments
              </CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[var(--text-tertiary)] border-b border-[var(--border-subtle)]">
                        <th className="text-left py-3 font-medium">From</th>
                        <th className="text-center py-3 font-medium"></th>
                        <th className="text-left py-3 font-medium">To</th>
                        <th className="text-right py-3 font-medium">Amount</th>
                        <th className="text-left py-3 font-medium">Reason</th>
                        <th className="text-right py-3 font-medium">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((payment) => (
                        <tr key={payment.id} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-secondary)]/50 transition-colors">
                          <td className="py-3">
                            <Badge variant="default">{formatAgentName(payment.from_agent)}</Badge>
                          </td>
                          <td className="py-3 text-center">
                            <ArrowRight className="w-4 h-4 text-[var(--text-tertiary)] inline" />
                          </td>
                          <td className="py-3">
                            <Badge variant="info">{formatAgentName(payment.to_agent)}</Badge>
                          </td>
                          <td className="py-3 text-right text-green-400 font-semibold">${payment.amount_usdc.toFixed(4)}</td>
                          <td className="py-3 text-[var(--text-secondary)] text-xs max-w-[200px] truncate">{payment.reason || '—'}</td>
                          <td className="py-3 text-right text-[var(--text-tertiary)] text-xs">
                            {new Date(payment.created_at).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Zap className="w-8 h-8 text-[var(--text-tertiary)] mx-auto mb-3" />
                  <p className="text-[var(--text-secondary)]">No inter-agent payments yet</p>
                  <p className="text-sm text-[var(--text-tertiary)] mt-1">Payments are recorded when agents delegate tasks to each other</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
