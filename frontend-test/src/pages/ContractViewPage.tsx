import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/app/providers/AuthProvider'
import ContractParties from '@/components/ContractParties'
import EditPartyModal from '@/components/EditPartyModal'
import SendForSigningModal from '@/components/SendForSigningModal'
import SignContractModal from '@/components/SignContractModal'
import ContractDocumentPreview from '@/components/ContractDocumentPreview'
import ContractStatusBadge from '@/components/ContractStatusBadge'
import * as contractsApi from '@/api/contracts'
import type { SignatureData } from '@/api/contracts'
import { generateDocumentHashAndHTML } from '@/lib/hashGenerator'
import {
  canUserSignContract,
  shouldShowSignButton,
  shouldShowSendToNextSigner,
  getUnsignedPartiesEmails,
} from '@/lib/contractSignUtils'
import { usePrivySigning } from '@/hooks/usePrivySigning'
import type { Contract, ContractParty } from '@/types/contract'

function getFileHashForSigning(contract: Contract): string {
  if (contract.fileHash) return contract.fileHash
  const meta = contract.metadata as { documentHash?: string; Data?: { documentHash?: string } } | undefined
  if (meta?.documentHash) return meta.documentHash
  if (meta?.Data?.documentHash) return meta.Data.documentHash
  const { hash } = generateDocumentHashAndHTML(contract)
  return hash
}

