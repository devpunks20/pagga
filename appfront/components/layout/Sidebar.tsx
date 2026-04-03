'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { navigationStructure } from '@/lib/constants';
import * as LucideIcons from 'lucide-react';
import { X } from 'lucide-react';


interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ isOpen = true, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[55] lg:hidden"
          onClick={onClose}
        />
      )}

      <aside className={cn(
        "fixed left-0 top-0 bottom-0 w-60 bg-[var(--bg-primary)] border-r border-[var(--border-subtle)] p-5 flex flex-col z-[60] overflow-y-auto transition-transform duration-300",
        !isOpen && "lg:translate-x-0 -translate-x-full"
      )}>
      {/* Logo */}
      <div className="flex items-center justify-between px-3 py-2 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 55%, #24243e 100%)' }}>
            <img src="/logo-white.png" alt="Pagga" className="w-4.5 h-4.5 object-contain" style={{ width: '18px', height: '18px' }} />
          </div>
          <span className="text-lg font-bold italic tracking-[0.12em] text-white select-none">pagga</span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden icon-btn"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6">
        {navigationStructure.map((section, sectionIndex) => (
          <div key={sectionIndex}>
            {section.label && (
              <div className="px-3 py-2 text-[var(--text-tertiary)] text-xs font-semibold uppercase tracking-wider mb-1">
                {section.label}
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = LucideIcons[item.icon as keyof typeof LucideIcons] as any;
                const isActive = pathname === item.href;

                const iconEl = item.icon === 'Sparkles'
                  ? <img src="/logo-white.png" alt="Pagga" className="w-5 h-5 flex-shrink-0 object-contain" />
                  : <Icon className="w-5 h-5 flex-shrink-0" strokeWidth={2} />;

                // Render disabled item with SOON badge
                if (item.soon) {
                  return (
                    <div
                      key={item.href}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium opacity-50 cursor-not-allowed select-none"
                    >
                      {iconEl}
                      <span className="flex-1 text-gray-500">{item.label}</span>
                      <span className="text-[10px] font-medium tracking-wider uppercase px-2 py-0.5 rounded-full bg-gray-600/40 text-gray-400">
                        SOON
                      </span>
                    </div>
                  );
                }

                // Render active item with Link
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => onClose?.()}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
                      isActive
                        ? 'bg-accent-purple/15 text-accent-purple font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
                    )}
                  >
                    {iconEl}
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <span className={cn(
                        'px-2 py-0.5 rounded-full text-[10px] font-bold',
                        item.badge === 'new'
                          ? 'bg-accent-cyan/20 text-accent-cyan'
                          : 'bg-accent-purple/20 text-accent-purple'
                      )}>
                        {item.badge === 'new' ? 'NEW' : item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
    </>
  );
}
