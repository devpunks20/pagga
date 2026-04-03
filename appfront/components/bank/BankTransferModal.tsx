'use client';

import { useState, useEffect } from 'react';
import { X, Send, Loader2, AlertCircle, CheckCircle, Plus, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { wirexService } from '@/lib/api/wirex';
import type { WirexRecipient, WirexBankAccount, BankTransferEstimate } from '@/lib/types/wirex';

type Step = 'recipient' | 'amount' | 'confirm' | 'success';

interface BankTransferModalProps {
  accounts: WirexBankAccount[];
  onClose: () => void;
  onSuccess: () => void;
}

export function BankTransferModal({ accounts, onClose, onSuccess }: BankTransferModalProps) {
  const [step, setStep] = useState<Step>('recipient');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recipients, setRecipients] = useState<WirexRecipient[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<WirexRecipient | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<WirexBankAccount | null>(accounts[0] ?? null);

  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [estimate, setEstimate] = useState<BankTransferEstimate | null>(null);

  // New recipient form
  const [showNewRecipient, setShowNewRecipient] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIban, setNewIban] = useState('');

  useEffect(() => {
    wirexService.getRecipients().then(r => setRecipients(r.recipients)).catch(() => {});
  }, []);

  const handleCreateRecipient = async () => {
    if (!newName.trim() || !newIban.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const { recipient: r } = await wirexService.createRecipient({ name: newName.trim(), iban: newIban.trim() });
      setRecipients(prev => [...prev, r]);
      setSelectedRecipient(r);
      setShowNewRecipient(false);
      setNewName('');
      setNewIban('');
    } catch (err: any) {
      setError(err?.message || 'Failed to create recipient');
    } finally {
      setLoading(false);
    }
  };

  const handleEstimate = async () => {
    if (!selectedRecipient || !amount || !selectedAccount) return;
    setLoading(true);
    setError(null);
    try {
      const est = await wirexService.estimateBankTransfer({
        recipientId: selectedRecipient.id,
        amount,
        currency: selectedAccount.currency,
        reference,
      });
      setEstimate(est);
      setStep('confirm');
    } catch (err: any) {
      setError(err?.message || 'Failed to estimate transfer');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (!selectedRecipient || !amount || !selectedAccount) return;
    setLoading(true);
    setError(null);
    try {
      await wirexService.initiateBankTransfer({
        recipientId: selectedRecipient.id,
        amount,
        currency: selectedAccount.currency,
        reference,
      });
      setStep('success');
    } catch (err: any) {
      setError(err?.message || 'Transfer failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#0F2744] border border-[#1E3A5F] rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-[#1E3A5F]">
          <h2 className="text-lg font-semibold text-white">Bank Transfer</h2>
          <button onClick={onClose} className="text-[#64748B] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* ── Step: Recipient ── */}
          {step === 'recipient' && (
            <div className="space-y-4">
              <p className="text-sm text-[#94A3B8]">Select who you're sending money to.</p>

              {recipients.length > 0 && (
                <div className="space-y-2">
                  {recipients.map(r => (
                    <button
                      key={r.id}
                      onClick={() => setSelectedRecipient(r)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        selectedRecipient?.id === r.id
                          ? 'border-purple-500 bg-purple-500/10'
                          : 'border-[#1E3A5F] hover:border-[#2A4A7F]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium text-white">{r.name}</p>
                        {r.iban && <p className="text-xs text-[#64748B] mt-0.5">{r.iban}</p>}
                      </div>
                      {selectedRecipient?.id === r.id && (
                        <CheckCircle className="w-4 h-4 text-purple-400" />
                      )}
                    </button>
                  ))}
                </div>
              )}

              {showNewRecipient ? (
                <div className="space-y-3 p-3 bg-[#1E3A5F]/50 rounded-xl">
                  <input
                    className="w-full bg-[#1E3A5F] border border-[#2A4A7F] rounded-lg px-3 py-2 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-purple-500"
                    placeholder="Recipient name"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                  />
                  <input
                    className="w-full bg-[#1E3A5F] border border-[#2A4A7F] rounded-lg px-3 py-2 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-purple-500"
                    placeholder="IBAN"
                    value={newIban}
                    onChange={e => setNewIban(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex-1"
                      onClick={() => setShowNewRecipient(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      onClick={handleCreateRecipient}
                      disabled={loading || !newName.trim() || !newIban.trim()}
                    >
                      {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowNewRecipient(true)}
                  className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-[#1E3A5F] text-sm text-[#64748B] hover:border-purple-500 hover:text-purple-400 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  Add new recipient
                </button>
              )}

              <Button
                variant="primary"
                className="w-full gap-2"
                disabled={!selectedRecipient}
                onClick={() => setStep('amount')}
              >
                Continue <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}

          {/* ── Step: Amount ── */}
          {step === 'amount' && (
            <div className="space-y-4">
              <div className="p-3 bg-[#1E3A5F]/40 rounded-xl">
                <p className="text-xs text-[#64748B]">Sending to</p>
                <p className="text-sm font-medium text-white mt-0.5">{selectedRecipient?.name}</p>
                {selectedRecipient?.iban && (
                  <p className="text-xs text-[#64748B]">{selectedRecipient.iban}</p>
                )}
              </div>

              {accounts.length > 1 && (
                <div>
                  <label className="text-xs text-[#64748B] mb-1.5 block">From account</label>
                  <select
                    className="w-full bg-[#1E3A5F] border border-[#2A4A7F] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
                    value={selectedAccount?.id}
                    onChange={e => setSelectedAccount(accounts.find(a => a.id === e.target.value) ?? null)}
                  >
                    {accounts.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.type.toUpperCase()} — {a.currency} {a.iban || a.accountNumber || ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs text-[#64748B] mb-1.5 block">Amount</label>
                <div className="flex gap-2">
                  <div className="bg-[#1E3A5F] border border-[#2A4A7F] rounded-xl px-3 py-2.5 text-sm text-[#94A3B8] min-w-[60px] flex items-center">
                    {selectedAccount?.currency || 'EUR'}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    className="flex-1 bg-[#1E3A5F] border border-[#2A4A7F] rounded-xl px-3 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-[#64748B] mb-1.5 block">Reference (optional)</label>
                <input
                  type="text"
                  placeholder="Invoice #123"
                  value={reference}
                  onChange={e => setReference(e.target.value)}
                  className="w-full bg-[#1E3A5F] border border-[#2A4A7F] rounded-xl px-3 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="flex gap-2">
                <Button variant="ghost" className="flex-1" onClick={() => setStep('recipient')}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  className="flex-1 gap-2"
                  disabled={loading || !amount || parseFloat(amount) <= 0}
                  onClick={handleEstimate}
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Review Transfer'}
                </Button>
              </div>
            </div>
          )}

          {/* ── Step: Confirm ── */}
          {step === 'confirm' && estimate && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm py-2 border-b border-[#1E3A5F]">
                  <span className="text-[#64748B]">Recipient</span>
                  <span className="text-white font-medium">{selectedRecipient?.name}</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b border-[#1E3A5F]">
                  <span className="text-[#64748B]">Amount</span>
                  <span className="text-white font-medium">{amount} {selectedAccount?.currency}</span>
                </div>
                <div className="flex justify-between text-sm py-2 border-b border-[#1E3A5F]">
                  <span className="text-[#64748B]">Fee</span>
                  <span className="text-white">{estimate.fee} {estimate.currency}</span>
                </div>
                {reference && (
                  <div className="flex justify-between text-sm py-2 border-b border-[#1E3A5F]">
                    <span className="text-[#64748B]">Reference</span>
                    <span className="text-white">{reference}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm py-2">
                  <span className="text-[#64748B]">Estimated arrival</span>
                  <span className="text-white">{estimate.eta}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button variant="ghost" className="flex-1" onClick={() => setStep('amount')}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  className="flex-1 gap-2"
                  disabled={loading}
                  onClick={handleSend}
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {loading ? 'Sending…' : 'Confirm & Send'}
                </Button>
              </div>
            </div>
          )}

          {/* ── Step: Success ── */}
          {step === 'success' && (
            <div className="text-center space-y-4 py-4">
              <div className="w-14 h-14 mx-auto bg-green-500/20 border border-green-500/30 rounded-2xl flex items-center justify-center">
                <CheckCircle className="w-7 h-7 text-green-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Transfer initiated!</h3>
                <p className="text-sm text-[#94A3B8] mt-1">
                  {amount} {selectedAccount?.currency} to {selectedRecipient?.name} — expected {estimate?.eta ?? 'soon'}.
                </p>
              </div>
              <Button variant="primary" className="w-full" onClick={() => { onSuccess(); onClose(); }}>
                Done
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