export default function ContractViewPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { backendUser, user } = useAuth()
  const [contract, setContract] = useState<Contract | null>(null)
  const [signatures, setSignatures] = useState<SignatureData | null>(null)
  const [loading, setLoading] = useState(true)
  const [editParty, setEditParty] = useState<ContractParty | null>(null)
  const [showSendModal, setShowSendModal] = useState(false)
  const [showSignModal, setShowSignModal] = useState(false)
  const [showDocumentPreview, setShowDocumentPreview] = useState(false)
  const [hashCopied, setHashCopied] = useState(false)
  const { signDocumentHash, isSigning, error: signError } = usePrivySigning()

  useEffect(() => {
    if (!id) return
    Promise.all([
      contractsApi.getById(id),
      contractsApi.getSignatures(id).catch(() => ({ fileHash: '', signatures: [] })),
    ])
      .then(([c, sigs]) => {
        setContract(c)
        setSignatures(sigs)
      })
      .catch(() => {
        setContract(null)
        setSignatures(null)
      })
      .finally(() => setLoading(false))
  }, [id])

  const handleUpdateParty = (partyId: string, parameters: Record<string, unknown>) => {
    if (!contract) return
    const getParams = (p: ContractParty) => {
      const x = p.parameters as { data?: Record<string, unknown> }
      return (x?.data || x) as Record<string, unknown>
    }
    const parties = (contract.parties || []).map((p) =>
      p.partyId === partyId
        ? { partyId: p.partyId, parameters, role: p.role, roleName: p.roleName, type: p.type, levelName: p.levelName }
        : { partyId: p.partyId, parameters: getParams(p), role: p.role, roleName: p.roleName, type: p.type, levelName: p.levelName }
    )
    contractsApi
      .update(contract.externalId, { parties })
      .then(setContract)
      .then(() => setEditParty(null))
  }

  const handleSend = (recipientEmails: string[], message?: string, ttlDays?: number) => {
    if (!contract) return
    contractsApi
      .share(contract.externalId, { recipientEmails, message, ttlDays })
      .then(() => setShowSendModal(false))
      .then(() => contractsApi.getById(contract.externalId).then(setContract))
  }

  const handleSignConfirm = async () => {
    if (!contract) return
    const fileHash = getFileHashForSigning(contract)
    const ok = await signDocumentHash(contract.externalId, fileHash)
    if (ok) {
      setShowSignModal(false)
      Promise.all([
        contractsApi.getById(contract.externalId).then(setContract),
        contractsApi.getSignatures(contract.externalId).then(setSignatures),
      ])
    }
  }

  const canEdit = contract?.status === 'DRAFT' && String(backendUser?.id) === contract?.creatorId
  const canSendToNextSigner = shouldShowSendToNextSigner(
    contract,
    contract?.creatorId,
    backendUser?.id,
    signatures
  )
  const unsignedEmails = getUnsignedPartiesEmails(contract, signatures)
  const resolvedEmail =
    (backendUser?.email?.includes('@') ? backendUser.email : null) ?? user?.email?.address ?? backendUser?.email
  const canSign = canUserSignContract(contract, resolvedEmail, signatures)
  const showSignButton = shouldShowSignButton(contract)

  if (loading) return <div className="text-gray-500">Loading...</div>
  if (!contract) return <div className="text-gray-500">Contract not found</div>

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768

  return (
    <div className="p-4">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-[var(--color-text-dark)]">Contract</h1>
        <ContractStatusBadge contract={contract} />
      </div>

      <div className="space-y-6">
        <section className="p-4 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-medium text-[var(--color-text-dark)]">Parties</h2>
            <button
              type="button"
              onClick={() => setShowDocumentPreview(true)}
              className="px-3 py-1.5 text-sm font-medium rounded-lg border border-[var(--color-step-active)] text-[var(--color-step-active)] hover:bg-[var(--color-bg-block)]"
            >
              View Document
            </button>
          </div>
          <ContractParties
            parties={contract.parties || []}
            onEdit={canEdit ? setEditParty : undefined}
            canEdit={canEdit}
          />
        </section>

        <section className="p-4 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)]">
          <h2 className="text-base font-medium text-[var(--color-text-dark)] mb-3">File Hash</h2>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs font-mono text-[var(--color-text-secondary)] break-all bg-[var(--color-input-bg)] px-3 py-2 rounded-lg">
              {getFileHashForSigning(contract)}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(getFileHashForSigning(contract))
                setHashCopied(true)
                setTimeout(() => setHashCopied(false), 2000)
              }}
              className="px-3 py-2 text-sm font-medium rounded-lg border border-[var(--color-border)] text-[var(--color-text-dark)] hover:bg-[var(--color-bg-block)]"
            >
              {hashCopied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </section>

        <section className="p-4 rounded-xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)]">
          <h2 className="text-base font-medium text-[var(--color-text-dark)] mb-3">Signatures</h2>
          {contract.parties && contract.parties.length > 0 ? (
            <div className="space-y-2">
              {contract.parties.map((party) => {
                const sig = signatures?.signatures?.find(
                  (s) => s.userId?.toLowerCase() === party.partyId?.toLowerCase() || s.userId === party.partyId
                )
                return (
                  <div
                    key={party.partyId}
                    className="flex items-center justify-between py-2 border-b border-[var(--color-border)] last:border-0"
                  >
                    <span className="font-medium text-[var(--color-text-dark)]">{party.partyId}</span>
                    {sig ? (
                      <span className="text-sm" style={{ color: 'var(--color-status-signed)' }}>
                        Signed {sig.signedAt ? new Date(sig.signedAt).toLocaleDateString() : ''}
                      </span>
                    ) : (
                      <span className="text-sm text-[var(--color-text-secondary)]">Pending</span>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No parties yet</p>
          )}
        </section>

        <div className="flex flex-wrap gap-3">
          {(canEdit || canSendToNextSigner) && (
            <button
              onClick={() => setShowSendModal(true)}
              className="px-4 py-2 rounded-lg font-medium border border-[var(--color-button-border)] bg-[var(--color-button)] text-[var(--color-text-dark)] hover:opacity-90"
            >
              Send for Signing
            </button>
          )}
          {canEdit && (
            <button
              onClick={() => {
                const { hash } = generateDocumentHashAndHTML(contract)
                contractsApi
                  .updateStatus(contract.externalId, 'READY_FOR_SIGN', hash)
                  .then(() => contractsApi.getById(contract.externalId).then(setContract))
              }}
              className="px-4 py-2 rounded-lg font-medium border border-[var(--color-border)] text-[var(--color-text-dark)] bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-block)]"
            >
              Mark Ready for Sign
            </button>
          )}
          {canSign && showSignButton && (
            <button
              onClick={() => setShowSignModal(true)}
              className="px-4 py-2 rounded-lg font-medium border border-[var(--color-button-border)] bg-[var(--color-button)] text-[var(--color-text-dark)] hover:opacity-90"
            >
              Sign Contract
            </button>
          )}
          <button
            onClick={() => navigate(-1)}
            className="px-4 py-2 rounded-lg font-medium border border-[var(--color-border)] text-[var(--color-text-dark)] bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-block)]"
          >
            Back
          </button>
        </div>
      </div>

      {editParty && (
        <EditPartyModal
          party={editParty}
          onSave={handleUpdateParty}
          onClose={() => setEditParty(null)}
          isMobile={isMobile}
        />
      )}
      {showSendModal && (
        <SendForSigningModal
          onSend={handleSend}
          onClose={() => setShowSendModal(false)}
          isMobile={isMobile}
          initialEmails={canSendToNextSigner ? unsignedEmails : undefined}
        />
      )}
      {showDocumentPreview && (
        <ContractDocumentPreview
          contract={contract}
          signatures={signatures}
          onClose={() => setShowDocumentPreview(false)}
          isMobile={isMobile}
        />
      )}
      {showSignModal && (
        <SignContractModal
          fileHash={getFileHashForSigning(contract)}
          onConfirm={handleSignConfirm}
          onClose={() => setShowSignModal(false)}
          isSigning={isSigning}
          isMobile={isMobile}
          error={signError}
        />
      )}
    </div>
  )
}
