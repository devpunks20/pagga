'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowLeft, Play, Pause, RotateCcw, Zap, DollarSign, Building2,
  FileText, Shield, Users, TrendingUp, CheckCircle2, Clock,
  ArrowRight, Briefcase, Receipt, Globe, Handshake, BarChart3,
  ChevronRight, Gauge
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/ui/GlassCard';
import { useRouter } from 'next/navigation';

// ─── Types ──────────────────────────────────────────────────────────────────

interface DataRecord {
  model: string;
  summary: string;
}

interface DemoEvent {
  day: number;
  phase: string;
  agentId: string | null;
  title: string;
  description: string;
  detail: string;
  dataCreated: DataRecord[];
  paggaRevenue: number;
  revenueCategory: 'formation' | 'settlement' | 'api' | 'network';
  treasuryDelta: number;
  trustLevel?: number;
}

// ─── Agent Config ───────────────────────────────────────────────────────────

const agentConfig: Record<string, { name: string; emoji: string; color: string; bg: string }> = {
  formation: { name: 'Formation Agent', emoji: '🏛️', color: 'text-purple-400', bg: 'bg-purple-500/20' },
  cfo:       { name: 'CFO Agent',       emoji: '💰', color: 'text-green-400',  bg: 'bg-green-500/20' },
  legal:     { name: 'Legal Agent',     emoji: '⚖️', color: 'text-blue-400',   bg: 'bg-blue-500/20' },
  payroll:   { name: 'Payroll Agent',   emoji: '👥', color: 'text-orange-400', bg: 'bg-orange-500/20' },
  compliance:{ name: 'Compliance Agent',emoji: '🛡️', color: 'text-cyan-400',   bg: 'bg-cyan-500/20' },
  intelligence:{ name: 'Intelligence Agent', emoji: '🔍', color: 'text-pink-400', bg: 'bg-pink-500/20' },
};

// ─── Phase Icons ────────────────────────────────────────────────────────────

const phaseIcons: Record<string, React.ReactNode> = {
  'Signup':       <Users className="w-4 h-4" />,
  'Formation':    <Building2 className="w-4 h-4" />,
  'Provisioning': <Zap className="w-4 h-4" />,
  'Contract':     <FileText className="w-4 h-4" />,
  'Invoice':      <Receipt className="w-4 h-4" />,
  'Payment':      <DollarSign className="w-4 h-4" />,
  'Payroll':      <Users className="w-4 h-4" />,
  'Reimbursement':<Receipt className="w-4 h-4" />,
  'Compliance':   <Shield className="w-4 h-4" />,
  'Network':      <Globe className="w-4 h-4" />,
  'Settlement':   <Handshake className="w-4 h-4" />,
  'Summary':      <BarChart3 className="w-4 h-4" />,
};

// ─── Timeline Data ──────────────────────────────────────────────────────────

