import { useState, useEffect } from 'react'
import { PDFViewer, PDFDownloadLink } from '@react-pdf/renderer'
import { ContractPdfDocument } from './ContractPdfDocument'
import * as contractsApi from '@/api/contracts'
import type { Contract, ContractParty } from '@/types/contract'
import type { SignatureData } from '@/api/contracts'

interface Props {
  contract: Contract
  signatures?: SignatureData | null
  onClose: () => void
  isMobile?: boolean
}

function getPartyParams(party: ContractParty): Record<string, unknown> {
  if (!party?.parameters) return {}
  const p = party.parameters as { data?: Record<string, unknown> }
  return (p?.data || p) as Record<string, unknown>
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

export default function ContractDocumentPreview({ contract, signatures: signaturesProp, onClose, isMobile }: Props) {
  const [viewMode, setViewMode] = useState<'html' | 'pdf'>('html')
  const [signatures, setSignatures] = useState<SignatureData | null>(signaturesProp ?? null)

  useEffect(() => {
    if (signaturesProp) {
      setSignatures(signaturesProp)
      return
    }
    contractsApi.getSignatures(contract.externalId).then(setSignatures).catch(() => setSignatures(null))
  }, [contract.externalId, signaturesProp])
  const title =
    (contract.metadata as { title?: string })?.title ||
    (contract.parameters as { title?: string })?.title ||
    `Contract ${contract.externalId.slice(0, 8)}`
  const parties = contract.parties || []
  const params = (contract.parameters as Record<string, unknown>) || {}
  const paramEntries = Object.entries(params).filter(
    ([k]) => !['title', 'documentHash', 'Data'].includes(k) && params[k] != null && typeof params[k] !== 'object'
  )

  const docTitle =
    (contract.metadata as { title?: string })?.title ||
    (contract.parameters as { title?: string })?.title ||
    `Contract_${contract.externalId.slice(0, 8)}`

  const content = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-[var(--color-text-dark)]">Document Preview</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewMode('html')}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg ${
              viewMode === 'html'
                ? 'bg-[var(--color-step-active)] text-white'
                : 'border border-[var(--color-border)] text-[var(--color-text-dark)] hover:bg-[var(--color-bg-block)]'
            }`}
          >
            HTML
          </button>
          <button
            type="button"
            onClick={() => setViewMode('pdf')}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg ${
              viewMode === 'pdf'
                ? 'bg-[var(--color-step-active)] text-white'
                : 'border border-[var(--color-border)] text-[var(--color-text-dark)] hover:bg-[var(--color-bg-block)]'
            }`}
          >
            PDF
          </button>
          <PDFDownloadLink
            document={<ContractPdfDocument contract={contract} signatures={signatures?.signatures} />}
            fileName={`${docTitle.replace(/\s+/g, '_')}.pdf`}
          >
            {({ loading }) => (
              <span className="inline-block px-3 py-1.5 text-sm font-medium rounded-lg border border-[var(--color-button-border)] bg-[var(--color-button)] text-[var(--color-text-dark)] hover:opacity-90 cursor-pointer">
                {loading ? 'Preparing...' : 'Download PDF'}
              </span>
            )}
          </PDFDownloadLink>
        </div>
      </div>
      {viewMode === 'pdf' ? (
        <div className="w-full h-[70vh] min-h-[400px] rounded-lg border border-[var(--color-border)] overflow-hidden">
          <PDFViewer width="100%" height="100%" showToolbar>
            <ContractPdfDocument contract={contract} signatures={signatures?.signatures} />
          </PDFViewer>
        </div>
      ) : (
        <div className="rounded-lg border border-[var(--color-border)] bg-white p-6 text-[var(--color-text-dark)]">
          <h1 className="text-xl font-bold mb-6 pb-4 border-b border-[var(--color-border)]">{title}</h1>

          {parties.length > 0 && (
            <section className="mb-6">
            <h2 className="text-sm font-semibold text-[var(--color-text-secondary)] uppercase tracking-wide mb-3">
              Parties
            </h2>
            <ul className="space-y-3">
              {parties.map((party) => {
                const sig = signatures?.signatures?.find(
                  (s) => s.userId?.toLowerCase() === party.partyId?.toLowerCase() || s.userId === party.partyId
                )
                return (
                  <li key={party.partyId} className="pl-2 border-l-2 border-[var(--color-border)]">
                    <span className="font-medium">{party.partyId}</span>
                    {party.roleName && (
                      <span className="text-sm text-[var(--color-text-secondary)] ml-2">({party.roleName})</span>
                    )}
                    {sig?.signedAt && (
                      <span className="ml-2 text-sm" style={{ color: 'var(--color-status-signed)' }}>
                        Signed: {new Date(sig.signedAt).toLocaleDateString()}
                      </span>
                    )}
                    {Object.keys(getPartyParams(party)).length > 0 && (
                      <ul className="mt-1 text-sm text-[var(--color-text-secondary)] space-y-0.5">
                        {Object.entries(getPartyParams(party)).map(([k, v]) => (
                          <li key={k}>
                            {k}: {formatValue(v)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {paramEntries.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-[var(--color-text-secondary)] uppercase tracking-wide mb-3">
              Parameters
            </h2>
            <dl className="space-y-2">
              {paramEntries.map(([key, value]) => (
                <div key={key} className="flex gap-2">
                  <dt className="font-medium text-[var(--color-text-secondary)] min-w-[120px]">{key}:</dt>
                  <dd>{formatValue(value)}</dd>
                </div>
              ))}
            </dl>
            </section>
          )}

          {parties.length === 0 && paramEntries.length === 0 && (
            <p className="text-sm text-[var(--color-text-secondary)]">No content to display.</p>
          )}
        </div>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-dark)] hover:bg-[var(--color-bg-block)]"
        >
          Close
        </button>
      </div>
    </div>
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 sm:p-0"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-4xl max-h-[90vh] overflow-y-auto relative bg-[var(--color-bg-secondary)] shadow-xl ${
          isMobile ? 'rounded-t-2xl p-6' : 'rounded-xl p-6'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {content}
      </div>
    </div>
  )
}
