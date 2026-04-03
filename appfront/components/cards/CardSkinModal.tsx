'use client';

import { useState, useEffect } from 'react';
import { X, Check, Lock, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface CardSkin {
  id: string;
  name: string;
  description: string;
  price: number;
  background: string;
  shimmer?: string;
}

export const CARD_SKINS: CardSkin[] = [
  {
    id: 'noir',
    name: 'Pagga Noir',
    description: 'The signature',
    price: 0,
    background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 55%, #24243e 100%)',
  },
  {
    id: 'aurora',
    name: 'Aurora',
    description: 'Northern depths',
    price: 500,
    background: 'linear-gradient(135deg, #0f2027 0%, #203a43 45%, #2c5364 100%)',
  },
  {
    id: 'cyber',
    name: 'Cyber',
    description: 'Neon future',
    price: 500,
    background: 'linear-gradient(135deg, #0d001a 0%, #5c00b0 50%, #00b4d8 100%)',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    description: 'Deep space red',
    price: 500,
    background: 'linear-gradient(135deg, #1a0005 0%, #7b0019 50%, #c0392b 100%)',
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    description: 'Volcanic black',
    price: 500,
    background: 'linear-gradient(135deg, #111111 0%, #1c1c1c 50%, #0a0a0a 100%)',
  },
  {
    id: 'gold',
    name: 'Gold Reserve',
    description: 'Premium edition',
    price: 500,
    background: 'linear-gradient(135deg, #7b5e00 0%, #c9a02a 45%, #7b5e00 100%)',
  },
];

const PURCHASED_KEY = 'pagga_purchased_skins';

function getPurchased(): string[] {
  if (typeof window === 'undefined') return ['noir'];
  try {
    return JSON.parse(localStorage.getItem(PURCHASED_KEY) || '["noir"]');
  } catch { return ['noir']; }
}

function setPurchased(ids: string[]) {
  localStorage.setItem(PURCHASED_KEY, JSON.stringify(ids));
}

function MiniCard({ skin, selected, locked }: { skin: CardSkin; selected: boolean; locked: boolean }) {
  return (
    <div
      className={`relative rounded-xl overflow-hidden transition-all duration-200 ${selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0A1628] scale-[1.03]' : ''} ${locked ? 'opacity-70' : ''}`}
      style={{ background: skin.background, aspectRatio: '1.586/1' }}
    >
      {/* Decorative orbs */}
      <div className="absolute -right-4 -top-4 w-16 h-16 rounded-full bg-white/10" />
      <div className="absolute -right-2 top-5 w-10 h-10 rounded-full bg-white/5" />

      <div className="absolute inset-0 p-3 flex flex-col justify-between">
        <div className="flex items-start justify-between">
          <span className="text-white font-bold italic tracking-wide text-xs opacity-90">pagga</span>
          {locked && (
            <div className="bg-black/40 rounded-full p-0.5">
              <Lock className="w-2.5 h-2.5 text-white/70" />
            </div>
          )}
          {selected && !locked && (
            <div className="bg-white/20 rounded-full p-0.5">
              <Check className="w-2.5 h-2.5 text-white" />
            </div>
          )}
        </div>
        <div>
          <div className="font-mono text-[8px] text-white/60 tracking-widest mb-0.5">•••• •••• •••• ••••</div>
          <div className="text-white/80 font-semibold text-[8px] tracking-widest">{skin.name.toUpperCase()}</div>
        </div>
      </div>
    </div>
  );
}

interface CardSkinModalProps {
  cardId: string;
  currentSkinId: string;
  onApply: (skinId: string) => void;
  onClose: () => void;
}

export function CardSkinModal({ cardId, currentSkinId, onApply, onClose }: CardSkinModalProps) {
  const [purchased, setPurchasedState] = useState<string[]>(['noir']);
  const [selected, setSelected] = useState(currentSkinId);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [checkoutSkin, setCheckoutSkin] = useState<CardSkin | null>(null);

  useEffect(() => {
    setPurchasedState(getPurchased());
  }, []);

  const handleSelectOrBuy = (skin: CardSkin) => {
    if (purchased.includes(skin.id)) {
      setSelected(skin.id);
    } else {
      setCheckoutSkin(skin);
    }
  };

  const handlePurchase = async (skin: CardSkin) => {
    setPurchasing(skin.id);
    // Simulate payment processing — connect to Stripe/payment processor here
    await new Promise(r => setTimeout(r, 1200));
    const updated = [...purchased, skin.id];
    setPurchased(updated);
    setPurchasedState(updated);
    setSelected(skin.id);
    setCheckoutSkin(null);
    setPurchasing(null);
  };

  const handleApply = () => {
    localStorage.setItem(`pagga_card_skin_${cardId}`, selected);
    onApply(selected);
    onClose();
  };

  const activeSkin = CARD_SKINS.find(s => s.id === selected) ?? CARD_SKINS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[#070F1C] border border-[#1E3A5F] rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div className="flex items-center gap-2">
            <img src="/logo-white.png" alt="Pagga" className="w-4 h-4 object-contain" />
            <h2 className="text-base font-semibold text-white">Card Style</h2>
          </div>
          <button onClick={onClose} className="text-[#475569] hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview */}
        <div className="px-5 pb-4">
          <div
            className="relative rounded-2xl overflow-hidden shadow-xl"
            style={{ background: activeSkin.background, aspectRatio: '1.586/1' }}
          >
            <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10" />
            <div className="absolute -right-5 top-12 w-24 h-24 rounded-full bg-white/5" />
            <div className="absolute inset-0 p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <p className="text-white font-bold italic tracking-[0.2em] text-xl">pagga</p>
                <div className="text-right">
                  <p className="text-[10px] text-white/50 uppercase tracking-wider">Virtual</p>
                  <CreditCard className="w-7 h-7 text-white/40 ml-auto mt-0.5" />
                </div>
              </div>
              <div>
                <p className="text-base font-mono tracking-[0.25em] text-white/80 mb-2">•••• •••• •••• 4521</p>
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-[10px] text-white/40 uppercase tracking-wider">Card Name</p>
                    <p className="text-sm font-semibold text-white">{activeSkin.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-white/40 uppercase tracking-wider">Expires</p>
                    <p className="text-sm font-mono text-white">08/27</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Skin grid */}
        <div className="px-5 pb-4">
          <div className="grid grid-cols-3 gap-2">
            {CARD_SKINS.map(skin => {
              const isOwned = purchased.includes(skin.id);
              const isSelected = selected === skin.id;
              return (
                <button
                  key={skin.id}
                  onClick={() => handleSelectOrBuy(skin)}
                  className="space-y-1.5 text-left group"
                >
                  <MiniCard skin={skin} selected={isSelected} locked={!isOwned} />
                  <div>
                    <p className={`text-[11px] font-medium leading-tight ${isSelected ? 'text-white' : 'text-[#64748B] group-hover:text-[#94A3B8]'} transition-colors`}>
                      {skin.name}
                    </p>
                    <p className="text-[10px] text-[#475569]">
                      {isOwned ? '✓ Owned' : `$${skin.price}`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Checkout sheet */}
        {checkoutSkin && (
          <div className="mx-5 mb-4 p-4 rounded-xl border border-[#1E3A5F] bg-[#0A1628] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-white">{checkoutSkin.name}</p>
                <p className="text-xs text-[#64748B]">{checkoutSkin.description} · one-time</p>
              </div>
              <p className="text-lg font-bold text-white">$500</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="flex-1 text-xs"
                onClick={() => setCheckoutSkin(null)}
                disabled={!!purchasing}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="flex-1 text-xs gap-1"
                onClick={() => handlePurchase(checkoutSkin)}
                disabled={!!purchasing}
              >
                {purchasing === checkoutSkin.id ? (
                  <span className="flex items-center gap-1">
                    <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Processing…
                  </span>
                ) : 'Pay $500'}
              </Button>
            </div>
          </div>
        )}

        {/* Apply button */}
        <div className="px-5 pb-5">
          <Button
            variant="primary"
            className="w-full"
            onClick={handleApply}
            disabled={selected === currentSkinId}
          >
            Apply Style
          </Button>
        </div>
      </div>
    </div>
  );
}
