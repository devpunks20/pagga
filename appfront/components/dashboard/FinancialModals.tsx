'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  X, Send, ArrowLeftRight, Download, Upload, Plus, CheckCircle,
  Copy, Loader2, AlertCircle, Wallet, FileText, Clock, ExternalLink,
  Users, ScrollText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MentionInput, type MentionCategory } from '@/components/ui/MentionInput';
import { formatCurrency } from '@/lib/utils';
import { type TreasuryOverview, treasuryService } from '@/lib/api/treasury';
import { partnersService, type Partner } from '@/lib/api/partners';
import { invoicesService } from '@/lib/api/invoices';
import { contractsService } from '@/lib/api/contracts';
import type { Invoice, Contract } from '@/types/api';

// Solana System Program address — returned by backend when wallet isn't provisioned yet
const SYSTEM_PROGRAM_ADDRESS = '11111111111111111111111111111111';

// ── Shared modal shell ────────────────────────────────────────────────────────
function Modal({ title, icon: Icon, onClose, children }: {
  title: string;
  icon: React.ElementType;
  onClose: () => void;
  children: React.ReactNode;
}) {
  // ESC key handler
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-md bg-[#0B1426] border border-[#1E3A5F] rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E3A5F]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl flex items-center justify-center">
              <Icon className="w-4 h-4 text-white" />
            </div>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors text-[#64748B] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

// ── Field helpers ─────────────────────────────────────────────────────────────
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium">{label}</label>
      {children}
    </div>
  );
}

function inputClass() {
  return 'w-full bg-[#111B2E] border border-[#1E3A5F] rounded-xl px-4 py-2.5 text-[#F1F5F9] text-sm placeholder:text-[#475569] focus:outline-none focus:border-purple-500/60 transition-colors';
}

function StatusBox({ type, message }: { type: 'success' | 'error' | 'info'; message: string }) {
  const styles = {
    success: 'bg-green-500/10 border-green-500/30 text-green-400',
    error: 'bg-red-500/10 border-red-500/30 text-red-400',
    info: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
  };
  const Icon = type === 'success' ? CheckCircle : AlertCircle;
  return (
    <div className={`flex items-start gap-3 p-3 rounded-xl border ${styles[type]}`}>
      <Icon className="w-4 h-4 mt-0.5 flex-shrink-0" />
      <span className="text-sm">{message}</span>
    </div>
  );
}

// ── Send Money Modal ──────────────────────────────────────────────────────────
export function SendMoneyModal({ onClose, treasury, onSuccess, defaultAddress, defaultLabel }: {
  onClose: () => void;
  treasury?: TreasuryOverview | null;
  onSuccess?: () => void;
  /** Pre-fill recipient wallet address (e.g. when opening from a partner profile) */
  defaultAddress?: string;
  /** Display name to show in the pre-filled chip (e.g. partner's legal name) */
  defaultLabel?: string;
}) {
  const [recipient, setRecipient] = useState(defaultAddress ?? '');
  const [amount, setAmount] = useState('');
  const [token, setToken] = useState<'SOL' | 'USDC'>('USDC');
  const [description, setDescription] = useState('');
  const [partners, setPartners] = useState<Partner[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  // When defaultAddress+defaultLabel are provided, show a pinned chip without a full Partner object
  const [pinnedLabel, setPinnedLabel] = useState(defaultAddress ? (defaultLabel ?? '') : '');
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);

  // Extract the best Solana wallet address from a partner's walletAddresses map
  const getPartnerSolanaAddress = (p: Partner): string | null => {
    if (p.walletAddresses) {
      const solanaKeys = ['solana', 'sol', 'solana-devnet', 'devnet', 'solana-mainnet'];
      for (const key of solanaKeys) {
        if (p.walletAddresses[key]) return p.walletAddresses[key];
      }
      // Fall back to first value that looks like a base58 Solana address (32-44 chars)
      const found = Object.values(p.walletAddresses).find(a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a));
      if (found) return found;
    }
    // Final fallback: primaryWallet field
    if (p.primaryWallet && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(p.primaryWallet)) return p.primaryWallet;
    return null;
  };

  const allBalances = treasury?.wallets?.flatMap(w => w.balances) ?? [];
  const solBalance = allBalances.find(b => b.token === 'SOL')?.balance ?? 0;
  const usdcBalance = allBalances.find(b => b.token === 'USDC')?.balance ?? 0;
  const hasTreasury = !!treasury;

  useEffect(() => {
    partnersService.getPartners().then(setPartners).catch(() => {});
  }, []);

  // Reset amount when token changes
  useEffect(() => { setAmount(''); }, [token]);

  // Strip leading @ and filter partners; show all when just "@" is typed
  const recipientQuery = recipient.startsWith('@') ? recipient.slice(1) : recipient;
  const filteredPartners = !selectedPartner && recipientQuery.length >= 0 && recipient.startsWith('@')
    ? partners.filter(p => p.legalName.toLowerCase().includes(recipientQuery.toLowerCase()))
    : partners.filter(p =>
        !selectedPartner && recipient.length > 0 &&
        p.legalName.toLowerCase().includes(recipient.toLowerCase())
      );

  const handleSend = async () => {
    if (!recipient.trim() || !amount || parseFloat(amount) <= 0) {
      setStatus({ type: 'error', message: 'Please enter a recipient and a valid amount.' });
      return;
    }
    setIsLoading(true);
    setStatus(null);
    setTxHash(null);
    try {
      const result = await treasuryService.sendPayment({
        recipient,
        amount: parseFloat(amount),
        token,
        description: description || undefined,
      });
      setTxHash(result.tx_hash);
      setStatus({
        type: 'success',
        message: `Sent ${result.amount} ${token} to ${result.to.slice(0, 8)}...${result.to.slice(-4)}`,
      });
      onSuccess?.();
    } catch (err: any) {
      const msg = err?.response?.data?.details || err?.response?.data?.error || err?.message || 'Transfer failed.';
      setStatus({ type: 'error', message: msg });
    } finally {
      setIsLoading(false);
    }
  };

  const quickAmounts = token === 'SOL'
    ? ['0.1', '0.5', '1', '2']
    : ['10', '50', '100', '500'];

  return (
    <Modal title="Send Money" icon={Send} onClose={onClose}>
      <div className="space-y-4">
        {/* Token selector */}
        <div className="flex gap-2 p-1 bg-[#111B2E] rounded-xl border border-[#1E3A5F]">
          {(['USDC', 'SOL'] as const).map(t => (
            <button
              key={t}
              onClick={() => setToken(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                token === t
                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow'
                  : 'text-[#64748B] hover:text-[#94A3B8]'
              }`}
            >
              {t === 'USDC' ? '$ USDC' : '◎ SOL'}
            </button>
          ))}
        </div>

        {/* Balance pill — only shown when treasury data is available */}
        {hasTreasury && (
          <div className="flex items-center justify-between bg-[#111B2E] rounded-xl px-4 py-2.5 border border-[#1E3A5F]">
            <span className="text-xs text-[#64748B]">Available {token}</span>
            <span className="text-sm font-semibold text-white">
              {token === 'SOL' ? `${solBalance.toFixed(4)} SOL` : `${usdcBalance.toFixed(2)} USDC`}
            </span>
          </div>
        )}

        <Field label="Recipient">
          <div className="relative">
            {/* ── Pinned chip (pre-filled from partner profile) ── */}
            {pinnedLabel && !selectedPartner ? (
              <div className="flex items-center gap-2 bg-[#111B2E] border border-purple-500/60 rounded-xl px-4 py-2.5">
                <div className="w-6 h-6 rounded-full bg-purple-600/30 flex items-center justify-center flex-shrink-0">
                  <Users className="w-3 h-3 text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#F1F5F9] truncate">{pinnedLabel}</p>
                  {recipient ? (
                    <p className="text-xs text-[#475569] font-mono truncate">
                      {recipient.slice(0, 8)}…{recipient.slice(-4)}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-400">No wallet address on file</p>
                  )}
                </div>
                <button
                  onClick={() => { setPinnedLabel(''); setRecipient(''); }}
                  className="p-1 hover:bg-white/10 rounded-lg transition-colors text-[#475569] hover:text-white flex-shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : selectedPartner ? (
              /* ── Partner chip (selected from dropdown) ── */
              <div className="flex items-center gap-2 bg-[#111B2E] border border-purple-500/60 rounded-xl px-4 py-2.5">
                <div className="w-6 h-6 rounded-full bg-purple-600/30 flex items-center justify-center flex-shrink-0">
                  <Users className="w-3 h-3 text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#F1F5F9] truncate">{selectedPartner.legalName}</p>
                  {recipient ? (
                    <p className="text-xs text-[#475569] font-mono truncate">
                      {recipient.slice(0, 8)}…{recipient.slice(-4)}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-400">No wallet address on file</p>
                  )}
                </div>
                <button
                  onClick={() => { setSelectedPartner(null); setRecipient(''); }}
                  className="p-1 hover:bg-white/10 rounded-lg transition-colors text-[#475569] hover:text-white flex-shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <input
                className={inputClass()}
                placeholder="@partner or wallet address"
                value={recipient}
                onChange={e => {
                  setRecipient(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => { if (recipient.startsWith('@')) setShowDropdown(true); }}
                onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
              />
            )}

            {/* ── Autocomplete dropdown ── */}
            {showDropdown && filteredPartners.length > 0 && !selectedPartner && (
              <div className="absolute z-10 w-full mt-1 bg-[#111B2E] border border-[#1E3A5F] rounded-xl shadow-xl overflow-hidden">
                {filteredPartners.slice(0, 6).map(p => {
                  const addr = getPartnerSolanaAddress(p);
                  return (
                    <button
                      key={p.id}
                      className="w-full text-left px-4 py-2.5 hover:bg-white/5 transition-colors border-b border-[#1E3A5F]/50 last:border-0"
                      onMouseDown={e => e.preventDefault()} // keep input focused
                      onClick={() => {
                        setRecipient(addr ?? '');
                        setSelectedPartner(p);
                        setShowDropdown(false);
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-medium text-[#F1F5F9]">{p.legalName}</span>
                          {p.primaryContactEmail && (
                            <div className="text-xs text-[#475569] truncate">{p.primaryContactEmail}</div>
                          )}
                        </div>
                        {addr ? (
                          <span className="text-xs text-purple-300 font-mono flex-shrink-0">
                            {addr.slice(0, 6)}…{addr.slice(-4)}
                          </span>
                        ) : (
                          <span className="text-xs text-amber-400 flex-shrink-0">No wallet</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Warning: partner selected but has no wallet address */}
          {selectedPartner && !recipient && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <AlertCircle className="w-3 h-3 text-amber-400 flex-shrink-0" />
              <p className="text-xs text-amber-400">
                {selectedPartner.legalName} has no Solana wallet on file — add one in the Partners page.
              </p>
            </div>
          )}
        </Field>

        <Field label={`Amount (${token})`}>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#64748B] text-sm">
              {token === 'USDC' ? '$' : '◎'}
            </span>
            <input
              className={`${inputClass()} pl-8`}
              placeholder="0.00"
              type="number"
              min="0"
              step={token === 'SOL' ? '0.001' : '0.01'}
              value={amount}
              onChange={e => setAmount(e.target.value)}
            />
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-purple-400 hover:text-purple-300"
              onClick={() => {
                const max = token === 'SOL'
                  ? Math.max(0, solBalance - 0.01).toFixed(4)
                  : usdcBalance.toFixed(2);
                setAmount(hasTreasury ? max : '');
              }}
            >
              MAX
            </button>
          </div>
        </Field>

        {/* Quick amounts */}
        <div className="flex gap-2">
          {quickAmounts.map(v => (
            <button
              key={v}
              className="flex-1 py-1.5 text-xs border border-[#1E3A5F] rounded-lg text-[#94A3B8] hover:border-purple-500/60 hover:text-white transition-colors"
              onClick={() => setAmount(v)}
            >
              {token === 'USDC' ? `$${v}` : `${v} SOL`}
            </button>
          ))}
        </div>

        <Field label="Description (optional)">
          <input
            className={inputClass()}
            placeholder="e.g. Q1 services payment"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </Field>

        {status && <StatusBox type={status.type} message={status.message} />}

        {/* Explorer link after success (only for real on-chain tx signatures) */}
        {txHash && (
          /^[0-9a-f]{64}$/i.test(txHash) ? (
            <span className="flex items-center gap-2 text-xs text-green-400/80">
              <CheckCircle className="w-3 h-3" />
              Transaction recorded (demo mode)
            </span>
          ) : (
            <a
              href={`https://explorer.solana.com/tx/${txHash}?cluster=devnet`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-xs text-purple-400 hover:text-purple-300 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              View on Solana Explorer
            </a>
          )
        )}

        <div className="flex gap-3 pt-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
          <button
            className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl py-2 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            onClick={handleSend}
            disabled={isLoading || !recipient || !amount}
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {isLoading ? 'Sending...' : `Send ${token}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ── Transfer Modal ────────────────────────────────────────────────────────────
// Redesigned as a real on-chain transfer to an external wallet address
export function TransferModal({ onClose, treasury, onSuccess }: {
  onClose: () => void;
  treasury: TreasuryOverview | null;
  onSuccess?: () => void;
}) {
  const allBalances = treasury?.wallets?.flatMap(w => w.balances) ?? [];
  const solBalance = allBalances.find(b => b.token === 'SOL')?.balance ?? 0;
  const usdcBalance = allBalances.find(b => b.token === 'USDC')?.balance ?? 0;

  const [token, setToken] = useState<'SOL' | 'USDC'>('USDC');
  const [toAddress, setToAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);

  const activeBalance = token === 'SOL' ? solBalance : usdcBalance;

  // Partner @-mention for destination address
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [showAddrDropdown, setShowAddrDropdown] = useState(false);

  const getPartnerSolanaAddress = (p: Partner): string | null => {
    if (p.walletAddresses) {
      const solanaKeys = ['solana', 'sol', 'solana-devnet', 'devnet', 'solana-mainnet'];
      for (const key of solanaKeys) {
        if (p.walletAddresses[key]) return p.walletAddresses[key];
      }
      const found = Object.values(p.walletAddresses).find(a => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a));
      if (found) return found;
    }
    if (p.primaryWallet && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(p.primaryWallet)) return p.primaryWallet;
    return null;
  };

  // Fetch partners, invoices, and contracts for @-mention tagging
  const [partners, setPartners] = useState<Partner[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);

  const addrQuery = toAddress.startsWith('@') ? toAddress.slice(1) : '';
  const filteredAddrPartners = !selectedPartner && toAddress.startsWith('@')
    ? partners.filter(p => p.legalName.toLowerCase().includes(addrQuery.toLowerCase()))
    : [];

  useEffect(() => {
    Promise.all([
      partnersService.getPartners().catch(() => [] as Partner[]),
      invoicesService.getInvoices().catch(() => [] as Invoice[]),
      contractsService.getContracts().catch(() => [] as Contract[]),
    ]).then(([p, i, c]) => {
      setPartners(p);
      setInvoices(i);
      setContracts(c);
    });
  }, []);

  const mentionCategories: MentionCategory[] = useMemo(() => [
    {
      type: 'partner' as const,
      label: 'Partners',
      icon: Users,
      items: partners.map(p => ({
        id: p.externalId,
        type: 'partner' as const,
        label: p.legalName,
        subtitle: p.industry || undefined,
        insertText: `@${p.legalName.replace(/\s+/g, '_')}`,
      })),
    },
    {
      type: 'invoice' as const,
      label: 'Invoices',
      icon: FileText,
      items: invoices.map(inv => ({
        id: inv.externalId,
        type: 'invoice' as const,
        label: inv.invoiceNumber,
        subtitle: `${inv.customerName} – ${formatCurrency(inv.amount)}`,
        insertText: `@${inv.invoiceNumber}`,
      })),
    },
    {
      type: 'agreement' as const,
      label: 'Agreements',
      icon: ScrollText,
      items: contracts.map(c => ({
        id: c.externalId,
        type: 'agreement' as const,
        label: c.contractKey || c.externalId,
        subtitle: c.status,
        insertText: `@${(c.contractKey || c.externalId).replace(/\s+/g, '_')}`,
      })),
    },
  ], [partners, invoices, contracts]);

  // Reset amount when token changes
  useEffect(() => { setAmount(''); }, [token]);

  const handleTransfer = async () => {
    if (!toAddress.trim()) {
      setStatus({ type: 'error', message: 'Enter a destination wallet address.' });
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      setStatus({ type: 'error', message: 'Enter a valid amount.' });
      return;
    }
    if (parseFloat(amount) > activeBalance) {
      setStatus({ type: 'error', message: `Insufficient ${token} balance.` });
      return;
    }
    setIsLoading(true);
    setStatus(null);
    setTxHash(null);
    try {
      const result = await treasuryService.sendPayment({
        recipient: toAddress,
        amount: parseFloat(amount),
        token,
        description: memo || undefined,
      });
      setTxHash(result.tx_hash);
      setStatus({
        type: 'success',
        message: `Transferred ${result.amount} ${token} to ${result.to.slice(0, 8)}...${result.to.slice(-4)}`,
      });
      onSuccess?.();
    } catch (err: any) {
      const msg = err?.response?.data?.details || err?.response?.data?.error || err?.message || 'Transfer failed.';
      setStatus({ type: 'error', message: msg });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal title="Transfer Funds" icon={ArrowLeftRight} onClose={onClose}>
      <div className="space-y-4">
        {/* Token selector */}
        <div className="flex gap-2 p-1 bg-[#111B2E] rounded-xl border border-[#1E3A5F]">
          {(['USDC', 'SOL'] as const).map(t => (
            <button
              key={t}
              onClick={() => setToken(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                token === t
                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow'
                  : 'text-[#64748B] hover:text-[#94A3B8]'
              }`}
            >
              {t === 'USDC' ? '$ USDC' : '◎ SOL'}
            </button>
          ))}
        </div>

        {/* Balance */}
        <div className="flex items-center justify-between bg-[#111B2E] rounded-xl px-4 py-2.5 border border-[#1E3A5F]">
          <span className="text-xs text-[#64748B]">Treasury {token} balance</span>
          <span className="text-sm font-semibold text-white">
            {token === 'SOL' ? `${solBalance.toFixed(4)} SOL` : `${usdcBalance.toFixed(2)} USDC`}
          </span>
        </div>

        <Field label="Destination wallet address">
          <div className="relative">
            {selectedPartner ? (
              /* ── Partner chip ── */
              <div className="flex items-center gap-2 bg-[#111B2E] border border-purple-500/60 rounded-xl px-4 py-2.5">
                <div className="w-6 h-6 rounded-full bg-purple-600/30 flex items-center justify-center flex-shrink-0">
                  <Users className="w-3 h-3 text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#F1F5F9] truncate">{selectedPartner.legalName}</p>
                  {toAddress ? (
                    <p className="text-xs text-[#475569] font-mono truncate">
                      {toAddress.slice(0, 8)}…{toAddress.slice(-4)}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-400">No wallet address on file</p>
                  )}
                </div>
                <button
                  onClick={() => { setSelectedPartner(null); setToAddress(''); }}
                  className="p-1 hover:bg-white/10 rounded-lg transition-colors text-[#475569] hover:text-white flex-shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <input
                className={inputClass()}
                placeholder="@partner or wallet address (base58)"
                value={toAddress}
                onChange={e => { setToAddress(e.target.value); setShowAddrDropdown(true); }}
                onFocus={() => { if (toAddress.startsWith('@')) setShowAddrDropdown(true); }}
                onBlur={() => setTimeout(() => setShowAddrDropdown(false), 150)}
              />
            )}

            {/* ── Autocomplete dropdown ── */}
            {showAddrDropdown && filteredAddrPartners.length > 0 && !selectedPartner && (
              <div className="absolute z-10 w-full mt-1 bg-[#111B2E] border border-[#1E3A5F] rounded-xl shadow-xl overflow-hidden">
                {filteredAddrPartners.slice(0, 6).map(p => {
                  const addr = getPartnerSolanaAddress(p);
                  return (
                    <button
                      key={p.id}
                      className="w-full text-left px-4 py-2.5 hover:bg-white/5 transition-colors border-b border-[#1E3A5F]/50 last:border-0"
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => {
                        setToAddress(addr ?? '');
                        setSelectedPartner(p);
                        setShowAddrDropdown(false);
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-medium text-[#F1F5F9]">{p.legalName}</span>
                          {p.industry && (
                            <span className="text-xs text-[#64748B] ml-2">{p.industry}</span>
                          )}
                        </div>
                        {addr ? (
                          <span className="text-xs text-[#475569] font-mono flex-shrink-0">
                            {addr.slice(0, 6)}…{addr.slice(-4)}
                          </span>
                        ) : (
                          <span className="text-xs text-amber-400 flex-shrink-0">No wallet</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Warning: partner selected but has no wallet address */}
          {selectedPartner && !toAddress && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <AlertCircle className="w-3 h-3 text-amber-400 flex-shrink-0" />
              <p className="text-xs text-amber-400">
                {selectedPartner.legalName} has no Solana wallet on file — add one in the Partners page.
              </p>
            </div>
          )}
        </Field>

        <Field label={`Amount (${token})`}>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#64748B] text-sm">
              {token === 'USDC' ? '$' : '◎'}
            </span>
            <input
              className={`${inputClass()} pl-8`}
              placeholder="0.00"
              type="number"
              min="0"
              step={token === 'SOL' ? '0.001' : '0.01'}
              value={amount}
              onChange={e => setAmount(e.target.value)}
            />
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-purple-400 hover:text-purple-300"
              onClick={() => {
                const max = token === 'SOL'
                  ? Math.max(0, solBalance - 0.001).toFixed(4)
                  : usdcBalance.toFixed(2);
                setAmount(max);
              }}
            >
              MAX
            </button>
          </div>
        </Field>

        <Field label="Memo (optional) — type @ to tag">
          <MentionInput
            className={inputClass()}
            placeholder="e.g. Payroll Q1 — type @ to tag"
            value={memo}
            onChange={setMemo}
            categories={mentionCategories}
          />
        </Field>

        {status && <StatusBox type={status.type} message={status.message} />}

        {txHash && (
          /^[0-9a-f]{64}$/i.test(txHash) ? (
            <span className="flex items-center gap-2 text-xs text-green-400/80">
              <CheckCircle className="w-3 h-3" />
              Transaction recorded (demo mode)
            </span>
          ) : (
            <a
              href={`https://explorer.solana.com/tx/${txHash}?cluster=devnet`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-xs text-purple-400 hover:text-purple-300 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              View on Solana Explorer
            </a>
          )
        )}

        <div className="flex gap-3 pt-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
          <button
            className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl py-2 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
            onClick={handleTransfer}
            disabled={isLoading || !toAddress || !amount}
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowLeftRight className="w-4 h-4" />}
            {isLoading ? 'Transferring...' : `Transfer ${token}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ── Deposit Modal ─────────────────────────────────────────────────────────────
export function DepositModal({ onClose, treasury, onSeed }: {
  onClose: () => void;
  treasury: TreasuryOverview | null;
  onSeed: () => Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const [isAirdropping, setIsAirdropping] = useState(false);
  const [airdropMsg, setAirdropMsg] = useState<string | null>(null);

  const wallet = treasury?.wallets?.[0];
  const address = wallet?.address ?? '';
  // Treat the all-1s system program address or 0x addresses as "no real wallet"
  const hasValidWallet = !!address && address !== SYSTEM_PROGRAM_ADDRESS && !address.startsWith('0x');

  // Auto-seed on open when wallet is missing or invalid
  useEffect(() => {
    if (!hasValidWallet) {
      setIsAirdropping(true);
      onSeed()
        .then(() => setAirdropMsg('Wallet created and funded! Refreshing...'))
        .catch(() => setAirdropMsg('Auto-seed failed. Try the button below.'))
        .finally(() => setIsAirdropping(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyAddress = () => {
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAirdrop = async () => {
    setIsAirdropping(true);
    setAirdropMsg(null);
    try {
      await onSeed();
      setAirdropMsg('Airdrop complete! SOL and USDC added to your devnet wallet.');
    } catch {
      setAirdropMsg('Airdrop failed. Please try again.');
    } finally {
      setIsAirdropping(false);
    }
  };

  return (
    <Modal title="Deposit" icon={Download} onClose={onClose}>
      <div className="space-y-5">
        {/* Network badge */}
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-xs text-[#64748B]">Solana Devnet · USDC &amp; SOL accepted</span>
        </div>

        {hasValidWallet ? (
          <>
            {/* Wallet address display */}
            <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4">
              <p className="text-xs text-[#64748B] mb-2">Your treasury wallet address</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono text-[#F1F5F9] break-all">{address}</code>
                <button
                  onClick={copyAddress}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors flex-shrink-0"
                  title="Copy address"
                >
                  {copied ? <CheckCircle className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-[#64748B]" />}
                </button>
              </div>
            </div>

            {/* Balances */}
            <div className="grid grid-cols-2 gap-3">
              {wallet!.balances.map(b => (
                <div key={b.token} className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-3 text-center">
                  <p className="text-xs text-[#64748B] mb-1">{b.token}</p>
                  <p className="text-lg font-bold text-white">{b.balance.toFixed(b.token === 'SOL' ? 4 : 2)}</p>
                  <p className="text-xs text-[#64748B]">{formatCurrency(b.usd)}</p>
                </div>
              ))}
            </div>

            <div className="border-t border-[#1E3A5F] pt-4 space-y-3">
              <p className="text-xs text-[#64748B] text-center">
                Send USDC or SOL to the address above, or use devnet airdrop:
              </p>
              <button
                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl py-2.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
                onClick={handleAirdrop}
                disabled={isAirdropping}
              >
                {isAirdropping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
                {isAirdropping ? 'Airdropping...' : 'Airdrop Devnet SOL + USDC'}
              </button>
              {airdropMsg && (
                <StatusBox
                  type={airdropMsg.includes('complete') ? 'success' : 'error'}
                  message={airdropMsg}
                />
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-6 space-y-4">
            <Wallet className="w-12 h-12 text-[#475569] mx-auto" />
            <p className="text-sm text-[#64748B]">No wallet created yet. Seed the devnet to get started.</p>
            <button
              className="bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl px-6 py-2.5 text-sm font-semibold flex items-center gap-2 mx-auto disabled:opacity-50 transition-all"
              onClick={handleAirdrop}
              disabled={isAirdropping}
            >
              {isAirdropping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
              {isAirdropping ? 'Creating wallet...' : 'Seed Devnet Wallet'}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ── Request Modal ─────────────────────────────────────────────────────────────
export function RequestModal({ onClose, defaultPartner }: {
  onClose: () => void;
  /** Pre-fill "Request from" field with partner name (e.g. when opening from partner profile) */
  defaultPartner?: string;
}) {
  const [from, setFrom] = useState(defaultPartner || '');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [generated, setGenerated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [invoiceNumber, setInvoiceNumber] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!from.trim() || !amount || parseFloat(amount) <= 0) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await treasuryService.requestPayment({
        from,
        amount: parseFloat(amount),
        description: description || undefined,
        due_date: dueDate ? new Date(dueDate).toISOString() : undefined,
      });
      setGenerated(result.payment_link);
      setInvoiceNumber(result.invoice_number);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to create payment request.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const copyLink = () => {
    if (!generated) return;
    navigator.clipboard.writeText(generated);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal title="Request Payment" icon={Upload} onClose={onClose}>
      <div className="space-y-4">
        {!generated ? (
          <>
            <Field label="Request from">
              <input
                className={inputClass()}
                placeholder="Partner name or email"
                value={from}
                onChange={e => setFrom(e.target.value)}
              />
            </Field>

            <Field label="Amount (USDC)">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#64748B] text-sm">$</span>
                <input
                  className={`${inputClass()} pl-8`}
                  placeholder="0.00"
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                />
              </div>
            </Field>

            <Field label="Description">
              <input
                className={inputClass()}
                placeholder="e.g. Invoice #INV-001"
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </Field>

            <Field label="Due date (optional)">
              <input
                className={inputClass()}
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                style={{ colorScheme: 'dark' }}
              />
            </Field>

            {error && <StatusBox type="error" message={error} />}

            <div className="flex gap-3 pt-2">
              <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
              <button
                className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl py-2 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
                onClick={handleGenerate}
                disabled={isLoading || !from || !amount}
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {isLoading ? 'Generating...' : 'Generate Link'}
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <StatusBox type="success" message={`Invoice ${invoiceNumber || ''} created — $${parseFloat(amount).toFixed(2)} USDC payment request sent!`} />

            <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4 space-y-2">
              <p className="text-xs text-[#64748B]">Payment link</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono text-[#94A3B8] break-all">{generated}</code>
                <button
                  onClick={copyLink}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors flex-shrink-0"
                >
                  {copied ? <CheckCircle className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-[#64748B]" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-3">
                <p className="text-xs text-[#64748B]">From</p>
                <p className="text-sm font-semibold text-white truncate">{from}</p>
              </div>
              <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-3">
                <p className="text-xs text-[#64748B]">Amount</p>
                <p className="text-sm font-semibold text-green-400">${parseFloat(amount).toFixed(2)}</p>
              </div>
              <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-3">
                <p className="text-xs text-[#64748B]">Token</p>
                <p className="text-sm font-semibold text-white">USDC</p>
              </div>
            </div>

            {dueDate && (
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <Clock className="w-3 h-3" />
                Due: {new Date(dueDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
              </div>
            )}

            <Button variant="secondary" className="w-full" onClick={onClose}>Done</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ── New Invoice Modal ─────────────────────────────────────────────────────────
const INVOICE_CATEGORIES = ['Services', 'Software', 'Consulting', 'Legal', 'Marketing', 'Other'];

export function NewInvoiceModal({ onClose }: { onClose: () => void }) {
  const [client, setClient] = useState('');
  const [items, setItems] = useState([{ desc: '', qty: '1', rate: '' }]);
  const [dueDate, setDueDate] = useState('');
  const [category, setCategory] = useState('Services');
  const [created, setCreated] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const total = items.reduce((sum, item) => {
    const qty = parseFloat(item.qty) || 0;
    const rate = parseFloat(item.rate) || 0;
    return sum + qty * rate;
  }, 0);

  const addItem = () => setItems(prev => [...prev, { desc: '', qty: '1', rate: '' }]);

  const updateItem = (i: number, field: string, val: string) => {
    setItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: val } : item));
  };

  const removeItem = (i: number) => {
    if (items.length > 1) setItems(prev => prev.filter((_, idx) => idx !== i));
  };

  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!client.trim() || total <= 0) return;
    setIsLoading(true);
    setInvoiceError(null);
    try {
      const invoice = await invoicesService.createInvoice({
        customerName: client,
        amount: total,
        currency: 'USDC',
        dueDate: dueDate ? new Date(dueDate).toISOString() : new Date(Date.now() + 30 * 86400000).toISOString(),
        items: items.map(item => ({
          description: item.desc,
          quantity: parseFloat(item.qty) || 1,
          unit_price: parseFloat(item.rate) || 0,
          amount: (parseFloat(item.qty) || 1) * (parseFloat(item.rate) || 0),
        })),
        notes: '',
      });
      setCreated(invoice.invoiceNumber || invoice.externalId);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to create invoice.';
      setInvoiceError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal title="New Invoice" icon={FileText} onClose={onClose}>
      <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
        {!created ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Client name">
                <input
                  className={inputClass()}
                  placeholder="Company or person"
                  value={client}
                  onChange={e => setClient(e.target.value)}
                />
              </Field>
              <Field label="Category">
                <select className={inputClass()} value={category} onChange={e => setCategory(e.target.value)}>
                  {INVOICE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>
            </div>

            {/* Line items */}
            <div className="space-y-2">
              <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium">Line Items</label>
              {items.map((item, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input
                    className={`${inputClass()} flex-[3]`}
                    placeholder="Description"
                    value={item.desc}
                    onChange={e => updateItem(i, 'desc', e.target.value)}
                  />
                  <input
                    className={`${inputClass()} w-16`}
                    placeholder="Qty"
                    type="number"
                    min="1"
                    value={item.qty}
                    onChange={e => updateItem(i, 'qty', e.target.value)}
                  />
                  <input
                    className={`${inputClass()} w-24`}
                    placeholder="Rate $"
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.rate}
                    onChange={e => updateItem(i, 'rate', e.target.value)}
                  />
                  <button
                    className="text-[#475569] hover:text-red-400 transition-colors p-1"
                    onClick={() => removeItem(i)}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button
                className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1 transition-colors"
                onClick={addItem}
              >
                <Plus className="w-3 h-3" /> Add item
              </button>
            </div>

            {/* Total */}
            <div className="flex justify-between items-center bg-[#111B2E] border border-[#1E3A5F] rounded-xl px-4 py-3">
              <span className="text-sm text-[#64748B]">Total</span>
              <span className="text-lg font-bold text-white">${total.toFixed(2)} USDC</span>
            </div>

            <Field label="Due date">
              <input
                className={inputClass()}
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                style={{ colorScheme: 'dark' }}
              />
            </Field>

            {invoiceError && <StatusBox type="error" message={invoiceError} />}

            <div className="flex gap-3 pt-1">
              <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
              <button
                className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl py-2 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
                onClick={handleCreate}
                disabled={isLoading || !client || total <= 0}
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                {isLoading ? 'Creating...' : 'Create Invoice'}
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <StatusBox type="success" message={`Invoice ${created} created for ${client}`} />

            <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-xs text-[#64748B]">Invoice #</span>
                <span className="text-sm font-mono text-white">{created}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[#64748B]">Client</span>
                <span className="text-sm text-white">{client}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[#64748B]">Amount</span>
                <span className="text-sm font-bold text-green-400">${total.toFixed(2)} USDC</span>
              </div>
              {dueDate && (
                <div className="flex justify-between">
                  <span className="text-xs text-[#64748B]">Due</span>
                  <span className="text-sm text-white">{new Date(dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-xs text-[#64748B]">Status</span>
                <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Pending</Badge>
              </div>
            </div>

            <Button variant="secondary" className="w-full" onClick={onClose}>Done</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ── Accounts Panel (simulated) ────────────────────────────────────────────────
interface SimAccount {
  id: string;
  name: string;
  type: string;
  currency: string;
  balance: number;
  color: string;
  icon: string;
  lastActivity: string;
}

export function AccountsPanel({ treasury }: { treasury: TreasuryOverview | null }) {
  const usdcBal = treasury?.wallets?.flatMap(w => w.balances).find(b => b.token === 'USDC')?.balance ?? 0;
  const solBal = treasury?.wallets?.flatMap(w => w.balances).find(b => b.token === 'SOL')?.balance ?? 0;

  const accounts: SimAccount[] = [
    { id: '1', name: 'Treasury Account', type: 'Crypto', currency: 'USDC', balance: usdcBal, color: '#9945FF', icon: '🏦', lastActivity: '2m ago' },
    { id: '2', name: 'Operations', type: 'Simulated', currency: 'USDC', balance: 12_400, color: '#14F195', icon: '⚙️', lastActivity: '1h ago' },
    { id: '3', name: 'Payroll Reserve', type: 'Simulated', currency: 'USDC', balance: 8_200, color: '#00C2FF', icon: '💰', lastActivity: '3h ago' },
    { id: '4', name: 'SOL Wallet', type: 'On-chain', currency: 'SOL', balance: solBal, color: '#FB7C58', icon: '◎', lastActivity: 'Live' },
  ];

  const totalUSD = usdcBal + 12_400 + 8_200 + solBal * 100;

  return (
    <div className="space-y-3">
      {/* Total */}
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-[#64748B] uppercase tracking-wide">Total across accounts</span>
        <span className="text-sm font-bold text-white">{formatCurrency(totalUSD)}</span>
      </div>

      {accounts.map(acc => (
        <div
          key={acc.id}
          className="flex items-center gap-3 p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-all cursor-pointer group"
          style={{ borderLeft: `3px solid ${acc.color}` }}
        >
          <span className="text-xl">{acc.icon}</span>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-[#F1F5F9] group-hover:text-white">{acc.name}</div>
            <div className="text-xs text-[#475569]">{acc.type} · {acc.lastActivity}</div>
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold text-white">
              {acc.balance.toFixed(acc.currency === 'SOL' ? 4 : 2)} {acc.currency}
            </div>
            <div className="text-xs text-[#475569]">
              {acc.currency === 'USDC' ? formatCurrency(acc.balance) : formatCurrency(acc.balance * 100)}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Virtual Cards Panel (simulated) ──────────────────────────────────────────
interface VirtualCard {
  id: string;
  name: string;
  holder: string;
  last4: string;
  limit: number;
  spent: number;
  status: 'active' | 'frozen';
  color: string;
}

export function VirtualCardsPanel() {
  const [cards, setCards] = useState<VirtualCard[]>([
    { id: '1', name: 'Marketing', holder: 'Eugene K.', last4: '9012', limit: 10_000, spent: 5_430, status: 'active', color: 'from-purple-600 to-pink-600' },
    { id: '2', name: 'Engineering', holder: 'Dev Team', last4: '4521', limit: 5_000, spent: 1_200, status: 'active', color: 'from-blue-600 to-cyan-600' },
    { id: '3', name: 'Travel', holder: 'Eugene K.', last4: '7733', limit: 3_000, spent: 0, status: 'frozen', color: 'from-gray-600 to-gray-700' },
  ]);

  const toggleFreeze = (id: string) => {
    setCards(prev => prev.map(c => c.id === id ? { ...c, status: c.status === 'active' ? 'frozen' : 'active' } : c));
  };

  return (
    <div className="space-y-3">
      {cards.map(card => {
        const pct = (card.spent / card.limit) * 100;
        return (
          <div key={card.id} className={`rounded-xl border overflow-hidden ${card.status === 'frozen' ? 'border-[#1E3A5F] opacity-70' : 'border-[#1E3A5F]'}`}>
            <div className={`bg-gradient-to-r ${card.color} px-4 py-3 flex items-center justify-between`}>
              <div>
                <div className="text-sm font-semibold text-white">{card.name}</div>
                <div className="text-xs text-white/70">{card.holder} · ···· {card.last4}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={card.status === 'active' ? 'bg-white/20 text-white border-white/30' : 'bg-black/30 text-white/60 border-white/10'}>
                  {card.status}
                </Badge>
              </div>
            </div>
            <div className="bg-[#111B2E] px-4 py-3 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-[#64748B]">Spent</span>
                <span className="text-white font-medium">${card.spent.toLocaleString()} / ${card.limit.toLocaleString()}</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-1.5">
                <div
                  className={`h-1.5 rounded-full bg-gradient-to-r ${card.color}`}
                  style={{ width: `${Math.min(pct, 100)}%` }}
                />
              </div>
              <div className="flex justify-between items-center pt-1">
                <span className="text-xs text-[#475569]">{(100 - pct).toFixed(0)}% remaining</span>
                <button
                  className="text-xs text-[#64748B] hover:text-white transition-colors"
                  onClick={() => toggleFreeze(card.id)}
                >
                  {card.status === 'active' ? '❄ Freeze' : '▶ Unfreeze'}
                </button>
              </div>
            </div>
          </div>
        );
      })}
      <button className="w-full py-2.5 border border-dashed border-[#1E3A5F] rounded-xl text-xs text-[#475569] hover:border-purple-500/40 hover:text-[#94A3B8] transition-all flex items-center justify-center gap-2">
        <Plus className="w-3 h-3" /> Issue new virtual card
      </button>
    </div>
  );
}