const TIMELINE_EVENTS: DemoEvent[] = [
  {
    day: 0,
    phase: 'Signup',
    agentId: null,
    title: 'Partner Signs Up',
    description: 'NovaTech Labs creates an account and completes their company profile.',
    detail: 'Founder Alex Chen signs up for Pagga. The onboarding flow captures company details: Wyoming LLC, Web3/DeFi industry, 4 employees, pre-seed stage. The Intelligence Agent is scheduled to run the first growth questionnaire in 14 days.',
    dataCreated: [
      { model: 'Partner', summary: 'NovaTech Labs — LLC, Web3/DeFi, 4 employees' },
      { model: 'Company', summary: 'Wyoming LLC, founded 2024, crypto-native' },
    ],
    paggaRevenue: 0,
    revenueCategory: 'formation',
    treasuryDelta: 0,
    trustLevel: 1,
  },
  {
    day: 1,
    phase: 'Formation',
    agentId: 'formation',
    title: 'Incorporation Started',
    description: 'Formation Agent kicks off Wyoming LLC incorporation with a bundled PaggaOrder.',
    detail: 'The Formation Agent creates an Incorporation record (WY LLC) and triggers a PaggaOrder for the formation bundle: $79 wholesale + $100 WY state filing fee. Payment of $179 is collected. The agent generates Articles of Organization and schedules the state filing.',
    dataCreated: [
      { model: 'Incorporation', summary: 'WY LLC — Status: filed, Amount: $179' },
      { model: 'PaggaOrder', summary: 'formation_bundle — $79 wholesale + $100 state fee' },
      { model: 'Entity', summary: 'NovaTech Labs LLC — Status: filing, Jurisdiction: WY' },
      { model: 'TreasuryTransaction', summary: 'Outflow: $179 filing_fee' },
    ],
    paggaRevenue: 79,
    revenueCategory: 'formation',
    treasuryDelta: -179,
    trustLevel: 1,
  },
  {
    day: 3,
    phase: 'Provisioning',
    agentId: 'formation',
    title: 'Entity Active, Features Provisioned',
    description: 'State filing approved. Formation Agent provisions bank account, wallet, compliance calendar, and cap table.',
    detail: 'Wyoming Secretary of State approves the filing. Entity status changes to "active". The Formation Agent creates a ProvisioningPlan with 6 actions: bank account (Wirex), Solana wallet, compliance calendar (BOI, annual report deadlines), cap table initialization. Trust Level 1 means bank and wallet provisioning need manual approval — founder approves both.',
    dataCreated: [
      { model: 'Entity', summary: 'Status: active, Filing #: WY-2024-00847' },
      { model: 'ProvisioningPlan', summary: '6 actions — 2 need approval, 4 auto-execute' },
      { model: 'CompanyFeature', summary: 'bank_account: active, wallet: active' },
      { model: 'CompanyFeature', summary: 'compliance_monitoring: active, cap_table: active' },
      { model: 'ComplianceDeadline', summary: 'BOI Report due in 90 days, Annual Report Mar 2025' },
    ],
    paggaRevenue: 0,
    revenueCategory: 'formation',
    treasuryDelta: 0,
    trustLevel: 1,
  },
  {
    day: 5,
    phase: 'Contract',
    agentId: 'legal',
    title: 'Contractor Agreement Drafted',
    description: 'Legal Agent drafts and sends a contractor agreement for a new developer hire.',
    detail: 'Founder asks the Legal Agent to draft a contractor agreement for Sarah Kim, a Solidity developer joining at $75/hr. The agent generates the contract from template, populates terms (60-day term, IP assignment, 30-day notice), and sends it for e-signature. Contract status moves to PENDING_SIGNATURE.',
    dataCreated: [
      { model: 'Contract', summary: 'Contractor Agreement — Sarah Kim, $75/hr, PENDING_SIGNATURE' },
      { model: 'ContractParty', summary: '2 parties: NovaTech Labs (Company), Sarah Kim (Contractor)' },
      { model: 'AgentAuditLog', summary: 'legal: generate_contract, trust_level: 1, approved: true' },
    ],
    paggaRevenue: 0.05,
    revenueCategory: 'api',
    treasuryDelta: 0,
    trustLevel: 1,
  },
  {
    day: 7,
    phase: 'Invoice',
    agentId: 'cfo',
    title: 'First Invoice Issued',
    description: 'CFO Agent creates and sends Invoice INV-2024-00001 to Meridian DAO for $5,000.',
    detail: 'NovaTech delivered their first client project — a token-gated membership portal for Meridian DAO. The CFO Agent generates Invoice INV-2024-00001 with line items: "Membership Portal Development — $4,200" and "Smart Contract Integration — $800". Invoice sent to treasury@meridiandao.xyz with Net-30 terms. Payment requested in USDC.',
    dataCreated: [
      { model: 'Invoice', summary: 'INV-2024-00001 — $5,000 USDC, Status: SENT, Due: Net-30' },
      { model: 'Counterparty', summary: 'Meridian DAO — client, risk_score: low' },
      { model: 'AgentAuditLog', summary: 'cfo: create_invoice, trust_level: 1, approved: true' },
    ],
    paggaRevenue: 0.05,
    revenueCategory: 'api',
    treasuryDelta: 0,
    trustLevel: 2,
  },
  {
    day: 10,
    phase: 'Payment',
    agentId: 'cfo',
    title: 'Invoice Paid — Treasury Inflow',
    description: 'Meridian DAO pays Invoice INV-2024-00001. $5,000 USDC deposited to NovaTech treasury.',
    detail: 'Meridian DAO sends 5,000 USDC on-chain. The CFO Agent detects the payment via webhook, matches it to INV-2024-00001, marks the invoice PAID, and records a TreasuryTransaction. Treasury balance updates to $4,821 USDC (after the $179 formation outflow). Trust level promoted to L2 after 3 successful supervised actions.',
    dataCreated: [
      { model: 'Invoice', summary: 'INV-2024-00001 — Status: PAID, PaidAt: now' },
      { model: 'TreasuryTransaction', summary: 'Inflow: $5,000 USDC, invoice_payment, confirmed' },
      { model: 'TreasuryBalance', summary: 'USDC: $4,821 (+$5,000)' },
      { model: 'TrustState', summary: 'CFO Agent promoted to Level 2 (Guided)' },
    ],
    paggaRevenue: 0.05,
    revenueCategory: 'api',
    treasuryDelta: 5000,
    trustLevel: 2,
  },
  {
    day: 14,
    phase: 'Payroll',
    agentId: 'payroll',
    title: 'First Payroll Processed',
    description: 'Payroll Agent runs payroll for 2 contractors: Sarah Kim ($6,000) and Dev Patel ($2,500).',
    detail: 'Bi-weekly payroll run triggered. The Payroll Agent calculates: Sarah Kim — 80hrs @ $75/hr = $6,000, Dev Patel — 50hrs @ $50/hr = $2,500. Total: $8,500. At Trust Level 2, payroll requires founder approval for amounts > $5,000. Founder approves, USDC transfers execute. Treasury balance drops to -$3,679.',
    dataCreated: [
      { model: 'TreasuryTransaction', summary: 'Outflow: $6,000 USDC, payroll — Sarah Kim' },
      { model: 'TreasuryTransaction', summary: 'Outflow: $2,500 USDC, payroll — Dev Patel' },
      { model: 'TreasuryBalance', summary: 'USDC: -$3,679 (-$8,500)' },
      { model: 'AgentAuditLog', summary: 'payroll: execute_payroll, needs_approval: true, approved: true' },
    ],
    paggaRevenue: 0.05,
    revenueCategory: 'api',
    treasuryDelta: -8500,
    trustLevel: 2,
  },
  {
    day: 15,
    phase: 'Reimbursement',
    agentId: 'payroll',
    title: 'Expense Reimbursement Approved',
    description: 'Payroll Agent processes a $450 travel reimbursement for conference attendance.',
    detail: 'Sarah Kim submits a $450 reimbursement for ETHDenver travel (flights + hotel). Category: TRAVEL. The Payroll Agent validates the receipt, flags it for approval (Trust Level 2). Founder approves. USDC transfer of $450 sent to Sarah\'s wallet. Treasury balance: -$4,129.',
    dataCreated: [
      { model: 'Reimbursement', summary: '$450 TRAVEL — Sarah Kim, Status: PAID' },
      { model: 'TreasuryTransaction', summary: 'Outflow: $450 USDC, other — reimbursement' },
      { model: 'TreasuryBalance', summary: 'USDC: -$4,129 (-$450)' },
    ],
    paggaRevenue: 0.05,
    revenueCategory: 'api',
    treasuryDelta: -450,
    trustLevel: 2,
  },
  {
    day: 20,
    phase: 'Compliance',
    agentId: 'compliance',
    title: 'BOI Report Deadline Alert',
    description: 'Compliance Agent detects upcoming BOI report deadline and prepares the filing.',
    detail: 'The Compliance Agent checks ComplianceDeadlines and finds the Beneficial Ownership Information (BOI) report is due in 70 days. It sends a reminder to the founder, pre-fills the report with entity member data (Alex Chen — 80% ownership, registered agent details), and queues a PaggaOrder for the filing. Status: reminded.',
    dataCreated: [
      { model: 'ComplianceDeadline', summary: 'BOI Report — Status: reminded, Due: 70 days' },
      { model: 'AgentAuditLog', summary: 'compliance: check_deadlines, auto-executed' },
    ],
    paggaRevenue: 0.05,
    revenueCategory: 'api',
    treasuryDelta: 0,
    trustLevel: 2,
  },
  {
    day: 25,
    phase: 'Network',
    agentId: 'intelligence',
    title: 'Network Discovery & Negotiation',
    description: 'Intelligence Agent finds a design agency on the Pagga network. CFO agents negotiate a $3,200 branding project.',
    detail: 'NovaTech needs brand identity and a landing page for their product launch. The Intelligence Agent searches the Pagga Agent Network for design capabilities, discovers PixelMint Studio (reputation: 9.1/10, 31 completed deals). A negotiation session opens between NovaTech CFO and PixelMint CFO agents. Over 12 messages, they negotiate scope (logo, brand guide, landing page), timeline (10 days), and price ($3,800 → $3,200 → $3,200 final). Each message costs $0.002 in API fees.',
    dataCreated: [
      { model: 'AgentNetworkSession', summary: 'pgx_8f2a91 — NovaTech ↔ PixelMint, 12 messages' },
      { model: 'AgentNetworkMessage', summary: '12 messages: handshake → negotiation → acceptance' },
      { model: 'APIUsageLog', summary: '12 × $0.002 = $0.024 network API fees' },
    ],
    paggaRevenue: 0.024,
    revenueCategory: 'network',
    treasuryDelta: 0,
    trustLevel: 3,
  },
  {
    day: 26,
    phase: 'Settlement',
    agentId: 'cfo',
    title: 'Vendor Payment Settled On-Chain',
    description: 'CFO Agent executes a $3,200 USDC settlement to PixelMint for branding work. Pagga earns $3.70 fee.',
    detail: 'The negotiation concludes with agreed terms: $3,200 for logo, brand guide, and landing page — 10-day delivery. The CFO Agent creates a settlement. At Trust Level 3, amounts under $5,000 are auto-approved. Pagga charges $0.50 flat + 0.1% ($3.20) = $3.70 fee. On-chain USDC transfer executes from NovaTech wallet to PixelMint wallet. Escrow status: released. Settlement confirmed with tx hash.',
    dataCreated: [
      { model: 'AgentNetworkSettlement', summary: '$3,200 USDC — Pagga fee: $3.70, auto-approved' },
      { model: 'TreasuryTransaction', summary: 'Outflow: $3,200 USDC, api_service — PixelMint branding' },
      { model: 'TreasuryBalance', summary: 'USDC: -$7,329 (-$3,200)' },
      { model: 'TrustState', summary: 'CFO Agent at Level 3 (Trusted) — auto-settle enabled' },
    ],
    paggaRevenue: 3.70,
    revenueCategory: 'settlement',
    treasuryDelta: -3200,
    trustLevel: 3,
  },
  {
    day: 30,
    phase: 'Summary',
    agentId: 'cfo',
    title: 'Monthly Treasury Report',
    description: 'CFO Agent generates the monthly financial report. Pagga earned $83+ from this single customer.',
    detail: 'End of Month 1. The CFO Agent compiles a treasury report: Total inflows $5,000, total outflows $12,329, net position -$7,329. Pagga\'s total revenue from NovaTech: $79 (formation) + $3.70 (settlement fees) + $0.30 (API fees) + $0.024 (network msgs) = $83.02. Trust has escalated from L1 → L3. Next month projections: recurring payroll, registered agent renewal ($65/yr), more vendor deals through the network.',
    dataCreated: [
      { model: 'Report', summary: 'Monthly Treasury Report — Feb 2024' },
      { model: 'AgentAuditLog', summary: 'cfo: generate_report, auto-executed at L3' },
    ],
    paggaRevenue: 0.05,
    revenueCategory: 'api',
    treasuryDelta: 0,
    trustLevel: 3,
  },
];

