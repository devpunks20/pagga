'use client';

import { useState, useEffect } from 'react';
import { Search, Settings, Moon, Sun, Menu } from 'lucide-react';
import { useTheme } from 'next-themes';
import { UserMenu } from '@/components/auth/UserMenu';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';
import { GlobalSearch } from '@/components/search/GlobalSearch';

interface TopbarProps {
  onMenuClick?: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const { theme, setTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);

  // Cmd+K / Ctrl+K to open search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="sticky top-0 lg:left-60 left-0 right-0 h-16 bg-[var(--bg-primary)]/80 backdrop-blur-2xl border-b border-[var(--border-subtle)] px-4 md:px-8 flex items-center gap-3 md:gap-4 z-[61]">
      {/* Mobile menu button */}
      <button
        onClick={onMenuClick}
        className="lg:hidden icon-btn"
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Logo — visible on mobile (sidebar hidden), hidden on desktop (sidebar shows it) */}
      <div className="flex items-center gap-2 lg:hidden">
        <img
          src="/logo.png"
          alt="Pagga"
          className="w-7 h-7 rounded-lg"
        />
        <span className="text-base font-bold text-[var(--text-primary)]">Pagga</span>
      </div>

      {/* Search bar - Click to open global search */}
      <button
        onClick={() => setSearchOpen(true)}
        className="flex-1 max-w-md relative hidden md:flex items-center gap-3 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 transition-all border border-white/10 text-left group"
      >
        <Search className="w-4 h-4 text-gray-400 group-hover:text-gray-300" />
        <span className="text-gray-500 group-hover:text-gray-400 text-sm">
          Search: names, emails, companies, invoices, phone numbers...
        </span>
        <kbd className="ml-auto px-2 py-1 bg-white/5 rounded border border-white/10 text-xs text-gray-500 font-mono">
          ⌘K
        </kbd>
      </button>

      {/* Actions */}
      <div className="flex items-center gap-3 ml-auto relative z-[9999]">
        {/* Theme toggle */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="icon-btn"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        {/* Notifications */}
        <NotificationDropdown />

        {/* Settings */}
        <button className="icon-btn" aria-label="Settings">
          <Settings className="w-5 h-5" />
        </button>

        {/* User Menu with Sign Out */}
        <UserMenu />
      </div>

      {/* Global Search Modal */}
      <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
