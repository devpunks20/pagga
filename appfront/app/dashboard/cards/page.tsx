'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  CreditCard, Plus, Lock, Unlock, Eye, EyeOff, Settings,
  Loader2, RefreshCw, Shield, Palette,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { wirexService } from '@/lib/api/wirex';
import { KYCStatusBanner } from '@/components/dashboard/KYCStatusBanner';
import { KYCOnboarding } from '@/components/dashboard/KYCOnboarding';
import { IssueCardModal } from '@/components/cards/IssueCardModal';
import { CardSettingsModal } from '@/components/cards/CardSettingsModal';
import { CardSkinModal, CARD_SKINS } from '@/components/cards/CardSkinModal';
import { isSandboxMode } from '@/lib/api/wirex-sandbox';
import type { WirexCard, WirexCardTransaction, WirexUserStatus, WirexCardDetails } from '@/lib/types/wirex';

function CardVisual({ card, cardDetails, showDetails, skinId }: {
  card: WirexCard;
  cardDetails: WirexCardDetails | null;
  showDetails: boolean;
  skinId: string;
}) {
  const skin = CARD_SKINS.find(s => s.id === skinId) ?? CARD_SKINS[0];
  const isBlocked = card.status === 'blocked' || card.status === 'closed';

  return (
    <motion.div
      className={`relative rounded-2xl overflow-hidden shadow-2xl ${isBlocked ? 'opacity-50 grayscale' : ''}`}
      style={{ background: skin.background, aspectRatio: '1.586/1' }}
      whileHover={{ y: -4, boxShadow: '0 16px 48px rgba(167, 139, 250, 0.35)' }}
      transition={{ duration: 0.22 }}
    >
      {/* Accent orbs */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-purple-500/20 blur-3xl" />
        <div className="absolute -bottom-10 -left-10 w-44 h-44 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-white/[0.03] blur-2xl" />
      </div>

      {isBlocked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-10">
          <div className="flex items-center gap-2 bg-black/70 backdrop-blur-sm px-5 py-2.5 rounded-full border border-white/10">
            <Lock className="w-4 h-4 text-white/80" />
            <span className="text-sm font-semibold text-white capitalize">{card.status}</span>
          </div>
        </div>
      )}

      <div className="absolute inset-0 p-5 flex flex-col justify-between">
        {/* Top row */}
        <div className="flex items-start justify-between">
          <p className="text-white font-bold italic tracking-[0.2em] text-xl select-none drop-shadow-sm">pagga</p>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/30 border border-white/10 backdrop-blur-sm">
            <img src="/logo-white.png" alt="" className="w-3 h-3 opacity-70" />
            <span className="text-[10px] text-white/60 font-medium capitalize tracking-wide">{card.type}</span>
          </div>
        </div>

        {/* Card number */}
        <div>
          <p className="font-mono text-lg tracking-[0.22em] text-white/85 drop-shadow-sm">
            {showDetails && cardDetails
              ? cardDetails.cardNumber.replace(/(.{4})/g, '$1 ').trim()
              : `•••• •••• •••• ${card.last4}`}
          </p>
          {showDetails && cardDetails && (
            <p className="text-xs text-white/40 font-mono mt-0.5">CVV {cardDetails.cvv}</p>
          )}
        </div>

        {/* Bottom row */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">Cardholder</p>
            <p className="text-sm font-semibold text-white tracking-wide">{card.label || 'My Card'}</p>
          </div>
          <div>
            <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">Expires</p>
            <p className="text-sm font-mono text-white">
              {String(card.expiryMonth).padStart(2, '0')}/{String(card.expiryYear).slice(-2)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">Brand</p>
            <p className="text-sm font-bold text-white/80 uppercase tracking-widest">{card.brand || 'VISA'}</p>
          </div>
        </div>
      </div>

      {/* Bottom accent line */}
      <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#A78BFA] via-[#22D3EE] to-[#A78BFA] opacity-60" />
    </motion.div>
  );
}

export default function CardsPage() {
  const [userStatus, setUserStatus] = useState<WirexUserStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [cards, setCards] = useState<WirexCard[]>([]);
  const [transactions, setTransactions] = useState<WirexCardTransaction[]>([]);
  const [cardsLoading, setCardsLoading] = useState(false);

  const [selected, setSelected] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [cardDetails, setCardDetails] = useState<WirexCardDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [showIssueModal, setShowIssueModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showSkinModal, setShowSkinModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [cardSkins, setCardSkins] = useState<Record<string, string>>({});
  const [sandbox, setSandbox] = useState(false);

  useEffect(() => {
    wirexService.getUserStatus()
      .then(status => {
        setSandbox(isSandboxMode());
        setUserStatus(status);
        if (status.onboarded) loadCards();
      })
      .catch(() => setUserStatus({ onboarded: false, kycStatus: 'none' }))
      .finally(() => setStatusLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCards = useCallback(async () => {
    setCardsLoading(true);
    try {
      const [cardsRes, txRes] = await Promise.allSettled([
        wirexService.getCards(),
        wirexService.getCardTransactions(),
      ]);
      if (cardsRes.status === 'fulfilled') {
        const list = cardsRes.value.cards || [];
        setCards(list);
        if (list.length > 0) {
          setSelected(s => s ?? list[0].id);
          const skins: Record<string, string> = {};
          list.forEach(c => {
            skins[c.id] = localStorage.getItem(`pagga_card_skin_${c.id}`) ?? 'noir';
          });
          setCardSkins(skins);
        }
      }
      if (txRes.status === 'fulfilled') {
        setTransactions(txRes.value.transactions || []);
      }
    } finally {
      setCardsLoading(false);
    }
  }, []);

  const handleStartKYC = async () => {
    try {
      const { url } = await wirexService.startKYC();
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (e) { console.error(e); }
  };

  const handleShowDetails = async () => {
    if (!selected) return;
    if (showDetails) { setShowDetails(false); setCardDetails(null); return; }
    setDetailsLoading(true);
    try {
      const details = await wirexService.getCardDetails(selected);
      setCardDetails(details);
      setShowDetails(true);
    } catch (e) { console.error(e); }
    finally { setDetailsLoading(false); }
  };

  const handleToggleFreeze = async () => {
    if (!selected) return;
    const card = cards.find(c => c.id === selected);
    if (!card) return;
    setActionLoading('freeze');
    try {
      if (card.status === 'active') {
        await wirexService.blockCard(selected);
        setCards(p => p.map(c => c.id === selected ? { ...c, status: 'blocked' as const } : c));
      } else {
        await wirexService.unblockCard(selected);
        setCards(p => p.map(c => c.id === selected ? { ...c, status: 'active' as const } : c));
      }
    } catch (e) { console.error(e); }
    finally { setActionLoading(null); }
  };

  const activeCard = cards.find(c => c.id === selected);
  const activeSkinId = selected ? (cardSkins[selected] ?? 'noir') : 'noir';
  const cardTransactions = transactions.filter(tx => tx.cardId === selected);
  const activeCount = cards.filter(c => c.status === 'active').length;

  if (statusLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
      </div>
    );
  }

  if (showOnboarding) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">Cards</h1>
          <p className="text-[var(--text-secondary)] mt-1">Set up your Pagga account to issue cards</p>
        </div>
        <KYCOnboarding
          onComplete={status => {
            setUserStatus(status);
            setShowOnboarding(false);
            loadCards();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">Cards</h1>
          <p className="text-[var(--text-secondary)] mt-1">
            {userStatus?.onboarded ? 'Virtual and physical cards' : 'Virtual spending cards'}
          </p>
        </div>
        <div className="flex gap-2">
          {userStatus?.onboarded && (
            <Button variant="outline" size="sm" onClick={loadCards} disabled={cardsLoading} className="gap-2">
              <RefreshCw className={`w-4 h-4 ${cardsLoading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          )}
          <Button
            variant="primary"
            className="gap-2"
            onClick={() => {
              if (!userStatus?.onboarded) { setShowOnboarding(true); return; }
              if (userStatus.kycStatus !== 'verified') { handleStartKYC(); return; }
              setShowIssueModal(true);
            }}
          >
            <Plus className="w-4 h-4" />
            {!userStatus?.onboarded ? 'Get Started' : 'Issue New Card'}
          </Button>
        </div>
      </div>

      {/* Sandbox mode indicator */}
      {sandbox && (
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5">
          <span className="text-base">🧪</span>
          <div className="flex-1">
            <span className="text-sm font-medium text-amber-300">Sandbox Mode</span>
            <span className="text-xs text-amber-400/70 ml-2">— backend not yet deployed, running with simulated data</span>
          </div>
          <button
            onClick={() => { wirexService.exitSandbox(); setSandbox(false); window.location.reload(); }}
            className="text-xs text-amber-500/60 hover:text-amber-400 transition-colors"
          >
            Exit ×
          </button>
        </div>
      )}

      {userStatus?.onboarded && (
        <KYCStatusBanner status={userStatus} onStartKYC={handleStartKYC} />
      )}

      {!userStatus?.onboarded && (
        <div className="flex items-center gap-4 px-5 py-4 rounded-2xl border border-purple-500/20 bg-gradient-to-r from-purple-500/5 to-pink-500/5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-pink-600 flex items-center justify-center flex-shrink-0">
            <CreditCard className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-white">Unlock Pagga Cards</p>
            <p className="text-xs text-[#94A3B8] mt-0.5">Issue Visa cards, open bank accounts, and send fiat transfers — all from your dashboard.</p>
          </div>
          <button onClick={() => setShowOnboarding(true)} className="text-xs font-semibold text-purple-400 hover:text-purple-300 transition-colors whitespace-nowrap">
            Get started →
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <p className="text-xs text-[#64748B] mb-1">Active Cards</p>
          <p className="text-xl font-bold text-white">
            {cardsLoading ? <Loader2 className="w-5 h-5 animate-spin text-purple-400 inline" /> : `${activeCount} / ${cards.length}`}
          </p>
        </div>
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <p className="text-xs text-[#64748B] mb-1">Transactions</p>
          <p className="text-xl font-bold text-white">{transactions.length}</p>
        </div>
        <div className="bg-[#0B1426] border border-[#1E3A5F] rounded-xl p-4">
          <p className="text-xs text-[#64748B] mb-1">Verification</p>
          <p className="text-xl font-bold capitalize text-white">{userStatus?.kycStatus || '—'}</p>
        </div>
      </div>

      {cards.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Card list */}
          <div className="lg:col-span-2 space-y-2">
            {cards.map(card => {
              const skin = CARD_SKINS.find(s => s.id === (cardSkins[card.id] ?? 'noir')) ?? CARD_SKINS[0];
              return (
                <div
                  key={card.id}
                  onClick={() => { setSelected(card.id); setShowDetails(false); setCardDetails(null); }}
                  className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                    selected === card.id ? 'border-purple-500/50 bg-purple-500/5' : 'border-[#1E3A5F] bg-[#0B1426] hover:border-[#2E4A6F]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-8 rounded-lg flex-shrink-0 relative overflow-hidden"
                      style={{ background: skin.background }}
                    >
                      <span className="absolute bottom-1 left-1.5 text-white font-bold italic text-[6px] tracking-wide opacity-80">pagga</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{card.label || 'My Card'}</p>
                      <p className="text-xs text-[#475569]">···· {card.last4} · {card.brand} · {card.type}</p>
                    </div>
                    <Badge className={
                      card.status === 'active' ? 'bg-green-500/20 text-green-400 border-green-500/30 text-xs'
                      : card.status === 'blocked' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-xs'
                      : 'bg-[#1E3A5F] text-[#64748B] text-xs'
                    }>
                      {card.status}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Card detail */}
          {activeCard && (
            <div className="lg:col-span-3 space-y-4">
              <CardVisual
                card={activeCard}
                cardDetails={cardDetails}
                showDetails={showDetails}
                skinId={activeSkinId}
              />

              <div className="grid grid-cols-4 gap-2">
                <button
                  onClick={handleShowDetails}
                  disabled={detailsLoading}
                  className="flex flex-col items-center gap-1.5 p-3 bg-[#0B1426] border border-[#1E3A5F] rounded-xl hover:border-purple-500/40 transition-all disabled:opacity-50"
                >
                  {detailsLoading ? <Loader2 className="w-5 h-5 text-[#94A3B8] animate-spin" />
                    : showDetails ? <EyeOff className="w-5 h-5 text-[#94A3B8]" />
                    : <Eye className="w-5 h-5 text-[#94A3B8]" />}
                  <span className="text-[11px] text-[#64748B]">{showDetails ? 'Hide' : 'Reveal'}</span>
                </button>
                <button
                  onClick={handleToggleFreeze}
                  disabled={actionLoading === 'freeze' || activeCard.status === 'closed'}
                  className="flex flex-col items-center gap-1.5 p-3 bg-[#0B1426] border border-[#1E3A5F] rounded-xl hover:border-purple-500/40 transition-all disabled:opacity-50"
                >
                  {actionLoading === 'freeze' ? <Loader2 className="w-5 h-5 text-[#94A3B8] animate-spin" />
                    : activeCard.status === 'active' ? <Lock className="w-5 h-5 text-[#94A3B8]" />
                    : <Unlock className="w-5 h-5 text-green-400" />}
                  <span className="text-[11px] text-[#64748B]">{activeCard.status === 'active' ? 'Freeze' : 'Unfreeze'}</span>
                </button>
                <button
                  onClick={() => setShowSkinModal(true)}
                  className="relative flex flex-col items-center gap-1.5 p-3 bg-[#0B1426] border border-[#1E3A5F] rounded-xl hover:border-purple-500/40 transition-all"
                >
                  <Palette className="w-5 h-5 text-[#94A3B8]" />
                  <span className="text-[11px] text-[#64748B]">Style</span>
                  {activeSkinId !== 'noir' && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-purple-400" />
                  )}
                </button>
                <button
                  onClick={() => setShowSettingsModal(true)}
                  className="flex flex-col items-center gap-1.5 p-3 bg-[#0B1426] border border-[#1E3A5F] rounded-xl hover:border-purple-500/40 transition-all"
                >
                  <Settings className="w-5 h-5 text-[#94A3B8]" />
                  <span className="text-[11px] text-[#64748B]">Settings</span>
                </button>
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Card Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {[
                    ['Type', <span className="capitalize" key="type">{activeCard.type}</span>],
                    ['Brand', activeCard.brand],
                    ['Currency', activeCard.currency],
                    ['Expires', <span className="font-mono" key="exp">{String(activeCard.expiryMonth).padStart(2,'0')}/{String(activeCard.expiryYear).slice(-2)}</span>],
                    ...(activeCard.limit ? [['Limit', `${activeCard.limit.amount} ${activeCard.limit.currency}/${activeCard.limit.period}`]] : []),
                  ].map(([label, value], i) => (
                    <div key={i} className="flex justify-between">
                      <span className="text-[#64748B]">{label as string}</span>
                      <span className="text-white">{value as React.ReactNode}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Transactions</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {cardTransactions.length === 0 ? (
                    <p className="text-sm text-[#475569] text-center py-6">No transactions yet</p>
                  ) : (
                    <div className="divide-y divide-[#1E3A5F]/60">
                      {cardTransactions.slice(0, 8).map(tx => (
                        <div key={tx.id} className="flex items-center justify-between px-6 py-3 hover:bg-white/5 transition-colors">
                          <div>
                            <p className="text-sm font-medium text-[#F1F5F9]">{tx.merchantName}</p>
                            <p className="text-xs text-[#475569]">{new Date(tx.createdAt).toLocaleDateString()}</p>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-semibold text-[#F1F5F9]">-{tx.amount} {tx.currency}</span>
                            <p className="text-xs capitalize text-[#64748B]">{tx.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      ) : !cardsLoading && userStatus?.onboarded ? (
        <div className="text-center py-16 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#0B1426] border border-[#1E3A5F] flex items-center justify-center">
            <CreditCard className="w-8 h-8 text-[#1E3A5F]" />
          </div>
          <div>
            <p className="text-lg font-medium text-white">No cards yet</p>
            <p className="text-sm text-[#64748B] mt-1">
              {userStatus.kycStatus === 'verified' ? 'Issue your first card to start spending.' : 'Complete identity verification to issue cards.'}
            </p>
          </div>
          {userStatus.kycStatus === 'verified' ? (
            <Button variant="primary" onClick={() => setShowIssueModal(true)} className="gap-2">
              <Plus className="w-4 h-4" /> Issue First Card
            </Button>
          ) : (
            <Button variant="primary" onClick={handleStartKYC} className="gap-2">
              <Shield className="w-4 h-4" /> Start Verification
            </Button>
          )}
        </div>
      ) : null}

      {showIssueModal && (
        <IssueCardModal
          onClose={() => setShowIssueModal(false)}
          onIssued={card => {
            setCards(p => [card, ...p]);
            setSelected(card.id);
            setCardSkins(prev => ({ ...prev, [card.id]: 'noir' }));
            setShowIssueModal(false);
          }}
        />
      )}
      {showSettingsModal && activeCard && (
        <CardSettingsModal
          card={activeCard}
          onClose={() => setShowSettingsModal(false)}
          onUpdated={loadCards}
        />
      )}
      {showSkinModal && selected && (
        <CardSkinModal
          cardId={selected}
          currentSkinId={activeSkinId}
          onApply={skinId => setCardSkins(prev => ({ ...prev, [selected]: skinId }))}
          onClose={() => setShowSkinModal(false)}
        />
      )}
    </div>
  );
}