// ─── Helpers ────────────────────────────────────────────────────────────────

function cumulativeRevenue(upToIndex: number): number {
  return TIMELINE_EVENTS.slice(0, upToIndex + 1).reduce((s, e) => s + e.paggaRevenue, 0);
}

function cumulativeTreasury(upToIndex: number): number {
  return TIMELINE_EVENTS.slice(0, upToIndex + 1).reduce((s, e) => s + e.treasuryDelta, 0);
}

function revenueByCategory(upToIndex: number): Record<string, number> {
  const cats: Record<string, number> = { formation: 0, settlement: 0, api: 0, network: 0 };
  TIMELINE_EVENTS.slice(0, upToIndex + 1).forEach(e => {
    cats[e.revenueCategory] += e.paggaRevenue;
  });
  return cats;
}

const categoryLabels: Record<string, { label: string; color: string }> = {
  formation:  { label: 'Formation', color: 'bg-purple-500' },
  settlement: { label: 'Settlements', color: 'bg-green-500' },
  api:        { label: 'API Fees', color: 'bg-blue-500' },
  network:    { label: 'Network Msgs', color: 'bg-pink-500' },
};

const trustLabels: Record<number, { label: string; color: string }> = {
  1: { label: 'L1 Supervised', color: 'text-red-400' },
  2: { label: 'L2 Guided', color: 'text-yellow-400' },
  3: { label: 'L3 Trusted', color: 'text-green-400' },
  4: { label: 'L4 Autonomous', color: 'text-cyan-400' },
};

