'use client';

import React, { useEffect } from 'react';
import { CheckCircle, AlertTriangle, Info, Trash2, X, ShieldAlert } from 'lucide-react';

export interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  type?: 'success' | 'error' | 'danger' | 'warning' | 'info';
  confirmText?: string;
  onConfirm?: () => void;
  cancelText?: string;
  onCancel?: () => void;
  isLoading?: boolean;
}

const CONFIGS = {
  danger: {
    icon: <Trash2 className="w-7 h-7 text-red-400" />,
    iconBg: 'bg-red-500/10 border border-red-500/20',
    headerGradient: 'from-red-600 via-rose-600 to-red-500',
    glow: 'shadow-[0_0_60px_rgba(239,68,68,0.15)]',
    confirmClass: 'bg-red-600 hover:bg-red-500 text-white border-0',
    accentColor: 'text-red-400',
    ring: 'ring-1 ring-red-500/20',
  },
  error: {
    icon: <ShieldAlert className="w-7 h-7 text-red-400" />,
    iconBg: 'bg-red-500/10 border border-red-500/20',
    headerGradient: 'from-red-600 to-rose-600',
    glow: 'shadow-[0_0_60px_rgba(239,68,68,0.15)]',
    confirmClass: 'bg-red-600 hover:bg-red-500 text-white border-0',
    accentColor: 'text-red-400',
    ring: 'ring-1 ring-red-500/20',
  },
  warning: {
    icon: <AlertTriangle className="w-7 h-7 text-amber-400" />,
    iconBg: 'bg-amber-500/10 border border-amber-500/20',
    headerGradient: 'from-amber-500 to-orange-500',
    glow: 'shadow-[0_0_60px_rgba(245,158,11,0.15)]',
    confirmClass: 'bg-amber-500 hover:bg-amber-400 text-black border-0',
    accentColor: 'text-amber-400',
    ring: 'ring-1 ring-amber-500/20',
  },
  success: {
    icon: <CheckCircle className="w-7 h-7 text-emerald-400" />,
    iconBg: 'bg-emerald-500/10 border border-emerald-500/20',
    headerGradient: 'from-emerald-500 to-teal-500',
    glow: 'shadow-[0_0_60px_rgba(16,185,129,0.15)]',
    confirmClass: 'bg-emerald-600 hover:bg-emerald-500 text-white border-0',
    accentColor: 'text-emerald-400',
    ring: 'ring-1 ring-emerald-500/20',
  },
  info: {
    icon: <Info className="w-7 h-7 text-purple-400" />,
    iconBg: 'bg-purple-500/10 border border-purple-500/20',
    headerGradient: 'from-purple-600 to-cyan-600',
    glow: 'shadow-[0_0_60px_rgba(147,51,234,0.15)]',
    confirmClass: 'bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 text-white border-0',
    accentColor: 'text-purple-400',
    ring: 'ring-1 ring-purple-500/20',
  },
};

export function AlertModal({
  isOpen,
  onClose,
  title,
  message,
  type = 'info',
  confirmText = 'Confirm',
  onConfirm,
  cancelText = 'Cancel',
  onCancel,
  isLoading = false,
}: AlertModalProps) {
  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cfg = CONFIGS[type];

  const handleConfirm = () => {
    onConfirm?.();
    if (!isLoading) onClose();
  };

  const handleCancel = () => {
    onCancel?.();
    onClose();
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-md z-[9998] animate-in fade-in duration-150"
        onClick={handleCancel}
      />

      {/* Modal */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm z-[9999] px-4 animate-in fade-in zoom-in-95 duration-200">
        <div className={`relative rounded-2xl bg-[#0F1B2E] border border-white/10 ${cfg.glow} ${cfg.ring} overflow-hidden`}>

          {/* Top gradient bar */}
          <div className={`h-[3px] w-full bg-gradient-to-r ${cfg.headerGradient}`} />

          {/* Close button */}
          <button
            onClick={handleCancel}
            className="absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center text-[#64748B] hover:text-white hover:bg-white/10 transition-all"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="p-7 pt-6">
            {/* Icon */}
            <div className={`w-14 h-14 rounded-2xl ${cfg.iconBg} flex items-center justify-center mb-5`}>
              {cfg.icon}
            </div>

            {/* Title */}
            {title && (
              <h3 className="text-lg font-semibold text-white mb-2 leading-snug">
                {title}
              </h3>
            )}

            {/* Message */}
            <p className="text-[#94A3B8] text-sm leading-relaxed mb-6">
              {message}
            </p>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={handleCancel}
                className="flex-1 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-[#94A3B8] hover:bg-white/10 hover:text-white text-sm font-medium transition-all"
              >
                {cancelText}
              </button>
              <button
                onClick={handleConfirm}
                disabled={isLoading}
                className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${cfg.confirmClass}`}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                    Working...
                  </span>
                ) : confirmText}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// Programmatic hook
export function useAlertModal() {
  const [modalState, setModalState] = React.useState<Omit<AlertModalProps, 'isOpen' | 'onClose'> | null>(null);

  const showAlert = (props: Omit<AlertModalProps, 'isOpen' | 'onClose'>) => {
    setModalState(props);
  };

  const closeAlert = () => {
    setModalState(null);
  };

  return {
    AlertModal: modalState ? (
      <AlertModal
        {...modalState}
        isOpen={true}
        onClose={closeAlert}
      />
    ) : null,
    showAlert,
    closeAlert,
  };
}
