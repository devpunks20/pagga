'use client';

/**
 * User Menu Component
 * Shows user info and logout button
 */

import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { LogOut, User, Wallet, Mail, ExternalLink, Settings } from 'lucide-react';
import { useState } from 'react';
import { LogoutModal } from './LogoutModal';
import Link from 'next/link';

export function UserMenu() {
  const router = useRouter();
  const { isAuthenticated, user, backendUser, logout, activeWallet } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (!isAuthenticated || !user) {
    return null;
  }

  const handleLogoutClick = () => {
    setIsOpen(false); // Close dropdown
    setShowLogoutModal(true); // Show confirmation modal
  };

  const handleLogoutConfirm = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      router.push('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      setIsLoggingOut(false);
      setShowLogoutModal(false);
    }
  };

  return (
    <>
      <div className="relative z-[9999]">
        {/* User button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-3 px-4 py-2 rounded-lg border border-white/10 bg-black/20 hover:bg-white/5 transition-all"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-white font-bold text-sm">
            {user.wallet?.address ? (
              <Wallet className="w-4 h-4" />
            ) : user.email?.address ? (
              user.email.address.slice(0, 2).toUpperCase()
            ) : (
              <User className="w-4 h-4" />
            )}
          </div>
          <div className="text-left hidden md:block">
            <div className="text-sm font-medium text-white">
              {user.wallet?.address
                ? `${user.wallet.address.slice(0, 6)}...${user.wallet.address.slice(-4)}`
                : user.email?.address?.split('@')[0] || 'User'}
            </div>
            <div className="text-xs text-gray-400">
              {user.wallet?.address ? 'Wallet Connected' : 'Email Connected'}
            </div>
          </div>
        </button>

        {/* Dropdown menu */}
        {isOpen && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-[9998]"
              onClick={() => setIsOpen(false)}
            />

            {/* Menu — fixed on mobile, absolute on desktop */}
            <div className="fixed inset-x-4 top-16 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 w-auto rounded-xl border border-white/10 bg-black/95 backdrop-blur-xl shadow-2xl z-[9999] animate-in fade-in slide-in-from-top-2 duration-200">
              {/* Header */}
              <div className="p-4 border-b border-white/10">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center flex-shrink-0 text-white font-bold">
                    {user.wallet?.address ? (
                      <Wallet className="w-6 h-6" />
                    ) : user.email?.address ? (
                      <span className="text-lg">{user.email.address.slice(0, 2).toUpperCase()}</span>
                    ) : (
                      <User className="w-6 h-6" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white mb-1 truncate">
                      {backendUser?.email || user.email?.address || user.wallet?.address?.slice(0, 10) + '...' || 'User'}
                    </div>
                    <div className="text-xs text-gray-400">
                      {user.wallet?.address ? 'Wallet Account' : 'Email Account'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Connection info */}
              <div className="p-4 border-b border-white/10 space-y-3">
                {user.email?.address && (
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-white/5">
                    <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                      <Mail className="w-4 h-4 text-purple-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-gray-500 mb-1">Email</div>
                      <div className="text-sm text-white truncate">{user.email.address}</div>
                    </div>
                  </div>
                )}
                {user.wallet?.address && (
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-white/5">
                    <div className="w-8 h-8 rounded-full bg-cyan-500/20 flex items-center justify-center flex-shrink-0">
                      <Wallet className="w-4 h-4 text-cyan-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-gray-500 mb-1">Wallet</div>
                      <div className="text-sm text-white font-mono truncate">
                        {user.wallet.address.slice(0, 10)}...{user.wallet.address.slice(-8)}
                      </div>
                    </div>
                    <a
                      href={`https://etherscan.io/address/${user.wallet.address}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan-400 hover:text-cyan-300 transition-colors"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="p-2">
                <Link href="/dashboard/settings">
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-gray-300 hover:text-white hover:bg-white/5"
                    onClick={() => setIsOpen(false)}
                  >
                    <Settings className="w-4 h-4 mr-2" />
                    Settings
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  onClick={handleLogoutClick}
                  className="w-full justify-start text-red-400 hover:text-red-300 hover:bg-red-500/10"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Logout Confirmation Modal */}
      <LogoutModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleLogoutConfirm}
        isLoggingOut={isLoggingOut}
      />
    </>
  );
}

export default UserMenu;
