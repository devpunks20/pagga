'use client';

import { CorporateCard as CardType } from '@/types';
import { CreditCard } from 'lucide-react';
import { maskCardNumber, formatCurrency } from '@/lib/utils';
import { motion } from 'framer-motion';

interface CorporateCardProps {
  card: CardType;
  size?: 'default' | 'small';
}

export function CorporateCard({ card, size = 'default' }: CorporateCardProps) {
  const isSmall = size === 'small';

  return (
    <motion.div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1A1A1A] to-[#0A0A0A] border border-[var(--border-default)] ${
        isSmall ? 'w-80 h-48' : 'w-[440px] h-[260px]'
      }`}
      whileHover={{ y: -4, boxShadow: '0 12px 32px rgba(167, 139, 250, 0.3)' }}
      transition={{ duration: 0.2 }}
    >
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-0 left-0 w-64 h-64 bg-gradient-to-br from-accent-purple to-accent-cyan rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-gradient-to-br from-accent-cyan to-accent-purple rounded-full blur-3xl" />
      </div>

      {/* Card content */}
      <div className="relative h-full p-8 flex flex-col justify-between">
        {/* Header */}
        <div className="flex justify-between items-start">
          <div>
            <div className="text-xs text-[var(--text-tertiary)] uppercase tracking-wide mb-1">
              {card.type === 'virtual' ? 'Virtual Card' : 'Physical Card'}
            </div>
            {card.teamName && (
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {card.teamName}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-white/5 border border-white/10">
            <img src="/logo-white.png" alt="" className="w-3 h-3" />
            <span className="text-xs text-[var(--text-secondary)]">AI Protected</span>
          </div>
        </div>

        {/* Card number */}
        <div>
          <div className="text-2xl font-mono font-semibold text-[var(--text-primary)] tracking-wider mb-4">
            {maskCardNumber(card.cardNumber)}
          </div>
          <div className="flex justify-between items-end">
            <div>
              <div className="text-xs text-[var(--text-tertiary)] uppercase mb-1">Cardholder</div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                {card.cardholderName}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-tertiary)] uppercase mb-1">Expires</div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                {card.expiryDate}
              </div>
            </div>
            <div className="text-right">
              <CreditCard className="w-12 h-8 text-[var(--text-tertiary)]" />
            </div>
          </div>
        </div>

        {/* Glow effect */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-accent-purple via-accent-cyan to-accent-purple opacity-60" />
      </div>
    </motion.div>
  );
}
