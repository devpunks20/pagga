'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import incorporationApi from '@/lib/api/incorporation';
import type { IncorporationDocument } from '@/lib/types/incorporation';

export default function IncorporationCompletePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const partnerId = resolvedParams.id;
  const router = useRouter();
  const [documents, setDocuments] = useState<IncorporationDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDocuments();
  }, [partnerId]);

  const loadDocuments = async () => {
    try {
      const { documents: docs } = await incorporationApi.getDocuments(partnerId);
      setDocuments(docs);
    } catch (error) {
      console.error('Failed to load documents:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const downloadDocument = async (docId: string, filename: string) => {
    try {
      const blob = await incorporationApi.downloadDocument(partnerId, docId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  const downloadAllDocuments = async () => {
    try {
      await incorporationApi.downloadAllDocuments(partnerId);
    } catch (error) {
      console.error('Failed to download all documents:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#2DDAB1] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[#94A3B8]">Loading your documents...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-4xl mx-auto">
        {/* Success Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-[#2DDAB1]/10 border-2 border-[#2DDAB1] rounded-full mb-6">
            <svg className="w-10 h-10 text-[#2DDAB1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-[#F1F5F9] mb-3">
            Incorporation Documents Generated!
          </h1>
          <p className="text-lg text-[#94A3B8] mb-2">
            Your incorporation documents are ready for download.
          </p>
          <p className="text-sm text-[#64748B]">
            We'll file these documents with the state within 1-3 business days.
          </p>
        </div>

        {/* Download All Button */}
        <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#F1F5F9] mb-1">
                Download All Documents
              </h2>
              <p className="text-sm text-[#64748B]">
                Get all {documents.length} documents in one click
              </p>
            </div>
            <button
              onClick={downloadAllDocuments}
              className="px-6 py-3 bg-[#2DDAB1] text-[#0B1426] font-medium rounded-lg hover:bg-[#25C4A0] transition-colors flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download All
            </button>
          </div>
        </div>

        {/* Individual Documents */}
        <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-[#F1F5F9] mb-4">Individual Documents</h2>
          <div className="space-y-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="bg-[#1A2742] border border-[#1E3A5F] rounded-lg p-4 flex items-center justify-between hover:border-[#2DDAB1]/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#2DDAB1]/10 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-[#2DDAB1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">{doc.filename}</p>
                    <p className="text-xs text-[#64748B]">
                      {doc.document_type.replace('_', ' ').toUpperCase()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => downloadDocument(doc.id, doc.filename)}
                  className="px-4 py-2 text-sm bg-[#111B2E] border border-[#1E3A5F] text-[#2DDAB1] rounded-lg hover:bg-[#1A2742] transition-colors"
                >
                  Download
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* What's Next Section */}
        <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-[#F1F5F9] mb-4">What's Next?</h2>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 rounded-full flex items-center justify-center text-sm font-semibold text-[#2DDAB1]">
                1
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#F1F5F9] mb-1">
                  State Filing (1-3 business days)
                </h3>
                <p className="text-sm text-[#64748B]">
                  We'll file your Certificate of Incorporation with the state. You'll receive confirmation when approved.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 rounded-full flex items-center justify-center text-sm font-semibold text-[#2DDAB1]">
                2
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#F1F5F9] mb-1">
                  Apply for EIN
                </h3>
                <p className="text-sm text-[#64748B]">
                  Use the SS-4 form we generated to apply for your Tax ID (EIN) at{' '}
                  <a href="https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online" target="_blank" className="text-[#2DDAB1] hover:underline">
                    irs.gov
                  </a>
                  . Takes 5-10 minutes.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 rounded-full flex items-center justify-center text-sm font-semibold text-[#2DDAB1]">
                3
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#F1F5F9] mb-1">
                  Update Partner Profile
                </h3>
                <p className="text-sm text-[#64748B]">
                  Add your new company details (name, EIN, formation date) to your partner profile.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 bg-[#2DDAB1]/10 border border-[#2DDAB1]/30 rounded-full flex items-center justify-center text-sm font-semibold text-[#2DDAB1]">
                4
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#F1F5F9] mb-1">
                  Open Business Bank Account
                </h3>
                <p className="text-sm text-[#64748B]">
                  Use your Certificate of Incorporation and EIN to open a business bank account. We recommend Mercury, Brex, or your local bank.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4">
          <button
            onClick={() => router.push(`/dashboard/partners/${partnerId}`)}
            className="flex-1 px-6 py-3 bg-[#2DDAB1] text-[#0B1426] font-medium rounded-lg hover:bg-[#25C4A0] transition-colors"
          >
            Back to Partner Profile
          </button>
          <button
            onClick={() => router.push('/dashboard')}
            className="flex-1 px-6 py-3 bg-[#1A2742] border border-[#1E3A5F] text-[#F1F5F9] font-medium rounded-lg hover:bg-[#2A3752] transition-colors"
          >
            Go to Dashboard
          </button>
        </div>

        {/* Support Note */}
        <div className="mt-8 text-center">
          <p className="text-sm text-[#64748B]">
            Questions or need help? Contact us at{' '}
            <a href="mailto:support@pagga.io" className="text-[#2DDAB1] hover:underline">
              support@pagga.io
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
