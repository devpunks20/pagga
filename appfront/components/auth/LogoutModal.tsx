'use client';

/**
 * Beautiful Logout Confirmation Modal
 * Replaces browser confirm() with custom styled modal
 */

import { AlertCircle, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface LogoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoggingOut: boolean;
}

export function LogoutModal({ isOpen, onClose, onConfirm, isLoggingOut }: LogoutModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ minHeight: '100vh', minWidth: '100vw' }}>
      {/* Backdrop with blur */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={isLoggingOut ? undefined : onClose}
        style={{ minHeight: '100vh', minWidth: '100vw' }}
      />

      {/* Modal - Centered properly */}
      <div className="relative w-full max-w-md mx-auto my-auto bg-gradient-to-br from-black via-black to-red-900/20 border-2 border-red-500/30 rounded-2xl shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="p-8 text-center">
          {/* Icon */}
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-red-500/20 to-orange-500/20 border-2 border-red-500/40 flex items-center justify-center">
              <AlertCircle className="w-10 h-10 text-red-400" />
            </div>
          </div>

          {/* Title */}
          <h2 className="text-3xl font-bold text-white mb-4">
            Sign Out?
          </h2>

          {/* Description */}
          <p className="text-gray-400 mb-8 text-base leading-relaxed">
            Are you sure you want to sign out of your account? You'll need to sign in again to access your dashboard.
          </p>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={isLoggingOut}
              className="w-full sm:w-auto sm:min-w-[140px] h-12 text-base font-semibold"
            >
              Cancel
            </Button>
            <Button
              variant="ghost"
              onClick={onConfirm}
              disabled={isLoggingOut}
              className="w-full sm:w-auto sm:min-w-[140px] h-12 bg-red-500/15 text-red-400 hover:bg-red-500/25 hover:text-red-300 border-2 border-red-500/30 font-semibold text-base"
            >
              {isLoggingOut ? (
                <>
                  <div className="animate-spin w-5 h-5 border-2 border-red-400 border-t-transparent rounded-full mr-2" />
                  Signing out...
                </>
              ) : (
                <>
                  <LogOut className="w-5 h-5 mr-2" />
                  Sign Out
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LogoutModal;
