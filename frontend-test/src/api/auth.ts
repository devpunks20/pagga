import { apiClient } from './client'

export interface PrivyAuthResponse {
  user: {
    id: number
    email?: string
    privyUserId?: string
    privyWalletAddress?: string
    [key: string]: unknown
  }
  access_token: string
  refresh_token: string
  privy_user_id?: string
}

export interface TokenPair {
  access_token: string
  refresh_token: string
}

export async function authenticatePrivy(params: {
  linked_account_type: string
  linked_account_id: string
  privy_user_id: string
  privy_wallet_address?: string
}): Promise<PrivyAuthResponse> {
  const { data } = await apiClient.post<PrivyAuthResponse>('/privy/authenticate', params)
  return data
}

export async function refreshTokens(refreshToken: string): Promise<TokenPair> {
  const { data } = await apiClient.post<TokenPair>('/auth/refresh', {
    refresh_token: refreshToken,
  })
  return data
}
