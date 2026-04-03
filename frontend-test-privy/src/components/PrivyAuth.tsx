import { useState, useEffect } from 'react'
import { usePrivy } from '@privy-io/react-auth'
import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

interface BackendUser {
  id: number
  email?: string
  privyUserId?: string
  privy_user_id?: string
  privyWalletAddress?: string
  privy_wallet_address?: string
  wallet_type?: 'privy' | 'ton'
}

interface BackendAuthResponse {
  user: BackendUser
  access_token: string
  refresh_token: string
  privy_user_id?: string
}

export default function PrivyAuth() {
  const { ready, authenticated, login, logout, user } = usePrivy()
  const [backendData, setBackendData] = useState<BackendAuthResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string>('')

  useEffect(() => {
    if (authenticated && user && !backendData) {
      authenticateWithBackend()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, user])

  const authenticateWithBackend = async () => {
    if (!user) return

    try {
      setLoading(true)
      setError(null)
      setStatus('Authenticating with backend...')

      let linkedAccountType: 'email' | 'google' | 'apple' | 'wallet' | 'twitter' | 'discord' | 'github' | 'telegram' = 'email'
      let linkedAccountID = ''

      if (user.email?.address) {
        linkedAccountType = 'email'
        linkedAccountID = user.email.address
      } else if (user.telegram) {
        linkedAccountType = 'telegram'
        linkedAccountID = user.telegram.telegramUserId || user.id
      } else if (user.wallet?.address) {
        linkedAccountType = 'wallet'
        linkedAccountID = user.wallet.address
      } else if (user.google) {
        linkedAccountType = 'google'
        linkedAccountID = user.google.email || user.id
      } else if (user.apple) {
        linkedAccountType = 'apple'
        linkedAccountID = user.apple.email || user.id
      } else {
        throw new Error('No linked account found')
      }

      const response = await axios.post<BackendAuthResponse>(
        `${API_BASE_URL}/privy/authenticate`,
        {
          linked_account_type: linkedAccountType,
          linked_account_id: linkedAccountID,
          privy_user_id: user.id,
          privy_wallet_address: user.wallet?.address,
        }
      )

      setBackendData(response.data)
      
      localStorage.setItem('access_token', response.data.access_token)
      localStorage.setItem('refresh_token', response.data.refresh_token)
      
      setStatus('Successfully authenticated with backend!')
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string; error?: string } }; message?: string }
      const data = axiosErr.response?.data
      const errorMessage = data?.message || data?.error || axiosErr.message || 'Authentication failed'
      setError(errorMessage)
      setStatus('')
      console.error('Backend authentication error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await logout()
      setBackendData(null)
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      setStatus('Logged out successfully')
      setError(null)
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  if (!ready) {
    return <div className="loading">Loading...</div>
  }

  const walletType = backendData?.user?.wallet_type || backendData?.user?.privyWalletAddress ? 'privy' : 'privy'

  return (
    <div className="auth-container">
      {status && <div className="status success">{status}</div>}
      {error && <div className="status error">{error}</div>}

      {!authenticated ? (
        <button onClick={login} className="btn btn-primary" disabled={loading}>
          {loading ? 'Loading...' : 'Login with Privy'}
        </button>
      ) : (
        <>
          {backendData && (
            <div className="backend-info">
              <h3>Backend Authentication</h3>
              <p><strong>Backend User ID:</strong> <code>{backendData.user.id}</code></p>
              <p><strong>Access Token:</strong> <code>{backendData.access_token.substring(0, 50)}...</code></p>
              <p><strong>Wallet Type:</strong> <code>{walletType}</code></p>
            </div>
          )}
          
          <button onClick={handleLogout} className="btn btn-secondary">
            Logout
          </button>
        </>
      )}
    </div>
  )
}
