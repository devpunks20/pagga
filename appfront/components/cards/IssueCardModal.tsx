'use client';

import { useState, useEffect } from 'react';
import { X, CreditCard, Loader2, CheckCircle, AlertCircle, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { wirexService } from '@/lib/api/wirex';
import type { WirexCard, WirexDeliveryCountry, WirexDeliveryMethod, WirexCardFees } from '@/lib/types/wirex';

interface IssueCardModalProps {
  onClose: () => void;
  onIssued: (card: WirexCard) => void;
}

type CardType = 'virtual' | 'plastic';
type Step = 'type' | 'details' | 'delivery' | 'fees' | 'confirm' | 'success';

const CURRENCIES = ['USD', 'EUR', 'GBP'];

export function IssueCardModal({ onClose, onIssued }: IssueCardModalProps) {
  const [step, setStep] = useState<Step>('type');
  const [cardType, setCardType] = useState<CardType>('virtual');
  const [currency, setCurrency] = useState('USD');
  const [label, setLabel] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedCard, setIssuedCard] = useState<WirexCard | null>(null);

  // Plastic delivery
  const [countries, setCountries] = useState<WirexDeliveryCountry[]>([]);
  const [deliveryMethods, setDeliveryMethods] = useState<WirexDeliveryMethod[]>([]);
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('');
  const [fees, setFees] = useState<WirexCardFees | null>(null);

  // Delivery address
  const [address, setAddress] = useState({ firstName: '', lastName: '', line1: '', city: '', postalCode: '', country: '' });

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const loadDeliveryCountries = async () => {
    try {
      const { countries: list } = await wirexService.getDeliveryCountries();
      setCountries(list);
    } catch {/* ignore */}
  };

  const loadDeliveryMethods = async (country: string) => {
    try {
      const { methods } = await wirexService.getDeliveryMethods(country);
      setDeliveryMethods(methods);
    } catch {/* ignore */}
  };

  const loadFees = async () => {
    try {
      const f = await wirexService.getCardFees(cardType, selectedCountry || 'US');
      setFees(f);
    } catch {/* ignore */}
  };

  const handleTypeSelect = (type: CardType) => {
    setCardType(type);
    if (type === 'plastic') loadDeliveryCountries();
    setStep('details');
  };

  const handleDetailsNext = () => {
    if (cardType === 'plastic') {
      setStep('delivery');
    } else {
      loadFees();
      setStep('fees');
    }
  };

  const handleDeliveryNext = async () => {
    if (!selectedCountry || !selectedMethod) return;
    await loadFees();
    setStep('fees');
  };

  const handleIssue = async () => {
    setLoading(true);
    setError(null);
    try {
      let card: WirexCard;
      if (cardType === 'virtual') {
        const res = await wirexService.createVirtualCard({ currency, label: label || undefined });
        card = res.card;
      } else {
        const res = await wirexService.createPlasticCard({
          currency,
          label: label || undefined,
          deliveryMethod: selectedMethod,
          deliveryAddress: {
            firstName: address.firstName,
            lastName: address.lastName,
            line1: address.line1,
            city: address.city,
            postalCode: address.postalCode,
            country: selectedCountry || address.country,
          },
        });
        card = res.card;
      }
      setIssuedCard(card);
      setStep('success');
      onIssued(card);
    } catch (err: any) {
      setError(err?.message || 'Failed to issue card');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full bg-[#111B2E] border border-[#1E3A5F] rounded-xl px-4 py-2.5 text-[#F1F5F9] text-sm placeholder:text-[#475569] focus:outline-none focus:border-purple-500/60 transition-colors';

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-[#0B1426] border border-[#1E3A5F] rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E3A5F]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl flex items-center justify-center">
              <CreditCard className="w-4 h-4 text-white" />
            </div>
            <h2 className="text-lg font-semibold text-white">Issue New Card</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg transition-colors text-[#64748B] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
            </div>
          )}

          {/* Step: Type */}
          {step === 'type' && (
            <div className="space-y-3">
              <p className="text-sm text-[#94A3B8]">Choose the type of card to issue.</p>
              {(['virtual', 'plastic'] as CardType[]).map(type => (
                <button
                  key={type}
                  onClick={() => handleTypeSelect(type)}
                  className="w-full flex items-center justify-between p-4 bg-[#111B2E] border border-[#1E3A5F] rounded-xl hover:border-purple-500/50 transition-all text-left"
                >
                  <div>
                    <p className="font-medium text-white capitalize">{type} Card</p>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {type === 'virtual' ? 'Instant, for online payments' : 'Physical card, delivered to address'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B]" />
                </button>
              ))}
            </div>
          )}

          {/* Step: Details */}
          {step === 'details' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium block mb-1.5">Currency</label>
                <select value={currency} onChange={e => setCurrency(e.target.value)} className={inputCls}>
                  {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] uppercase tracking-wide font-medium block mb-1.5">Card Label (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Marketing, Travel"
                  value={label}
                  onChange={e => setLabel(e.target.value)}
                  className={inputCls}
                />
              </div>
              <Button variant="primary" className="w-full" onClick={handleDetailsNext}>
                Continue <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          )}

          {/* Step: Delivery (plastic only) */}
          {step === 'delivery' && (
            <div className="space-y-4">
              <p className="text-sm text-[#94A3B8]">Enter your delivery address.</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">First Name</label>
                  <input className={inputCls} value={address.firstName} onChange={e => setAddress(a => ({ ...a, firstName: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Last Name</label>
                  <input className={inputCls} value={address.lastName} onChange={e => setAddress(a => ({ ...a, lastName: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Address</label>
                <input className={inputCls} value={address.line1} onChange={e => setAddress(a => ({ ...a, line1: e.target.value }))} placeholder="123 Main St" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">City</label>
                  <input className={inputCls} value={address.city} onChange={e => setAddress(a => ({ ...a, city: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Postal Code</label>
                  <input className={inputCls} value={address.postalCode} onChange={e => setAddress(a => ({ ...a, postalCode: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Country</label>
                <select
                  className={inputCls}
                  value={selectedCountry}
                  onChange={e => {
                    setSelectedCountry(e.target.value);
                    loadDeliveryMethods(e.target.value);
                  }}
                >
                  <option value="">Select country</option>
                  {countries.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </div>
              {deliveryMethods.length > 0 && (
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Delivery Method</label>
                  <select className={inputCls} value={selectedMethod} onChange={e => setSelectedMethod(e.target.value)}>
                    <option value="">Select method</option>
                    {deliveryMethods.map(m => <option key={m.id} value={m.id}>{m.name} — {m.fee} {m.currency} ({m.eta})</option>)}
                  </select>
                </div>
              )}
              <Button variant="primary" className="w-full" onClick={handleDeliveryNext} disabled={!selectedCountry || !selectedMethod}>
                Continue <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          )}

          {/* Step: Fees */}
          {step === 'fees' && (
            <div className="space-y-4">
              <p className="text-sm text-[#94A3B8]">Review fees before issuing.</p>
              {fees ? (
                <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-[#64748B]">Issuance fee</span><span className="text-white">{fees.issuanceFee} {fees.currency}</span></div>
                  <div className="flex justify-between"><span className="text-[#64748B]">Monthly fee</span><span className="text-white">{fees.monthlyFee} {fees.currency}</span></div>
                  <div className="flex justify-between border-t border-[#1E3A5F] pt-2 font-medium"><span className="text-white">Card type</span><span className="text-purple-400 capitalize">{cardType}</span></div>
                  <div className="flex justify-between"><span className="text-white">Currency</span><span className="text-white">{currency}</span></div>
                </div>
              ) : (
                <div className="text-sm text-[#64748B] text-center py-2">Loading fee information…</div>
              )}
              <Button variant="primary" className="w-full" onClick={() => setStep('confirm')}>
                Confirm & Issue
              </Button>
            </div>
          )}

          {/* Step: Confirm */}
          {step === 'confirm' && (
            <div className="space-y-4">
              <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-[#64748B]">Type</span><span className="text-white capitalize">{cardType}</span></div>
                <div className="flex justify-between"><span className="text-[#64748B]">Currency</span><span className="text-white">{currency}</span></div>
                {label && <div className="flex justify-between"><span className="text-[#64748B]">Label</span><span className="text-white">{label}</span></div>}
              </div>
              <Button variant="primary" className="w-full gap-2" onClick={handleIssue} disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                {loading ? 'Issuing card…' : 'Issue Card'}
              </Button>
            </div>
          )}

          {/* Step: Success */}
          {step === 'success' && issuedCard && (
            <div className="text-center space-y-4 py-2">
              <div className="w-14 h-14 mx-auto bg-green-500/20 border border-green-500/30 rounded-2xl flex items-center justify-center">
                <CheckCircle className="w-7 h-7 text-green-400" />
              </div>
              <div>
                <h3 className="font-semibold text-white">Card Issued!</h3>
                <p className="text-sm text-[#94A3B8] mt-1">
                  Your {issuedCard.type} card ending in <span className="font-mono text-white">{issuedCard.last4}</span> is ready.
                </p>
              </div>
              <Button variant="primary" className="w-full" onClick={onClose}>Done</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
