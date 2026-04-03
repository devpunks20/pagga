'use client';

import { useState } from 'react';
import {
  Sparkles, ArrowRight, Bot, Wallet, Receipt, Building2, Scale, ShieldCheck,
  Globe, MessageSquare, Zap, Menu, ChevronDown, X, CheckCircle, Loader2,
} from 'lucide-react';

const SCRIPT_URL = process.env.NEXT_PUBLIC_GOOGLE_SCRIPT_URL ?? '';

const features = [
  { icon: Bot, color: 'purple', title: 'AI CFO + COO', desc: 'Two executive AI agents — CFO and COO — report directly to you. Each coordinates specialist sub-agents to run your entire back-office.' },
  { icon: Wallet, color: 'cyan', title: 'Smart Account Treasury', desc: 'Programmable non-custodial smart accounts on Solana with USDC support, spending limits, standing orders, and real-time on-chain balances.' },
  { icon: Receipt, color: 'green', title: 'x402 Payment Protocol', desc: "Coinbase's HTTP 402 standard. Every invoice gets an on-chain payment URL — the facilitator verifies, funds settle in USDC automatically. Zero reconciliation." },
  { icon: Building2, color: 'yellow', title: 'Company Formation', desc: 'Incorporate a Delaware C-Corp or Wyoming LLC in under 5 minutes. EIN filing, registered agent, and smart defaults included.' },
  { icon: Scale, color: 'red', title: 'Legal on Autopilot', desc: 'Generate SAFEs, NDAs, contractor agreements, IP assignments, and cap table updates — all from a single chat command.' },
  { icon: ShieldCheck, color: 'blue', title: 'Built-in Compliance', desc: 'KYC/AML screening runs automatically before any money moves. No payment clears without compliance clearance.' },
];

const colorMap: Record<string, string> = {
  purple: 'from-purple-500/20 to-purple-600/5 border-purple-500/20 text-purple-400',
  cyan:   'from-cyan-500/20 to-cyan-600/5 border-cyan-500/20 text-cyan-400',
  green:  'from-green-500/20 to-green-600/5 border-green-500/20 text-green-400',
  yellow: 'from-yellow-500/20 to-yellow-600/5 border-yellow-500/20 text-yellow-400',
  red:    'from-red-500/20 to-red-600/5 border-red-500/20 text-red-400',
  blue:   'from-blue-500/20 to-blue-600/5 border-blue-500/20 text-blue-400',
};

const cfoAgents = [
  { emoji: '💰', title: 'CFO Agent', desc: 'Treasury controller. Manages smart accounts, processes USDC payments, creates x402 invoices, calculates runway, and analyzes cash flow.' },
  { emoji: '💸', title: 'Payroll Agent', desc: 'Batch USDC payroll processor. Schedule standing orders, manage contractor payments, and auto-record transactions.' },
  { emoji: '📊', title: 'Intelligence Agent', desc: 'Financial analyst. Generates runway reports, cash flow summaries, and anomaly alerts across your treasury.' },
];

const cooAgents = [
  { emoji: '📜', title: 'Legal Agent', desc: 'In-house counsel. Generates SAFEs, NDAs, contractor agreements, IP assignments. Manages cap table and partner invitations.' },
  { emoji: '🏛️', title: 'Formation Agent', desc: 'Company formation specialist. Incorporates Delaware C-Corps and Wyoming LLCs in under 5 minutes with smart defaults.' },
  { emoji: '🛡️', title: 'Compliance Agent', desc: 'Screens every counterparty for KYC/AML and sanctions before any money moves. Runs first, blocks everything else.' },
];

