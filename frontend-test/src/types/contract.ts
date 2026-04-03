export type ContractStatus =
  | 'DRAFT'
  | 'READY_FOR_SIGN'
  | 'PARTIALLY_SIGNED'
  | 'SIGNED'
  | 'DECLINED'
  | 'EXPIRED'
  | 'CANCELLED'

export interface ContractParty {
  id: number
  partyId: string
  parameters: { data?: Record<string, unknown> } | Record<string, unknown>
  role?: number
  roleName?: string
  type?: string
  levelName?: string
  photoUrl?: string
  contractId?: number
}

export interface Contract {
  id: number
  externalId: string
  templateId: string
  creatorId: string
  signatoriesIds: string[]
  status: ContractStatus
  parameters?: Record<string, unknown>
  fileData?: Record<string, unknown>
  fileHash?: string
  contractKey?: string
  metadata?: Record<string, unknown>
  isShared?: boolean
  parties?: ContractParty[]
  createdAt: string
  updatedAt: string
}

export interface CreateContractPartyInput {
  partyId: string // email as identifier
  parameters: Record<string, unknown> // { firstName?, lastName?, email? }
  role?: number
  roleName?: string
  type?: string // 'individual' | 'company'
  levelName?: string
}

export interface CreateContractRequest {
  templateId: string
  parameters?: Record<string, unknown>
  parties?: CreateContractPartyInput[]
  signatoriesIds?: string[]
  contractKey?: string
}

export interface UpdateContractRequest {
  parameters?: Record<string, unknown>
  status?: string
  fileData?: Record<string, unknown>
  metadata?: Record<string, unknown>
  parties?: CreateContractPartyInput[]
  signatoriesIds?: string[]
}

export interface ShareContractRequest {
  recipientEmails: string[]
  message?: string
  ttlDays?: number
}

export interface SignContractRequest {
  fileHash: string
  signatureData: string
}
