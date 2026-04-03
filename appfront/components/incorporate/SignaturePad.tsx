'use client';

interface SignaturePadProps {
  signatureName: string;
  onChange: (name: string) => void;
}

export default function SignaturePad({ signatureName, onChange }: SignaturePadProps) {
  return (
    <div className="bg-[#1A2742] border border-[#1E3A5F] rounded-lg p-6">
      <h4 className="text-sm font-medium text-[#F1F5F9] mb-4">Electronic Signature</h4>

      <div className="mb-4">
        <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
          Type your full legal name
        </label>
        <input
          type="text"
          value={signatureName}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-4 py-2 bg-[#111B2E] border border-[#1E3A5F] rounded-lg text-[#F1F5F9] focus:border-[#2DDAB1] focus:outline-none"
          placeholder="John Doe"
        />
      </div>

      {/* Signature Preview */}
      {signatureName && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-[#F1F5F9] mb-2">
            Signature preview
          </label>
          <div className="bg-white rounded-lg p-6 border-2 border-dashed border-[#1E3A5F] min-h-[100px] flex items-center justify-center">
            <span
              className="text-4xl text-[#2DDAB1]"
              style={{ fontFamily: 'Caveat, cursive' }}
            >
              {signatureName}
            </span>
          </div>
        </div>
      )}

      {/* Legal Disclaimer */}
      <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-lg p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 mt-0.5">
            <svg className="w-5 h-5 text-[#2DDAB1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h5 className="text-sm font-semibold text-[#F1F5F9] mb-1">
              Legally Binding Electronic Signature
            </h5>
            <p className="text-xs text-[#64748B] leading-relaxed">
              By typing your name above, you agree that this constitutes your legal electronic signature
              under the U.S. ESIGN Act of 2000 and has the same legal effect as a handwritten signature.
              This signature will be applied to all incorporation documents.
            </p>
          </div>
        </div>
      </div>

      {/* Timestamp Info */}
      <div className="mt-4 flex items-center gap-2 text-xs text-[#64748B]">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>
          Signature timestamp and IP address will be recorded for authenticity
        </span>
      </div>
    </div>
  );
}
