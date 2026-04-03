'use client';

/**
 * Custom Authentication Hook
 * Integrates Privy authentication with Pagga backend
 */

import { usePrivy, useWallets } from '@privy-io/react-auth';
import { useEffect, useState, useCallback, useRef } from 'react';
import { authService } from '@/lib/api';
import type { User, PrivyAuthRequest } from '@/types/api';

export interface UseAuthReturn {
  // Privy state
  isAuthenticated: boolean;
  isReady: boolean;
  user: any; // Privy user object

  // Backend state
  backendUser: User | null;
  backendToken: string | null;

  // Loading states
  isLoading: boolean;
  isAuthenticating: boolean;

  // Actions
  login: () => void;
  logout: () => Promise<void>;
  authenticateBackend: () => Promise<void>;

  // Wallet info
  wallets: any[];
  activeWallet: any;
}

/**
 * Custom authentication hook that combines Privy and backend auth
 */
export function useAuth(): UseAuthReturn {
  const {
    ready: isReady,
    authenticated: isAuthenticated,
    user,
    login,
    logout: privyLogout,
    getAccessToken,
  } = usePrivy();

  const { wallets } = useWallets();
  const [backendUser, setBackendUser] = useState<User | null>(null);
  const [backendToken, setBackendToken] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Track if we've attempted authentication to prevent infinite loops
  const hasAttemptedAuth = useRef(false);

  /**
   * Authenticate with backend after Privy login
   */
  const authenticateBackend = useCallback(async () => {
    if (!user || !isAuthenticated) {
      return;
    }

    // Prevent duplicate authentication attempts
    if (hasAttemptedAuth.current) {
      return;
    }

    try {
      setIsAuthenticating(true);
      hasAttemptedAuth.current = true;

      // Determine the primary linked account (email, wallet, or OAuth)
      let linkedAccountId = '';
      let linkedAccountType = '';

      // Priority: email > OAuth providers > wallet
      // Email MUST come first so the JWT user_id is always the email,
      // even if Privy auto-created an embedded EVM wallet for this user.
      if (user.email?.address) {
        linkedAccountId = user.email.address;
        linkedAccountType = 'email';
      } else if (user.google?.email) {
        linkedAccountId = user.google.email;
        linkedAccountType = 'google';
      } else if (user.twitter?.username) {
        linkedAccountId = user.twitter.username;
        linkedAccountType = 'twitter';
      } else if (user.discord?.email) {
        linkedAccountId = user.discord.email;
        linkedAccountType = 'discord';
      } else if (user.wallet?.address) {
        linkedAccountId = user.wallet.address;
        linkedAccountType = 'wallet';
      } else {
        console.error('No valid linked account found for user');
        return;
      }

      // Build auth request per backend API spec
      const authRequest: PrivyAuthRequest = {
        linked_account_id: linkedAccountId,
        linked_account_type: linkedAccountType,
        privy_user_id: user.id,
      };

      // Prefer embedded Solana wallet (used for Pagga payments), fall back to connected EVM wallet
      const solanaLinkedWallet = user.linkedAccounts?.find(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (a: any) => a.type === 'wallet' && a.chainType === 'solana'
      ) as { address?: string } | undefined;
      const solanaAddress = solanaLinkedWallet?.address;
      if (solanaAddress) {
        authRequest.privy_wallet_address = solanaAddress;
      } else if (user.wallet?.address) {
        authRequest.privy_wallet_address = user.wallet.address;
      }

      console.log('Authenticating with backend:', {
        account_type: linkedAccountType,
        account_id: linkedAccountId.substring(0, 10) + '...',
        privy_user_id: user.id,
      });

      // Authenticate with backend
      const response = await authService.authenticateWithPrivy(authRequest);

      // Store user and token
      setBackendUser(response.user);
      setBackendToken(response.access_token);

      console.log('Backend authentication successful:', response.user);
    } catch (error) {
      // Silently fail - backend auth is optional, Privy auth works standalone
      if (process.env.NODE_ENV === 'development') {
        console.warn('[Auth] Backend authentication unavailable, using Privy auth only');
      }
      // Don't throw - allow user to continue with Privy auth only
    } finally {
      setIsAuthenticating(false);
    }
  }, [user, isAuthenticated]);

  /**
   * Logout from both Privy and backend
   */
  const logout = useCallback(async () => {
    // Clear backend tokens
    authService.logout();
    setBackendUser(null);
    setBackendToken(null);

    // Reset auth attempt tracker so user can authenticate again after re-login
    hasAttemptedAuth.current = false;

    // Logout from Privy
    await privyLogout();
  }, [privyLogout]);

  /**
   * Auto-authenticate with backend when Privy auth completes
   */
  useEffect(() => {
    if (isReady && isAuthenticated && !backendToken && !isAuthenticating) {
      authenticateBackend();
    }
    // Note: authenticateBackend is intentionally excluded from deps to prevent infinite loop
    // The function is stable (useCallback) and has internal guards (hasAttemptedAuth ref)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, isAuthenticated, backendToken, isAuthenticating]);

  /**
   * Check for existing backend token on mount
   */
  useEffect(() => {
    const existingToken = authService.getAccessToken();
    if (existingToken) {
      setBackendToken(existingToken);
    }
    setIsLoading(false);
  }, []);

  return {
    // Privy state
    isAuthenticated,
    isReady,
    user,

    // Backend state
    backendUser,
    backendToken,

    // Loading states
    isLoading: isLoading || !isReady,
    isAuthenticating,

    // Actions
    login,
    logout,
    authenticateBackend,

    // Wallet info
    wallets,
    activeWallet: wallets[0] || null,
  };
}

export default useAuth;
