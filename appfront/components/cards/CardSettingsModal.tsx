'use client';

import { useState, useEffect } from 'react';
import { X, Settings, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { wirexService } from '@/lib/api/wirex';
import type { WirexCard } from '@/lib/types/wirex';

interface CardSettingsModalProps {
  card: WirexCard;
  onClose: () => void;
  onUpdated: () => void;
}

type Tab = 'limit' | 'rename' | 'close';

const PERIODS = ['daily', 'weekly', 'monthly'];
const CURRENCIES = ['USD', 'EUR', 'GBP'];

export function CardSettingsModal({ card, onClose, onUpdated }: CardSettingsModalProps) {
  const [tab, setTab] = useState<Tab>('limit');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Limit fields
  const [limitAmount, setLimitAmount] = useState(card.limit?.amount || '');
  const [limitCurrency, setLimitCurrency] = useState(card.limit?.currency || 'USD');
  const [limitPeriod, setLimitPeriod] = useState(card.limit?.period || 'monthly');

  // Rename fields
  const [newName, setNewName] = useState(card.label);

  // Close confirmation
  const [confirmClose, setConfirmClose] = useState('');

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSetLimit = async () => {
    if (!limitAmount) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await wirexService.setCardLimit(card.id, { amount: limitAmount, currency: limitCurrency, period: limitPeriod });
      setSuccess('Spending limit updated.');
      onUpdated();
    } catch (err: any) {
      setError(err?.message || 'Failed to update limit');
    } finally {
      setLoading(false);
    }
  };

  const handleRename = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await wirexService.setCardName(card.id, newName.trim());
      setSuccess('Card renamed successfully.');
      onUpdated();
    } catch (err: any) {
      setError(err?.message || 'Failed to rename card');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = async () => {
    if (confirmClose !== 'CLOSE') return;
    setLoading(true);
    setError(null);
    try {
      await wirexService.closeCard(card.id);
      onUpdated();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to close card');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full bg-[#111B2E] border border-[#1E3A5F] rounded-xl px-4 py-2.5 text-[#F1F5F9] text-sm placeholder:text-[#475569] focus:outline-none focus:border-purple-500/60 transition-colors';

  const tabs: { id: Tab; label: string }[] = [
    { id: 'limit', label: 'Spending Limit' },
    { id: 'rename', label: 'Rename' },
    { id: 'close', label: 'Close Card' },
  ];

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-[#0B1426] border border-[#1E3A5F] rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E3A5F]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl flex items-center justify-center">
              <Settings className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Card Settings</h2>
              <p className="text-xs text-[#64748B]">···· {card.last4}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg transition-colors text-[#64748B] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#1E3A5F]">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); setError(null); setSuccess(null); }}
              className={`flex-1 py-3 text-xs font-medium transition-colors ${
                tab === t.id ? 'text-purple-400 border-b-2 border-purple-500' : 'text-[#64748B] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/30 rounded-xl text-sm text-green-400">
              <CheckCircle className="w-4 h-4 flex-shrink-0" /> {success}
            </div>
          )}

          {tab === 'limit' && (
            <div className="space-y-4">
              <p className="text-sm text-[#94A3B8]">Set a maximum spending limit for this card.</p>
              <div>
                <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium block mb-1.5">Amount</label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 5000"
                  value={limitAmount}
                  onChange={e => setLimitAmount(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium block mb-1.5">Currency</label>
                  <select value={limitCurrency} onChange={e => setLimitCurrency(e.target.value)} className={inputCls}>
                    {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium block mb-1.5">Period</label>
                  <select value={limitPeriod} onChange={e => setLimitPeriod(e.target.value)} className={inputCls}>
                    {PERIODS.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                  </select>
                </div>
              </div>
              <Button variant="primary" className="w-full gap-2" onClick={handleSetLimit} disabled={loading || !limitAmount}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {loading ? 'Updating…' : 'Set Limit'}
              </Button>
            </div>
          )}

          {tab === 'rename' && (
            <div className="space-y-4">
              <p className="text-sm text-[#94A3B8]">Give this card a descriptive label.</p>
              <div>
                <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium block mb-1.5">New Name</label>
                <input
                  type="text"
                  placeholder="e.g. Marketing, Travel"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <Button variant="primary" className="w-full gap-2" onClick={handleRename} disabled={loading || !newName.trim()}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {loading ? 'Renaming…' : 'Rename Card'}
              </Button>
            </div>
          )}

          {tab === 'close' && (
            <div className="space-y-4">
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
                <strong>Warning:</strong> Closing a card is permanent and cannot be undone. The card will be deactivated immediately.
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium block mb-1.5">
                  Type CLOSE to confirm
                </label>
                <input
                  type="text"
                  placeholder="CLOSE"
                  value={confirmClose}
                  onChange={e => setConfirmClose(e.target.value)}
                  className={inputCls}
                />
              </div>
              <Button
                variant="primary"
                className="w-full gap-2 bg-red-600 hover:bg-red-700 border-red-600 hover:border-red-700"
                onClick={handleClose}
                disabled={loading || confirmClose !== 'CLOSE'}
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {loading ? 'Closing card…' : 'Close Card Permanently'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
