import { PrivyProvider as PrivyProviderBase } from '@privy-io/react-auth'
import type { ReactNode } from 'react'

const appId = import.meta.env.VITE_PRIVY_APP_ID || ''

const config = {
  loginMethods: ['email', 'wallet', 'google', 'apple'] as ('email' | 'wallet' | 'google' | 'apple')[],
  appearance: {
    theme: 'light' as const,
    accentColor: '#6366f1' as `#${string}`,
  },
  embeddedWallets: {
    createOnLogin: 'users-without-wallets' as const,
  },
}

interface Props {
  children: ReactNode
}

export function PrivyProvider({ children }: Props) {
  if (!appId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-red-600">VITE_PRIVY_APP_ID is not configured</p>
      </div>
    )
  }

  return (
    <PrivyProviderBase appId={appId} config={config}>
      {children}
    </PrivyProviderBase>
  )
}
