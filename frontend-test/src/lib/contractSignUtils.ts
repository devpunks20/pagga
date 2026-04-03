import type { Contract } from '@/types/contract'

export function getContractStatus(contract: Contract | null | undefined): string | undefined {
  if (!contract) return undefined
  const meta = contract.metadata as { status?: string } | undefined
  return meta?.status || contract.status
}

export function canUserSignContract(
  contract: Contract | null | undefined,
  userEmail: string | null | undefined,
  signatures?: { signatures?: Array<{ userId?: string }> } | null
): boolean {
  if (!contract) return false

  const userEmailLower = userEmail ? userEmail.toLowerCase().trim() : null
  if (!userEmailLower) return false

  const status = getContractStatus(contract)
  const isReadyStatus = status === 'READY_FOR_SIGN' || status === 'PARTIALLY_SIGNED'
  if (!isReadyStatus) return false

  const isPartyMember = Boolean(
    contract.parties?.some((p) => p.partyId?.toLowerCase?.()?.trim?.() === userEmailLower)
  )
  if (!isPartyMember) return false

  if (signatures?.signatures) {
    const hasSigned = signatures.signatures.some((sig) => {
      const sigUserId = sig.userId?.toLowerCase?.()?.trim?.()
      return sigUserId === userEmailLower
    })
    if (hasSigned) return false
  }

  return true
}

export function shouldShowSignButton(contract: Contract | null | undefined): boolean {
  if (!contract) return false
  const status = getContractStatus(contract)
  return status === 'READY_FOR_SIGN' || status === 'PARTIALLY_SIGNED'
}

export function getUnsignedPartiesEmails(
  contract: Contract | null | undefined,
  signatures?: { signatures?: Array<{ userId?: string }> } | null
): string[] {
  if (!contract?.parties?.length) return []
  const signedEmails = new Set(
    (signatures?.signatures ?? []).map((s) => s.userId?.toLowerCase?.()?.trim?.()).filter(Boolean)
  )
  return contract.parties
    .map((p) => p.partyId?.trim?.())
    .filter((email): email is string => !!email && !signedEmails.has(email.toLowerCase()))
}

export function shouldShowSendToNextSigner(
  contract: Contract | null | undefined,
  creatorId: string | undefined,
  backendUserId: string | number | null | undefined,
  signatures?: { signatures?: Array<{ userId?: string }> } | null
): boolean {
  if (!contract || !creatorId || backendUserId == null) return false
  const status = getContractStatus(contract)
  const isReadyStatus = status === 'READY_FOR_SIGN' || status === 'PARTIALLY_SIGNED'
  if (!isReadyStatus) return false
  if (String(backendUserId) !== creatorId) return false
  const unsignedEmails = getUnsignedPartiesEmails(contract, signatures)
  return unsignedEmails.length > 0
}
