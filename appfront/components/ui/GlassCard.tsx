import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  gradient?: boolean;
}

export function GlassCard({ children, className, hover = false, gradient = false }: GlassCardProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border',
        gradient
          ? 'bg-gradient-to-br from-[#1A1B3A] via-[#14152E] to-[#1A1B3A] border-purple-500/20'
          : 'bg-[#14152E] border-purple-500/10',
        'backdrop-blur-xl',
        'shadow-[0_4px_24px_0_rgba(139,92,246,0.1)]',
        hover && 'transition-all duration-300 hover:border-purple-500/30 hover:shadow-[0_8px_32px_0_rgba(139,92,246,0.2)]',
        className
      )}
    >
      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
}
