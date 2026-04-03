import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import { usePrivy } from '@privy-io/react-auth'
import { authenticatePrivy } from '@/api/auth'
import { getMe } from '@/api/users'
import type { BackendUser } from '@/api/users'

interface AuthContextValue {
  isAuthenticated: boolean
  user: ReturnType<typeof usePrivy>['user'] | null
  backendUser: BackendUser | null
  login: () => void
  logout: () => void
  refreshUser: () => Promise<void>
  isLoading: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { ready, authenticated, user, login, logout } = usePrivy()
  const [backendUser, setBackendUser] = useState<BackendUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const authenticateWithBackend = useCallback(async () => {
    if (!user) return

    try {
      let linkedAccountType = 'email'
      let linkedAccountId = ''

      if (user.email?.address) {
        linkedAccountType = 'email'
        linkedAccountId = user.email.address
      } else if (user.google) {
        linkedAccountType = 'google'
        linkedAccountId = user.google.email || user.id
      } else if (user.apple) {
        linkedAccountType = 'apple'
        linkedAccountId = user.apple.email || user.id
      } else if (user.telegram) {
        linkedAccountType = 'telegram'
        linkedAccountId = user.telegram.telegramUserId || user.id
      } else if (user.wallet?.address) {
        linkedAccountType = 'wallet'
        linkedAccountId = user.wallet.address
      } else {
        throw new Error('No linked account found')
      }

      const res = await authenticatePrivy({
        linked_account_type: linkedAccountType,
        linked_account_id: linkedAccountId,
        privy_user_id: user.id,
        privy_wallet_address: user.wallet?.address,
      })

      localStorage.setItem('access_token', res.access_token)
      localStorage.setItem('refresh_token', res.refresh_token)

      const me = await getMe()
      setBackendUser(me)
    } catch (err) {
      console.error('Backend auth error:', err)
      setBackendUser(null)
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    }
  }, [user])

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem('access_token')) return
    try {
      const me = await getMe()
      setBackendUser(me)
    } catch {
      setBackendUser(null)
    }
  }, [])

  useEffect(() => {
    if (!ready) return

    if (authenticated && user) {
      if (localStorage.getItem('access_token')) {
        getMe()
          .then(setBackendUser)
          .catch(() => authenticateWithBackend())
          .finally(() => setIsLoading(false))
      } else {
        authenticateWithBackend().finally(() => setIsLoading(false))
      }
    } else {
      setBackendUser(null)
      setIsLoading(false)
    }
  }, [ready, authenticated, user, authenticateWithBackend])

  const handleLogout = useCallback(async () => {
    await logout()
    setBackendUser(null)
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
  }, [logout])

  const value: AuthContextValue = {
    isAuthenticated: !!backendUser && authenticated,
    user: authenticated ? user : null,
    backendUser,
    login,
    logout: handleLogout,
    refreshUser,
    isLoading: !ready || (authenticated && isLoading),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
