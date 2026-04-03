import { apiClient } from './client'

export interface BackendUser {
  id: number
  email?: string
  emailVerified?: boolean
  privyUserId?: string
  privyWalletAddress?: string
  firstName?: string
  lastName?: string
  username?: string
  photoUrl?: string
  contractsRemaining?: number
  createdAt?: string
  updatedAt?: string
}

export interface UserStatus {
  contractsRemaining?: number
  [key: string]: unknown
}

export async function getMe(): Promise<BackendUser> {
  const { data } = await apiClient.get<BackendUser>('/users/me')
  return data
}

export async function getMeStatus(): Promise<UserStatus> {
  const { data } = await apiClient.get<UserStatus>('/users/me/status')
  return data
}