const faqs = [
  { q: 'What is Pagga?', a: 'Pagga is an autonomous operating system for companies. Your AI CFO and COO report directly to you, each coordinating specialist agents with the Coinbase x402 payment protocol (USDC on Solana) to run your entire back-office — treasury, invoicing, payroll, legal, compliance, and incorporation — from a single chat interface.' },
  { q: 'How do the AI agents work?', a: 'You type a natural-language command in the chat. Your CFO and COO agents classify your intent and dispatch to the right specialists. Compliance always screens first (blocking), then finance, legal, and payroll execute in parallel. Each step costs ~$0.02–0.04.' },
  { q: 'What is the x402 protocol?', a: "x402 is Coinbase's HTTP 402 payment standard that turns every invoice into a programmable payment URL. When the CFO Agent creates an invoice, it generates an x402 link that your counterparty can pay directly — the Coinbase facilitator verifies the on-chain USDC transaction and confirms settlement automatically. No manual reconciliation, no payment processor middlemen, no 3-5 business day delays." },
  { q: 'How does x402 compare to traditional invoicing?', a: 'Traditional invoicing involves sending a PDF, waiting for a wire or ACH transfer (1-5 business days), then manually reconciling in your accounting software. With x402, you send a payment URL → your counterparty clicks and pays in USDC → settlement confirms on-chain in seconds → Pagga auto-records the transaction.' },
  { q: 'Is my money safe?', a: 'Yes. Funds are held in non-custodial smart accounts on Solana — you control the keys. The Compliance Agent screens every counterparty for KYC/AML and sanctions before any money moves. No payment clears without compliance clearance.' },
  { q: 'Can I incorporate a company through Pagga?', a: 'Yes. The Formation Agent handles Delaware C-Corp and Wyoming LLC incorporation in under 5 minutes. It applies smart defaults (10M shares, $0.00001 par, registered agent included) and only asks for what it actually needs — one question at a time.' },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-white/10 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-6 py-5 text-left hover:bg-white/[0.03] transition-colors"
      >
        <span className="font-medium text-white pr-4">{q}</span>
        <ChevronDown className={`w-5 h-5 text-gray-400 flex-shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-6 pb-5 text-gray-400 leading-relaxed text-sm">{a}</div>
      )}
    </div>
  );
}

// ── Early Access Modal ──────────────────────────────────────────────────────

type ModalStatus = 'idle' | 'loading' | 'success' | 'error';

function EarlyAccessModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<ModalStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    setStatus('loading');
    setErrorMsg('');

    try {
      // Google Apps Script requires no-cors because it redirects and doesn't
      // return CORS headers on the preflight. We send as no-cors and treat
      // any network success as a successful submission.
      await fetch(SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), source: 'website' }),
      });
      setStatus('success');
    } catch {
      setStatus('error');
      setErrorMsg('Something went wrong. Please try again.');
    }
  }

  // Close on backdrop click
  function handleBackdrop(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
      onClick={handleBackdrop}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0D0E1F] p-8 shadow-2xl shadow-purple-500/10">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {status === 'success' ? (
          <div className="text-center py-4">
            <div className="flex justify-center mb-4">
              <CheckCircle className="w-14 h-14 text-green-400" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">You're on the list!</h3>
            <p className="text-gray-400 text-sm leading-relaxed">
              Thanks, <span className="text-white font-medium">{name}</span>. We'll reach out to <span className="text-white font-medium">{email}</span> when early access opens.
            </p>
            <button
              onClick={onClose}
              className="mt-6 px-6 py-2.5 rounded-lg bg-white/5 border border-white/10 text-sm text-white hover:bg-white/10 transition-all"
            >
              Close
            </button>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="mb-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 mb-4">
                <Sparkles className="w-3 h-3 text-purple-400" />
                <span className="text-xs text-purple-300 font-medium">Early Access — Q1 2026</span>
              </div>
              <h3 className="text-xl font-bold text-white mb-1">Get early access to Pagga</h3>
              <p className="text-sm text-gray-400">Be first in line when we launch. No spam, ever.</p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Full name</label>
                <input
                  type="text"
                  placeholder="Alex Johnson"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  disabled={status === 'loading'}
                  className="w-full px-4 py-3 rounded-lg bg-white/[0.04] border border-white/10 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-purple-500/50 focus:bg-white/[0.06] transition-all disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Work email</label>
                <input
                  type="email"
                  placeholder="alex@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={status === 'loading'}
                  className="w-full px-4 py-3 rounded-lg bg-white/[0.04] border border-white/10 text-white placeholder-gray-600 text-sm focus:outline-none focus:border-purple-500/50 focus:bg-white/[0.06] transition-all disabled:opacity-50"
                />
              </div>

              {errorMsg && (
                <p className="text-xs text-red-400">{errorMsg}</p>
              )}

              <button
                type="submit"
                disabled={status === 'loading' || !name.trim() || !email.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-purple-500 text-white font-semibold shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/40 transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 text-sm"
              >
                {status === 'loading' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  <>
                    Request Early Access
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#0A0B1A] text-white overflow-x-hidden">
      {modalOpen && <EarlyAccessModal onClose={() => setModalOpen(false)} />}

      {/* Background glow orbs */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[600px] bg-purple-600/[0.07] rounded-full blur-[120px]" />
        <div className="absolute top-[40%] right-0 w-[600px] h-[600px] bg-cyan-600/[0.05] rounded-full blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-[800px] h-[400px] bg-purple-600/[0.04] rounded-full blur-[100px]" />
      </div>

      {/* ── HEADER ─────────────────────────────────────────── */}
      <header
        className="fixed top-0 left-0 right-0 z-50 border-b border-white/[0.06] backdrop-blur-xl"
        style={{ backgroundColor: 'rgba(10,11,26,0.8)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2.5">
              <img src="/logo.png" alt="Pagga" className="w-9 h-9 rounded-lg" />
              <span className="text-xl font-bold text-white">Pagga</span>
            </div>
            <nav className="hidden md:flex items-center gap-8">
              {[
                { label: 'Features', href: '#features' },
                { label: 'Agents', href: '#agents' },
                { label: 'Pricing', action: 'modal' },
                { label: 'FAQ', href: '#faq' },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => {
                    if (item.action === 'modal') {
                      setModalOpen(true);
                    } else if (item.href) {
                      document.querySelector(item.href)?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className="text-sm text-gray-400 hover:text-white transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="hidden md:flex items-center gap-3">
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-purple-500 text-white text-sm font-medium shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/40 transition-all hover:-translate-y-0.5"
              >
                Get Early Access
              </button>
            </div>
            <button className="md:hidden text-gray-400 hover:text-white">
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* ── HERO ──────────────────────────────────────────── */}
      <section className="relative z-10 pt-32 pb-20 sm:pt-40 sm:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 mb-8">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-sm text-purple-300 font-medium">Early Access — Launching Q1 2026</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold leading-[1.1] mb-6">
              <span className="bg-gradient-to-b from-white to-gray-400 bg-clip-text text-transparent">
                The autonomous OS<br />for your company
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed">
              Your AI CFO and COO, reporting directly to you. From treasury to payroll, legal, and compliance — crypto-native agents run your entire back-office.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-purple-600 to-purple-500 text-white font-semibold shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/40 transition-all hover:-translate-y-0.5 text-base"
              >
                Get Early Access
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-white/5 border border-white/10 text-white font-semibold hover:bg-white/10 hover:border-white/20 transition-all text-base"
              >
                See Pricing
              </button>
            </div>

            {/* Stats */}
            <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-12 text-center">
              {[
                { v: 'CFO + COO', l: 'AI Agents' },
                { v: 'x402', l: 'Payment Protocol' },
                { v: '5 min', l: 'To Incorporate' },
              ].map((s) => (
                <div key={s.l}>
                  <div className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">
                    {s.v}
                  </div>
                  <div className="text-sm text-gray-500 mt-1">{s.l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Dashboard mockup */}
          <div className="mt-20 relative max-w-5xl mx-auto">
            <div className="absolute top-0 left-0 right-0 h-[3px] rounded-t-2xl bg-gradient-to-r from-purple-500 via-cyan-400 to-purple-500 z-10" />
            <div className="relative rounded-2xl border border-white/10 bg-[#0D0E1F] overflow-hidden shadow-2xl shadow-purple-500/10">
              {/* Mockup header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
                <div className="flex items-center gap-3">
                  <img src="/logo.png" alt="Pagga" className="w-8 h-8 rounded-lg" />
                  <span className="font-semibold text-white text-sm">Pagga Treasury</span>
                </div>
                <div className="hidden sm:flex items-center gap-6">
                  <span className="text-sm text-gray-500">Dashboard</span>
                  <span className="text-sm text-white">Cards</span>
                  <span className="text-sm text-gray-500">Agents</span>
                </div>
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-xs font-bold text-white">
                  AJ
                </div>
              </div>

              {/* Mockup body */}
              <div className="p-6 sm:p-8">
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-white">Corporate Cards</h3>
                  <p className="text-sm text-gray-500">Manage your team's spending</p>
                </div>

                {/* Card visual */}
                <div className="flex justify-center mb-8">
                  <div className="relative w-full max-w-[420px] aspect-[1.6/1] rounded-2xl bg-gradient-to-br from-[#1a1b4b] via-[#1e2058] to-[#141538] border border-white/10 p-6 sm:p-8 flex flex-col justify-between shadow-xl shadow-purple-900/30">
                    <div className="flex items-start justify-between">
                      <div className="w-11 h-8 rounded-md bg-gradient-to-br from-yellow-300 to-yellow-600 opacity-80" />
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0D0E1F]/60 border border-white/10 text-xs">
                        <span className="w-2 h-2 rounded-full bg-green-400" />
                        <span className="text-white font-medium">Active</span>
                      </span>
                    </div>
                    <div>
                      <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-1.5">Card Number</div>
                      <div className="flex items-center gap-3 sm:gap-4 text-lg sm:text-xl font-mono text-white tracking-wider">
                        <span className="text-gray-500">• • • •</span>
                        <span className="text-gray-500">• • • •</span>
                        <span className="text-gray-500">• • • •</span>
                        <span>4242</span>
                      </div>
                    </div>
                    <div className="flex items-end justify-between">
                      <div className="flex gap-6 sm:gap-8">
                        <div>
                          <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-0.5">Expires</div>
                          <div className="text-sm font-medium text-white">12/27</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-0.5">Cardholder</div>
                          <div className="text-sm font-medium text-white">ALEX JOHNSON</div>
                        </div>
                      </div>
                      <div className="text-base font-bold text-white tracking-wide opacity-80">VISA</div>
                    </div>
                  </div>
                </div>

                {/* Card details + activity */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
                    <h4 className="font-semibold text-white text-sm mb-0.5">Card Details</h4>
                    <p className="text-xs text-gray-500 mb-4">Marketing Team · Virtual</p>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-400">Monthly Limit</span>
                        <span className="text-sm font-semibold text-white">$50,000</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-400">Current Spend</span>
                        <span className="text-sm font-semibold text-cyan-400">$32,500</span>
                      </div>
                      <div>
                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div className="h-full w-[65%] rounded-full bg-gradient-to-r from-purple-500 to-cyan-400" />
                        </div>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-xs text-gray-500">65% Used</span>
                          <span className="text-xs text-gray-500">$17,500 left</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="font-semibold text-white text-sm">Recent Activity</h4>
                      <span className="text-xs text-cyan-400 font-medium">View All</span>
                    </div>
                    <div className="space-y-4">
                      {[
                        { icon: Zap, bg: 'from-yellow-500/20 to-yellow-600/10', color: 'text-yellow-400', name: 'AWS Services', time: '2h ago', amount: '$1,249.50' },
                        { icon: Globe, bg: 'from-gray-500/20 to-gray-600/10', color: 'text-gray-300', name: 'GitHub', time: '5h ago', amount: '$299.00' },
                      ].map((tx) => (
                        <div key={tx.name} className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${tx.bg} ${tx.color} flex items-center justify-center flex-shrink-0`}>
                            <tx.icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-white">{tx.name}</div>
                            <div className="text-xs text-gray-500">{tx.time}</div>
                          </div>
                          <div className="text-sm font-semibold text-white">{tx.amount}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-3/4 h-16 bg-purple-500/20 blur-[60px] rounded-full" />
          </div>
        </div>
      </section>

      {/* ── FEATURES ──────────────────────────────────────── */}
      <section id="features" className="relative z-10 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 mb-6">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-sm text-purple-300 font-medium">Platform</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                Your AI CFO + COO. Zero back-office.
              </span>
            </h2>
            <p className="text-gray-400 text-lg">
              Pagga combines AI agents with the Coinbase x402 payment protocol to automate every financial operation on-chain.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="group relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:bg-white/[0.04] hover:border-white/[0.12] transition-all duration-300">
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br border flex items-center justify-center mb-4 ${colorMap[f.color]}`}>
                  <f.icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{f.title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── INFRASTRUCTURE ────────────────────────────────── */}
      <section className="relative z-10 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 mb-6">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-sm text-purple-300 font-medium">Infrastructure</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                Crypto-native payment rails
              </span>
            </h2>
            <p className="text-gray-400 text-lg">
              Built on Coinbase x402 protocol and Solana smart accounts — not legacy banking APIs.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Wallet, title: 'Smart Accounts', desc: 'Non-custodial programmable treasury on Solana. Spending limits, standing orders, payment intents — all on-chain.' },
              { icon: Globe, title: 'x402 Protocol', desc: 'Coinbase HTTP 402 standard. Invoices become payment URLs. Facilitator verifies USDC settlement on-chain — instant, programmable, zero reconciliation.' },
              { icon: MessageSquare, title: 'Single Chat Interface', desc: 'Talk to your CFO and COO through one conversation. They coordinate specialists and report back to you.' },
              { icon: Zap, title: 'Parallel Execution', desc: 'Multi-agent plans run steps in parallel goroutines. Compliance screens first, then everything else.' },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:bg-white/[0.04] hover:border-white/[0.12] transition-all duration-300">
                <item.icon className="w-8 h-8 text-purple-400 mb-4" />
                <h3 className="text-base font-semibold text-white mb-2">{item.title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── AGENTS ────────────────────────────────────────── */}
      <section id="agents" className="relative z-10 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 mb-6">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-sm text-purple-300 font-medium">AI Agents</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                Meet your AI executive team
              </span>
            </h2>
            <p className="text-gray-400 text-lg">
              Two executive agents report directly to you. Each coordinates specialist sub-agents that handle finance, legal, and operations in parallel.
            </p>
          </div>

          {/* CFO Section */}
          <div className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/10 border border-green-500/20 flex items-center justify-center text-lg">💰</div>
              <div>
                <h3 className="text-xl font-bold text-white">CFO Agent</h3>
                <p className="text-sm text-gray-500">Finance, Treasury & Analytics</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {cfoAgents.map((a) => (
                <div key={a.title} className="group relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:bg-white/[0.04] hover:border-green-500/20 transition-all duration-300">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/10 border border-green-500/20 flex items-center justify-center text-lg">
                      {a.emoji}
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                      Active
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-white mb-2">{a.title}</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{a.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* COO Section */}
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-indigo-500/10 border border-purple-500/20 flex items-center justify-center text-lg">📋</div>
              <div>
                <h3 className="text-xl font-bold text-white">COO Agent</h3>
                <p className="text-sm text-gray-500">Legal, Formation & Compliance</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {cooAgents.map((a) => (
                <div key={a.title} className="group relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:bg-white/[0.04] hover:border-purple-500/20 transition-all duration-300">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-purple-500/20 to-cyan-500/10 border border-purple-500/20 flex items-center justify-center text-lg">
                      {a.emoji}
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                      Active
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-white mb-2">{a.title}</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{a.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── ROADMAP ───────────────────────────────────────── */}
      <section className="relative z-10 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 mb-6">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-sm text-purple-300 font-medium">Roadmap</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                What's coming
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { phase: 'Phase 1', label: 'CFO Agent', date: 'Q1 2026', status: 'Live', statusColor: 'bg-green-500/10 text-green-400 border-green-500/20', dotColor: 'bg-purple-400', items: ['CFO Agent + x402 invoicing', 'Treasury management', 'Analytics & runway reports', 'Smart account treasury'] },
              { phase: 'Phase 2', label: 'COO Agent', date: 'Q2 2026', status: 'Building', statusColor: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20', dotColor: 'bg-purple-400', items: ['Legal Agent (SAFEs, NDAs)', 'Formation Agent (C-Corp/LLC)', 'Compliance Agent (KYC/AML)', 'Partner management'] },
              { phase: 'Phase 3', label: 'Operations', date: 'Q3 2026', status: 'Planned', statusColor: 'bg-white/5 text-gray-500 border-white/10', dotColor: 'bg-gray-600', items: ['Payroll Agent (batch USDC)', 'Corporate virtual cards', 'Standing orders & limits', 'On-chain reconciliation'] },
              { phase: 'Phase 4', label: 'Scale', date: 'Q1 2027+', status: 'Planned', statusColor: 'bg-white/5 text-gray-500 border-white/10', dotColor: 'bg-gray-600', items: ['Multi-entity support', 'Custom agent prompts', 'Accounting integrations', 'Agent marketplace'] },
            ].map((p) => (
              <div key={p.phase} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 h-full">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono text-gray-500">{p.phase}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${p.statusColor}`}>{p.status}</span>
                </div>
                <h3 className="text-base font-semibold text-white mb-1">{p.label}</h3>
                <div className="text-xs text-gray-500 mb-4">{p.date}</div>
                <div className="space-y-2">
                  {p.items.map((item) => (
                    <div key={item} className="flex items-center gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${p.dotColor}`} />
                      <span className="text-xs text-gray-400">{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────── */}
      <section id="faq" className="relative z-10 py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                Frequently asked questions
              </span>
            </h2>
            <p className="text-gray-400 text-lg">Everything you need to know about Pagga.</p>
          </div>
          <div className="space-y-3">
            {faqs.map((f) => <FaqItem key={f.q} q={f.q} a={f.a} />)}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ─────────────────────────────────────── */}
      <section className="relative z-10 py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="rounded-3xl border border-purple-500/20 bg-gradient-to-br from-purple-600/10 to-cyan-600/5 p-12 sm:p-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              <span className="bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                Ready to put your back-office on autopilot?
              </span>
            </h2>
            <p className="text-gray-400 text-lg mb-8 max-w-xl mx-auto">
              Your AI CFO + COO. One chat. From treasury to payroll in minutes, not months.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-purple-600 to-purple-500 text-white font-semibold shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/40 transition-all hover:-translate-y-0.5 text-base"
              >
                Get Early Access
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ────────────────────────────────────────── */}
      <footer className="relative z-10 border-t border-white/[0.06] bg-[#060714]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2.5 mb-4">
                <img src="/logo.png" alt="Pagga" className="w-8 h-8 rounded-lg" />
                <span className="text-lg font-bold text-white">Pagga</span>
              </div>
              <p className="text-sm text-gray-500 leading-relaxed">
                Your AI CFO + COO for crypto companies. Reporting directly to you.
              </p>
            </div>
            {[
              { heading: 'Product', links: ['CFO Agent', 'COO Agent', 'Treasury', 'x402 Protocol', 'Legal'] },
              { heading: 'Resources', links: ['Documentation', 'API Reference', 'Blog', 'Help Center'] },
              { heading: 'Company', links: ['About', 'Careers', 'Privacy', 'Terms'] },
              { heading: 'Connect', links: ['Twitter', 'Discord', 'LinkedIn', 'Email'] },
            ].map((col) => (
              <div key={col.heading}>
                <h4 className="font-semibold text-sm text-white mb-4">{col.heading}</h4>
                <ul className="space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l}>
                      <a href="#" className="text-sm text-gray-500 hover:text-gray-300 transition-colors">{l}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-white/[0.06] mt-12 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-sm text-gray-600">© 2026 Pagga. All rights reserved.</div>
            <div className="flex items-center gap-6 text-sm text-gray-600">
              <a href="#" className="hover:text-gray-400 transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-gray-400 transition-colors">Terms of Service</a>
              <a href="#" className="hover:text-gray-400 transition-colors">Cookies</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
