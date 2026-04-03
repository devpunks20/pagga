import type { ContractStatus } from '@/types/contract'
import { getContractStatus } from '@/lib/contractSignUtils'
import type { Contract } from '@/types/contract'

const STATUS_STYLES: Record<
  string,
  { bg: string; text: string; label: string }
> = {
  DRAFT: { bg: 'var(--color-status-draft-bg)', text: 'var(--color-status-draft)', label: 'Draft' },
  READY_FOR_SIGN: { bg: 'var(--color-status-ready-bg)', text: 'var(--color-status-ready)', label: 'Ready for Sign' },
  PARTIALLY_SIGNED: { bg: 'var(--color-status-partial-bg)', text: 'var(--color-status-partial)', label: 'Partially Signed' },
  SIGNED: { bg: 'var(--color-status-signed-bg)', text: 'var(--color-status-signed)', label: 'Signed' },
  DECLINED: { bg: 'var(--color-status-declined-bg)', text: 'var(--color-status-declined)', label: 'Declined' },
  EXPIRED: { bg: 'var(--color-status-expired-bg)', text: 'var(--color-status-expired)', label: 'Expired' },
  CANCELLED: { bg: 'var(--color-status-cancelled-bg)', text: 'var(--color-status-cancelled)', label: 'Cancelled' },
}

interface Props {
  contract: Contract | null | undefined
  className?: string
}

export default function ContractStatusBadge({ contract, className = '' }: Props) {
  const status = getContractStatus(contract) as ContractStatus | undefined
  const style = status ? STATUS_STYLES[status] : STATUS_STYLES.DRAFT
  const label = style?.label ?? status ?? 'Unknown'

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}
      style={{
        backgroundColor: style?.bg ?? 'var(--color-status-draft-bg)',
        color: style?.text ?? 'var(--color-status-draft)',
      }}
    >
      {label}
    </span>
  )
}
