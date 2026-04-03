'use client';

import { useState, useEffect } from 'react';
import incorporationApi from '@/lib/api/incorporation';

interface DocumentPreviewModalProps {
  partnerId: string;
  docType: 'certificate' | 'bylaws' | 'board_consent' | 'ss4';
  isOpen: boolean;
  onClose: () => void;
}

const docTypeLabels = {
  certificate: 'Certificate of Incorporation',
  bylaws: 'Bylaws',
  board_consent: 'Board Consent',
  ss4: 'SS-4 EIN Application',
};

export default function DocumentPreviewModal({
  partnerId,
  docType,
  isOpen,
  onClose,
}: DocumentPreviewModalProps) {
  const [htmlContent, setHtmlContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadPreview();
    }
  }, [isOpen, docType]);

  const loadPreview = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const html = await incorporationApi.getDocumentPreview(partnerId, docType);
      setHtmlContent(html);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load preview');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
      <div className="w-full max-w-4xl h-[90vh] bg-[#0B1426] border border-[#1E3A5F] rounded-lg flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#1E3A5F]">
          <h3 className="text-lg font-semibold text-[#F1F5F9]">
            {docTypeLabels[docType]}
          </h3>
          <button
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {isLoading && (
            <div className="flex items-center justify-center h-full">
              <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-[#2DDAB1] border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-[#94A3B8]">Loading preview...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <svg className="w-16 h-16 text-[#EF4444] mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <p className="text-sm text-[#EF4444] mb-2">{error}</p>
                <button
                  onClick={loadPreview}
                  className="text-sm text-[#2DDAB1] hover:text-[#25C4A0]"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          {!isLoading && !error && htmlContent && (
            <div className="bg-white rounded-lg p-8 shadow-lg">
              <div
                className="prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: htmlContent }}
              />
            </div>
          )}

          {!isLoading && !error && !htmlContent && (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-[#64748B]">
                Preview not available. Complete all required fields to generate preview.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#1E3A5F] flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-[#1A2742] border border-[#1E3A5F] text-[#F1F5F9] rounded-lg hover:bg-[#2A3752] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
