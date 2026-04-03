'use client';

/**
 * Login Button Component
 * Triggers Privy authentication modal
 */

import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { LogIn, Loader2, Wallet, User } from 'lucide-react';

interface LoginButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  className?: string;
}

export function LoginButton({
  variant = 'primary',
  size = 'md',
  showIcon = true,
  className,
}: LoginButtonProps) {
  const { isAuthenticated, isLoading, isAuthenticating, login, user, backendUser } = useAuth();

  // Show loading state
  if (isLoading) {
    return (
      <Button variant={variant} disabled className={className}>
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="ml-2">Loading...</span>
      </Button>
    );
  }

  // Show authenticated state
  if (isAuthenticated && user) {
    return (
      <div className="flex items-center gap-2">
        {showIcon && (
          <>
            {user.wallet?.address ? (
              <Wallet className="w-4 h-4 text-cyan-400" />
            ) : (
              <User className="w-4 h-4 text-purple-400" />
            )}
          </>
        )}
        <span className="text-sm text-gray-300">
          {user.wallet?.address
            ? `${user.wallet.address.slice(0, 6)}...${user.wallet.address.slice(-4)}`
            : user.email?.address || 'Connected'}
        </span>
      </div>
    );
  }

  // Show login button
  return (
    <Button
      variant={variant}
      onClick={login}
      disabled={isAuthenticating}
      className={className}
    >
      {isAuthenticating ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="ml-2">Connecting...</span>
        </>
      ) : (
        <>
          {showIcon && <LogIn className="w-4 h-4" />}
          <span className={showIcon ? 'ml-2' : ''}>Sign In</span>
        </>
      )}
    </Button>
  );
}

export default LoginButton;
