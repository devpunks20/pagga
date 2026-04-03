interface Props {
  onConfirm: () => void
  onClose: () => void
  fileHash: string
  isSigning?: boolean
  isMobile?: boolean
  error?: string | null
}

export default function SignContractModal({
  onConfirm,
  onClose,
  fileHash,
  isSigning,
  isMobile,
  error,
}: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 sm:p-0" onClick={onClose}>
      <div
        className={`w-full max-w-md relative bg-[var(--color-bg-secondary)] shadow-xl ${
          isMobile ? 'rounded-t-2xl p-6' : 'rounded-xl p-6'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-[var(--color-text-dark)] mb-4">Sign Contract</h3>
        <p className="text-sm text-[var(--color-text-secondary)] mb-4">
          You will sign the contract hash with your Privy wallet.
        </p>
        <p className="text-xs font-mono break-all mb-4 text-[var(--color-text-secondary)] bg-[var(--color-input-bg)] px-3 py-2 rounded-lg">{fileHash}</p>
        {error && (
          <div className="mb-4 p-3 rounded-lg text-sm" style={{ backgroundColor: 'var(--color-status-declined-bg)', color: 'var(--color-status-declined)' }}>{error}</div>
        )}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSigning}
            className="flex-1 py-2 px-4 rounded-lg font-medium border border-[var(--color-border)] text-[var(--color-text-dark)] bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-block)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSigning}
            className="flex-1 py-2 px-4 rounded-lg font-medium border border-[var(--color-button-border)] bg-[var(--color-button)] text-[var(--color-text-dark)] hover:opacity-90 disabled:opacity-50"
          >
            {isSigning ? 'Signing...' : 'Sign'}
          </button>
        </div>
      </div>
    </div>
  )
}
