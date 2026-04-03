import { apiClient } from './client'
import type {
  Contract,
  CreateContractRequest,
  UpdateContractRequest,
  ShareContractRequest,
  SignContractRequest,
} from '@/types/contract'

export interface ContractsResponse {
  contracts: Contract[]
}

export interface ContractsByCategoryResponse {
  drafts: Contract[]
  onSigning: Contract[]
  signed: Contract[]
  archived: Contract[]
}

export interface PendingContractItem {
  contract: Contract
  token: string
  sharedAt: string
  expiresAt: string
}

export interface PendingContractsResponse {
  contracts: PendingContractItem[]
  count: number
}

export interface UserSignature {
  userId: string
  signatureData: string
  signedAt: string
}

export interface SignatureData {
  fileHash: string
  signatures: UserSignature[]
}

export async function getAll(): Promise<Contract[]> {
  const { data } = await apiClient.get<ContractsResponse>('/contracts')
  return data.contracts || []
}

export async function getById(id: string): Promise<Contract> {
  const { data } = await apiClient.get<Contract>(`/contracts/${id}`)
  return data
}

export async function create(payload: CreateContractRequest): Promise<Contract> {
  const { data } = await apiClient.post<Contract>('/contracts', payload)
  return data
}

export async function update(id: string, payload: UpdateContractRequest): Promise<Contract> {
  const { data } = await apiClient.put<Contract>(`/contracts/${id}`, payload)
  return data
}

export async function deleteContract(id: string): Promise<void> {
  await apiClient.delete(`/contracts/${id}`)
}

export async function search(params: Record<string, string>): Promise<Contract[]> {
  const { data } = await apiClient.get<ContractsResponse>('/contracts/search', { params })
  return data.contracts || []
}

export async function getByStatus(status: string): Promise<Contract[]> {
  const { data } = await apiClient.get<ContractsResponse>('/contracts/by-status', {
    params: { status },
  })
  return data.contracts || []
}

export async function getByCategory(category?: string): Promise<ContractsByCategoryResponse | Contract[]> {
  const params = category ? { category } : {}
  const { data } = await apiClient.get<ContractsByCategoryResponse | ContractsResponse>(
    '/contracts/by-category',
    { params }
  )
  if (category && 'contracts' in data) {
    return (data as ContractsResponse).contracts
  }
  return data as ContractsByCategoryResponse
}

export async function getPending(): Promise<PendingContractsResponse> {
  const { data } = await apiClient.get<PendingContractsResponse>('/contracts/pending')
  return data
}

export async function getByTemplate(templateId: string): Promise<Contract[]> {
  const { data } = await apiClient.get<ContractsResponse>(`/contracts/template/${templateId}`)
  return data.contracts || []
}

export async function updateStatus(id: string, status: string, fileHash?: string): Promise<void> {
  const body: { status: string; fileHash?: string } = { status }
  if (fileHash) body.fileHash = fileHash
  await apiClient.put(`/contracts/${id}/status`, body)
}

export async function share(id: string, payload: ShareContractRequest): Promise<{ recipients: { email: string; shareLink: string }[] }> {
  const { data } = await apiClient.post(`/contracts/${id}/share`, payload)
  return data
}

export async function publicShare(id: string, ttlDays?: number): Promise<{ shareLink: string }> {
  const { data } = await apiClient.post(`/contracts/${id}/public-share`, { ttlDays })
  return data
}

export async function getSignatures(id: string): Promise<SignatureData> {
  const { data } = await apiClient.get<GetSignaturesResponse | SignatureData>(`/contracts/${id}/signatures`)
  const sigs: SignatureData =
    data && 'contractId' in data && data.signatures
      ? data.signatures
      : (data as SignatureData) ?? { fileHash: '', signatures: [] }
  return {
    fileHash: sigs.fileHash ?? '',
    signatures: sigs.signatures ?? [],
  }
}

export interface GetSignaturesResponse {
  contractId: number
  signatures: SignatureData
}

export async function sign(id: string, payload: SignContractRequest): Promise<SignatureData> {
  const { data } = await apiClient.post<GetSignaturesResponse>(`/contracts/${id}/sign`, payload)
  return data.signatures
}
