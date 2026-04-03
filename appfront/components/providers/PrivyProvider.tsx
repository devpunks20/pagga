'use client';

/**
 * Privy Authentication Provider
 * Wraps the app with Privy authentication for Web3 login (email, OAuth, wallet)
 */

import { PrivyProvider as BasePrivyProvider } from '@privy-io/react-auth';
import { mainnet, base, baseSepolia } from 'viem/chains';

interface PrivyProviderProps {
  children: React.ReactNode;
}

export function PrivyProvider({ children }: PrivyProviderProps) {
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

  if (!appId) {
    console.warn(
      'NEXT_PUBLIC_PRIVY_APP_ID is not set. Please add it to your .env.local file.\n' +
        'Get your Privy App ID from https://dashboard.privy.io'
    );
    return <>{children}</>;
  }

  return (
    <BasePrivyProvider
      appId={appId}
      config={{
        // Appearance customization
        appearance: {
          theme: 'dark',
          accentColor: '#7C3AED', // Pagga purple
          logo: '/logo.png',
          walletList: [
            // EVM wallets (for Base/Ethereum chains)
            'metamask',
            'coinbase_wallet',
            'rainbow',
            'wallet_connect',
          ],
        },
        // Login methods
        loginMethods: ['email', 'wallet', 'google', 'twitter', 'discord'],
        // Embedded wallet configuration
        embeddedWallets: {
          ethereum: {
            createOnLogin: 'users-without-wallets', // Auto-create wallets for email users
          },
          solana: {
            createOnLogin: 'users-without-wallets', // Auto-create Solana devnet wallets
          },
        },
        // Supported chains (EVM + Solana devnet)
        supportedChains: [mainnet, base, baseSepolia],
        // Legal and branding
        legal: {
          termsAndConditionsUrl: 'https://pagga.io/terms',
          privacyPolicyUrl: 'https://pagga.io/privacy',
        },
        // Additional configuration
        mfa: {
          noPromptOnMfaRequired: false,
        },
      }}
    >
      {children}
    </BasePrivyProvider>
  );
}

export default PrivyProvider;