// ─── Component ──────────────────────────────────────────────────────────────

export default function OperationsDemoPage() {
  const router = useRouter();
  const [demoState, setDemoState] = useState<'start' | 'running' | 'completed'>('start');
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const activeIndex = currentIndex >= 0 ? selectedIndex : 0;
  const totalRevenue = currentIndex >= 0 ? cumulativeRevenue(currentIndex) : 0;
  const totalTreasury = currentIndex >= 0 ? cumulativeTreasury(currentIndex) : 0;
  const completedOps = currentIndex + 1;
  const currentTrust = currentIndex >= 0
    ? TIMELINE_EVENTS[currentIndex].trustLevel || 1
    : 1;

  // Auto-advance timer
  useEffect(() => {
    if (demoState !== 'running' || isPaused) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    const interval = 3000 / speed;
    timerRef.current = setInterval(() => {
      setCurrentIndex(prev => {
        const next = prev + 1;
        if (next >= TIMELINE_EVENTS.length) {
          setDemoState('completed');
          return prev;
        }
        setSelectedIndex(next);
        return next;
      });
    }, interval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [demoState, isPaused, speed]);

  // Scroll timeline to keep current event visible
  useEffect(() => {
    if (timelineRef.current && selectedIndex >= 0) {
      const items = timelineRef.current.querySelectorAll('[data-timeline-item]');
      if (items[selectedIndex]) {
        items[selectedIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  const startDemo = useCallback(() => {
    setDemoState('running');
    setCurrentIndex(0);
    setSelectedIndex(0);
    setIsPaused(false);
  }, []);

  const resetDemo = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setDemoState('start');
    setCurrentIndex(-1);
    setSelectedIndex(0);
    setIsPaused(false);
  }, []);

  const togglePause = useCallback(() => {
    setIsPaused(p => !p);
  }, []);

  const jumpToEvent = useCallback((idx: number) => {
    if (idx <= currentIndex) {
      setSelectedIndex(idx);
    }
  }, [currentIndex]);

  const selectedEvent = TIMELINE_EVENTS[activeIndex];

  // ─── Start Screen ───────────────────────────────────────────────────────

  if (demoState === 'start') {
    return (
      <div className="min-h-screen bg-[#0A0B1A] text-white p-8">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-8">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/dashboard')}
              className="text-white/60 hover:text-white hover:bg-white/5"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </div>

          <GlassCard className="p-12">
            <div className="max-w-3xl mx-auto text-center">
              {/* Company Avatar */}
              <div className="flex items-center justify-center mb-8">
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center shadow-lg shadow-purple-500/20">
                  <Building2 className="w-12 h-12 text-white" />
                </div>
              </div>

              <h1 className="text-3xl font-bold mb-2">Company Operations Demo</h1>
              <p className="text-white/50 text-lg mb-8">
                Watch a company go from signup to fully autonomous operations
              </p>

              {/* Company Profile */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-sm text-white/40 mb-1">Company</div>
                  <div className="font-semibold">NovaTech Labs</div>
                </div>
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-sm text-white/40 mb-1">Entity</div>
                  <div className="font-semibold">Wyoming LLC</div>
                </div>
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-sm text-white/40 mb-1">Industry</div>
                  <div className="font-semibold">Web3 / DeFi</div>
                </div>
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-sm text-white/40 mb-1">Team</div>
                  <div className="font-semibold">4 people</div>
                </div>
              </div>

              {/* What You'll See */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
                <div className="p-4 bg-purple-500/10 rounded-xl border border-purple-500/20 text-left">
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-4 h-4 text-purple-400" />
                    <span className="font-semibold text-purple-300 text-sm">Formation</span>
                  </div>
                  <p className="text-sm text-white/50">LLC incorporation, bank, wallet, compliance setup</p>
                </div>
                <div className="p-4 bg-green-500/10 rounded-xl border border-green-500/20 text-left">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="w-4 h-4 text-green-400" />
                    <span className="font-semibold text-green-300 text-sm">Operations</span>
                  </div>
                  <p className="text-sm text-white/50">Contracts, invoicing, payroll, reimbursements</p>
                </div>
                <div className="p-4 bg-pink-500/10 rounded-xl border border-pink-500/20 text-left">
                  <div className="flex items-center gap-2 mb-2">
                    <Handshake className="w-4 h-4 text-pink-400" />
                    <span className="font-semibold text-pink-300 text-sm">Network</span>
                  </div>
                  <p className="text-sm text-white/50">Agent discovery, negotiation, on-chain settlement</p>
                </div>
              </div>

              {/* Revenue Preview */}
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-500/10 rounded-full border border-green-500/20 mb-8">
                <TrendingUp className="w-4 h-4 text-green-400" />
                <span className="text-green-300 text-sm font-medium">
                  Watch Pagga earn <span className="font-bold">$83+</span> from one customer over 30 days
                </span>
              </div>

              <div>
                <Button
                  onClick={startDemo}
                  size="lg"
                  className="bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 text-white px-10 py-6 text-lg"
                >
                  <Play className="w-5 h-5 mr-2" />
                  Launch Demo
                </Button>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    );
  }

  // ─── Active / Completed Demo ────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#0A0B1A] text-white">
      {/* Sticky Header */}
      <div className="border-b border-white/10 bg-[#0A0B1A]/80 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/dashboard')}
              className="text-white/60 hover:text-white hover:bg-white/5"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-lg font-semibold flex items-center gap-2">
                <Building2 className="w-5 h-5 text-purple-400" />
                NovaTech Labs — Operations Demo
              </h1>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3">
            {demoState === 'running' && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={togglePause}
                  className="text-white/60 hover:text-white hover:bg-white/5"
                >
                  {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </Button>
                <div className="flex items-center gap-1 bg-white/5 rounded-lg border border-white/10 p-0.5">
                  {[1, 2, 3].map(s => (
                    <button
                      key={s}
                      onClick={() => setSpeed(s)}
                      className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                        speed === s
                          ? 'bg-purple-500 text-white'
                          : 'text-white/40 hover:text-white/80'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={resetDemo}
              className="text-white/60 hover:text-white hover:bg-white/5"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <GlassCard className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="w-4 h-4 text-green-400" />
              <span className="text-xs text-white/40 uppercase tracking-wider">Pagga Revenue</span>
            </div>
            <div className="text-2xl font-bold text-green-400">
              ${totalRevenue.toFixed(2)}
            </div>
          </GlassCard>
          <GlassCard className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Briefcase className="w-4 h-4 text-cyan-400" />
              <span className="text-xs text-white/40 uppercase tracking-wider">Company Treasury</span>
            </div>
            <div className={`text-2xl font-bold ${totalTreasury >= 0 ? 'text-cyan-400' : 'text-red-400'}`}>
              {totalTreasury >= 0 ? '+' : ''}${totalTreasury.toLocaleString()}
            </div>
          </GlassCard>
          <GlassCard className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="w-4 h-4 text-purple-400" />
              <span className="text-xs text-white/40 uppercase tracking-wider">Operations</span>
            </div>
            <div className="text-2xl font-bold text-purple-400">
              {completedOps} / {TIMELINE_EVENTS.length}
            </div>
          </GlassCard>
          <GlassCard className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Gauge className="w-4 h-4 text-yellow-400" />
              <span className="text-xs text-white/40 uppercase tracking-wider">Trust Level</span>
            </div>
            <div className={`text-2xl font-bold ${trustLabels[currentTrust]?.color || 'text-white'}`}>
              {trustLabels[currentTrust]?.label || 'L1'}
            </div>
          </GlassCard>
        </div>

        {/* Main Content: Timeline + Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Timeline (left) */}
          <div className="lg:col-span-4">
            <GlassCard className="p-4">
              <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4 px-2">
                Timeline
              </h3>
              <div ref={timelineRef} className="space-y-1 max-h-[600px] overflow-y-auto pr-1">
                {TIMELINE_EVENTS.map((event, idx) => {
                  const isCompleted = idx <= currentIndex;
                  const isSelected = idx === selectedIndex;
                  const isCurrent = idx === currentIndex;
                  const agent = event.agentId ? agentConfig[event.agentId] : null;

                  return (
                    <button
                      key={idx}
                      data-timeline-item
                      onClick={() => jumpToEvent(idx)}
                      disabled={!isCompleted}
                      className={`w-full text-left p-3 rounded-xl transition-all duration-300 flex items-start gap-3 ${
                        isSelected
                          ? 'bg-white/10 border border-purple-500/30'
                          : isCompleted
                            ? 'hover:bg-white/5 border border-transparent'
                            : 'opacity-40 border border-transparent cursor-default'
                      }`}
                    >
                      {/* Timeline dot */}
                      <div className="flex flex-col items-center mt-1">
                        <div className={`w-3 h-3 rounded-full flex-shrink-0 transition-all ${
                          isCurrent
                            ? 'bg-purple-500 ring-4 ring-purple-500/30 animate-pulse'
                            : isCompleted
                              ? 'bg-green-500'
                              : 'bg-white/20'
                        }`} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs text-white/30 font-mono">Day {event.day}</span>
                          <span className="text-xs px-1.5 py-0.5 rounded bg-white/5 text-white/40">
                            {event.phase}
                          </span>
                        </div>
                        <div className="text-sm font-medium text-white/90 truncate">
                          {agent ? `${agent.emoji} ` : ''}{event.title}
                        </div>
                        {isCompleted && event.paggaRevenue > 0 && (
                          <div className="text-xs text-green-400 mt-0.5">
                            +${event.paggaRevenue.toFixed(2)} revenue
                          </div>
                        )}
                      </div>

                      {isSelected && (
                        <ChevronRight className="w-4 h-4 text-purple-400 mt-1 flex-shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </GlassCard>
          </div>

          {/* Event Detail (right) */}
          <div className="lg:col-span-8 space-y-4">
            {selectedEvent && (
              <>
                {/* Event Header */}
                <GlassCard className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-start gap-4">
                      {/* Agent Avatar */}
                      {selectedEvent.agentId && agentConfig[selectedEvent.agentId] ? (
                        <div className={`w-12 h-12 rounded-xl ${agentConfig[selectedEvent.agentId].bg} flex items-center justify-center flex-shrink-0`}>
                          <span className="text-2xl">{agentConfig[selectedEvent.agentId].emoji}</span>
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
                          <Users className="w-6 h-6 text-white/40" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-mono text-white/30">Day {selectedEvent.day}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-white/50 flex items-center gap-1">
                            {phaseIcons[selectedEvent.phase]}
                            {selectedEvent.phase}
                          </span>
                          {selectedEvent.agentId && agentConfig[selectedEvent.agentId] && (
                            <span className={`text-xs ${agentConfig[selectedEvent.agentId].color}`}>
                              {agentConfig[selectedEvent.agentId].name}
                            </span>
                          )}
                        </div>
                        <h2 className="text-xl font-bold">{selectedEvent.title}</h2>
                        <p className="text-white/50 mt-1">{selectedEvent.description}</p>
                      </div>
                    </div>

                    {/* Revenue badge */}
                    {selectedEvent.paggaRevenue > 0 && (
                      <div className="px-3 py-1.5 bg-green-500/10 rounded-full border border-green-500/20 flex-shrink-0">
                        <span className="text-green-400 font-semibold text-sm">
                          +${selectedEvent.paggaRevenue.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Narrative */}
                  <div className="p-4 bg-white/5 rounded-xl border border-white/10 text-sm text-white/70 leading-relaxed">
                    {selectedEvent.detail}
                  </div>

                  {/* Financial Impact */}
                  {(selectedEvent.paggaRevenue > 0 || selectedEvent.treasuryDelta !== 0) && (
                    <div className="grid grid-cols-2 gap-4 mt-4">
                      {selectedEvent.paggaRevenue > 0 && (
                        <div className="p-3 bg-green-500/5 rounded-lg border border-green-500/10">
                          <div className="text-xs text-green-400/60 mb-0.5">Pagga Revenue</div>
                          <div className="text-lg font-bold text-green-400">
                            +${selectedEvent.paggaRevenue.toFixed(2)}
                          </div>
                          <div className="text-xs text-white/30 capitalize">{selectedEvent.revenueCategory}</div>
                        </div>
                      )}
                      {selectedEvent.treasuryDelta !== 0 && (
                        <div className={`p-3 rounded-lg border ${
                          selectedEvent.treasuryDelta > 0
                            ? 'bg-cyan-500/5 border-cyan-500/10'
                            : 'bg-red-500/5 border-red-500/10'
                        }`}>
                          <div className={`text-xs mb-0.5 ${
                            selectedEvent.treasuryDelta > 0 ? 'text-cyan-400/60' : 'text-red-400/60'
                          }`}>Treasury Impact</div>
                          <div className={`text-lg font-bold ${
                            selectedEvent.treasuryDelta > 0 ? 'text-cyan-400' : 'text-red-400'
                          }`}>
                            {selectedEvent.treasuryDelta > 0 ? '+' : ''}${selectedEvent.treasuryDelta.toLocaleString()}
                          </div>
                          <div className="text-xs text-white/30">USDC</div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Trust Level Change */}
                  {selectedEvent.trustLevel && selectedEvent.trustLevel > 1 && activeIndex > 0 && (
                    (() => {
                      const prevTrust = TIMELINE_EVENTS[activeIndex - 1]?.trustLevel || 1;
                      if (selectedEvent.trustLevel > prevTrust) {
                        return (
                          <div className="mt-4 p-3 bg-yellow-500/5 rounded-lg border border-yellow-500/10 flex items-center gap-3">
                            <Gauge className="w-5 h-5 text-yellow-400" />
                            <div>
                              <span className="text-xs text-yellow-400/60">Trust Escalation: </span>
                              <span className={`text-sm font-semibold ${trustLabels[prevTrust]?.color}`}>
                                {trustLabels[prevTrust]?.label}
                              </span>
                              <ArrowRight className="w-3 h-3 inline mx-1 text-white/30" />
                              <span className={`text-sm font-semibold ${trustLabels[selectedEvent.trustLevel]?.color}`}>
                                {trustLabels[selectedEvent.trustLevel]?.label}
                              </span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })()
                  )}
                </GlassCard>

                {/* Data Records Created */}
                <GlassCard className="p-6">
                  <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Data Records Created
                  </h3>
                  <div className="space-y-2">
                    {selectedEvent.dataCreated.map((record, idx) => (
                      <div key={idx} className="flex items-start gap-3 p-3 bg-white/5 rounded-lg border border-white/5">
                        <div className="px-2 py-0.5 bg-purple-500/20 rounded text-xs font-mono text-purple-300 flex-shrink-0 mt-0.5">
                          {record.model}
                        </div>
                        <div className="text-sm text-white/60">{record.summary}</div>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              </>
            )}

            {/* Revenue Breakdown — always visible */}
            {currentIndex >= 0 && (
              <GlassCard className="p-6">
                <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  Revenue Breakdown
                </h3>
                {(() => {
                  const cats = revenueByCategory(currentIndex);
                  const total = Object.values(cats).reduce((s, v) => s + v, 0);
                  return (
                    <div className="space-y-3">
                      {Object.entries(cats)
                        .filter(([, v]) => v > 0)
                        .sort(([, a], [, b]) => b - a)
                        .map(([key, value]) => {
                          const pct = total > 0 ? (value / total) * 100 : 0;
                          const cat = categoryLabels[key];
                          return (
                            <div key={key}>
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-sm text-white/60">{cat.label}</span>
                                <span className="text-sm font-semibold text-white">
                                  ${value.toFixed(2)} <span className="text-white/30 font-normal">({pct.toFixed(0)}%)</span>
                                </span>
                              </div>
                              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${cat.color} rounded-full transition-all duration-1000`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}

                      <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between">
                        <span className="text-white/40 text-sm">Total Pagga Revenue</span>
                        <span className="text-xl font-bold text-green-400">${total.toFixed(2)}</span>
                      </div>
                    </div>
                  );
                })()}
              </GlassCard>
            )}
          </div>
        </div>

        {/* Completed State */}
        {demoState === 'completed' && (
          <GlassCard className="p-8" gradient>
            <div className="max-w-3xl mx-auto text-center">
              <div className="w-16 h-16 rounded-full bg-green-600/20 border-2 border-green-500 flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-8 h-8 text-green-500" />
              </div>

              <h2 className="text-2xl font-bold mb-2">30-Day Simulation Complete</h2>
              <p className="text-white/50 mb-8">
                One customer. Fully autonomous operations. Here&apos;s what Pagga earned.
              </p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-2xl font-bold text-green-400">${cumulativeRevenue(TIMELINE_EVENTS.length - 1).toFixed(2)}</div>
                  <div className="text-xs text-white/40 mt-1">Total Revenue</div>
                </div>
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-2xl font-bold text-purple-400">{TIMELINE_EVENTS.length}</div>
                  <div className="text-xs text-white/40 mt-1">Operations</div>
                </div>
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-2xl font-bold text-cyan-400">6</div>
                  <div className="text-xs text-white/40 mt-1">Agents Active</div>
                </div>
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="text-2xl font-bold text-yellow-400">L1 → L3</div>
                  <div className="text-xs text-white/40 mt-1">Trust Progression</div>
                </div>
              </div>

              <div className="p-4 bg-green-500/5 rounded-xl border border-green-500/10 mb-8 text-left">
                <h4 className="text-sm font-semibold text-green-400 mb-3">Projected Annual Revenue (per customer)</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-white/60">
                    <span>Formation (one-time)</span>
                    <span className="text-white">$79.00</span>
                  </div>
                  <div className="flex justify-between text-white/60">
                    <span>Registered Agent ($65/yr)</span>
                    <span className="text-white">$65.00</span>
                  </div>
                  <div className="flex justify-between text-white/60">
                    <span>Settlement Fees (~2 vendor deals/mo)</span>
                    <span className="text-white">$88.80</span>
                  </div>
                  <div className="flex justify-between text-white/60">
                    <span>API Fees (~$0.30/mo)</span>
                    <span className="text-white">$3.60</span>
                  </div>
                  <div className="flex justify-between text-white/60">
                    <span>Network Messages (~$0.024/mo)</span>
                    <span className="text-white">$0.29</span>
                  </div>
                  <div className="flex justify-between text-white/60">
                    <span>Annual Report Filing ($75)</span>
                    <span className="text-white">$75.00</span>
                  </div>
                  <div className="pt-2 mt-2 border-t border-green-500/20 flex justify-between font-semibold">
                    <span className="text-green-400">Year 1 Total</span>
                    <span className="text-green-400">~$312</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 justify-center">
                <Button onClick={resetDemo} className="bg-purple-600 hover:bg-purple-700">
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Run Again
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push('/dashboard')}
                  className="border-white/20 text-white hover:bg-white/5"
                >
                  Back to Dashboard
                </Button>
              </div>
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
