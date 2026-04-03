import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import type { Contract, ContractParty } from '@/types/contract'
import type { UserSignature } from '@/api/contracts'

/**
 * Generates SHA-256 hash of contract JSON (legacy, for backward compatibility).
 * Use generateDocumentHash for new contracts - it hashes the actual document content.
 */
export function generateContractHash(contract: Contract): string {
  const payload = prepareContractForSigning(contract)
  const json = JSON.stringify(payload, Object.keys(payload).sort())
  const hashBytes = sha256(new TextEncoder().encode(json))
  return bytesToHex(hashBytes)
}

/**
 * Prepares contract data for signing - extracts relevant fields for hash.
 */
export function prepareContractForSigning(contract: Contract): Record<string, unknown> {
  return {
    externalId: contract.externalId,
    templateId: contract.templateId,
    status: contract.status,
    parameters: contract.parameters,
    fileData: contract.fileData,
    parties: contract.parties?.map((p) => ({
      partyId: p.partyId,
      parameters: p.parameters,
      role: p.role,
      roleName: p.roleName,
    })),
  }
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

/**
 * Generates HTML string of the contract document (title, parties, parameters).
 * Used for calculating document hash - signature is bound to this content.
 * Do NOT include signatures in the HTML when computing hash - all signers sign the same document.
 */
export function generateDocumentHTML(
  contract: Contract,
  signatures?: UserSignature[]
): string {
  const title =
    (contract.metadata as { title?: string })?.title ||
    (contract.parameters as { title?: string })?.title ||
    `Contract ${contract.externalId.slice(0, 8)}`

  const parties = contract.parties || []
  const params = (contract.parameters as Record<string, unknown>) || {}
  const paramEntries = Object.entries(params).filter(
    ([k]) => !['title', 'documentHash', 'Data'].includes(k) && params[k] != null && typeof params[k] !== 'object'
  )
  const dataParams = params.Data as Record<string, unknown> | undefined
  const dataEntries = dataParams ? Object.entries(dataParams).filter(([k]) => k !== 'documentHash') : []

  const parts: string[] = []
  parts.push(`<h1>${escapeHtml(title)}</h1>`)

  if (parties.length > 0) {
    parts.push('<section><h2>PARTIES</h2>')
    for (const party of parties) {
      const roleSuffix = party.roleName ? ` (${party.roleName})` : ''
      parts.push(`<div><strong>${escapeHtml(party.partyId)}${escapeHtml(roleSuffix)}</strong>`)
      for (const [k, v] of Object.entries(getPartyParams(party))) {
        parts.push(`<div>${escapeHtml(k)}: ${escapeHtml(formatValue(v))}</div>`)
      }
      const sig = signatures?.find((s) => s.userId?.toLowerCase() === party.partyId?.toLowerCase() || s.userId === party.partyId)
      if (sig?.signedAt) {
        parts.push(`<div>Signed: ${escapeHtml(formatDate(sig.signedAt))}</div>`)
      }
      parts.push('</div>')
    }
    parts.push('</section>')
  }

  if (paramEntries.length > 0 || dataEntries.length > 0) {
    parts.push('<section><h2>PARAMETERS</h2>')
    for (const [key, value] of paramEntries) {
      parts.push(`<div><span>${escapeHtml(key)}:</span> ${escapeHtml(formatValue(value))}</div>`)
    }
    for (const [key, value] of dataEntries) {
      parts.push(`<div><span>${escapeHtml(key)}:</span> ${escapeHtml(formatValue(value))}</div>`)
    }
    parts.push('</section>')
  }

  return parts.join('')
}

/**
 * Generates HTML for hash calculation only (no signatures - document content before signing).
 */
export function generateDocumentHTMLForHash(contract: Contract): string {
  return generateDocumentHTML(contract, undefined)
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' })
  } catch {
    return iso
  }
}

/**
 * Calculates SHA-256 hash of contract document HTML.
 * Used for signing - signature is cryptographically bound to document content.
 */
export function calculateDocumentHash(htmlString: string): string {
  const bytes = new TextEncoder().encode(htmlString)
  const hashBytes = sha256(bytes)
  return bytesToHex(hashBytes)
}

/**
 * Generates document HTML and its hash. Use for "Mark Ready for Sign" and signing.
 * Hash is computed from document WITHOUT signatures so all signers sign the same content.
 */
export function generateDocumentHashAndHTML(contract: Contract): { hash: string; html: string } {
  const html = generateDocumentHTMLForHash(contract)
  const hash = calculateDocumentHash(html)
  return { hash, html }
}
