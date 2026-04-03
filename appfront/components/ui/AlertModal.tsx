'use client';

import { AlertCircle, CheckCircle, Info, XCircle } from 'lucide-react';
import { Button } from './button';

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error';
  confirmText?: string;
}

export function AlertModal({
  isOpen,
  onClose,
  title,
  message,
  type = 'info',
  confirmText = 'OK',
}: AlertModalProps) {
  if (!isOpen) return null;

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-12 h-12 text-green-400" />;
      case 'warning':
        return <AlertCircle className="w-12 h-12 text-yellow-400" />;
      case 'error':
        return <XCircle className="w-12 h-12 text-red-400" />;
      default:
        return <Info className="w-12 h-12 text-blue-400" />;
    }
  };

  const getColors = () => {
    switch (type) {
      case 'success':
        return 'from-black via-black to-green-900/20 border-green-500/30';
      case 'warning':
        return 'from-black via-black to-yellow-900/20 border-yellow-500/30';
      case 'error':
        return 'from-black via-black to-red-900/20 border-red-500/30';
      default:
        return 'from-black via-black to-blue-900/20 border-blue-500/30';
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ minHeight: '100vh', minWidth: '100vw' }}
    >
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={`relative w-full max-w-md mx-auto my-auto bg-gradient-to-br ${getColors()} border-2 rounded-2xl shadow-2xl p-8`}
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-6">{getIcon()}</div>
          <h2 className="text-2xl font-bold mb-4 text-white">{title}</h2>
          <p className="text-gray-300 mb-8 leading-relaxed">{message}</p>
          <Button
            variant="primary"
            onClick={onClose}
            className="w-full"
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}
