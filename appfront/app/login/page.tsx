'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isReady, login, isLoading } = useAuth();

  // Redirect to dashboard if already authenticated
  useEffect(() => {
    if (isReady && isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isReady, isAuthenticated, router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-6">
            <img
              src="https://pagga.io/logo-circle-128.png"
              alt="Pagga Logo"
              className="w-12 h-12 rounded-lg"
            />
            <span className="text-3xl font-bold bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">
              Pagga
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Welcome Back</h1>
          <p className="text-gray-400">Sign in to continue to your dashboard</p>
        </div>

        {/* Login Card */}
        <Card className="border-2 border-purple-500/20 bg-black/40 backdrop-blur-xl">
          <CardContent className="pt-8 pb-8">
            <Button
              variant="primary"
              size="lg"
              className="w-full mb-6"
              onClick={login}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
                  Loading...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>

            <div className="text-center text-sm text-gray-500 mb-6">
              Sign in with email, wallet, Google, Twitter, or Discord
            </div>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-black/40 text-gray-500">New to Pagga?</span>
              </div>
            </div>

            <a href="/signup">
              <Button variant="secondary" size="lg" className="w-full">
                Create Account
              </Button>
            </a>
          </CardContent>
        </Card>

        {/* Footer Links */}
        <div className="text-center mt-6 text-sm text-gray-500">
          <a href="https://pagga.io" className="hover:text-white">
            Learn More
          </a>
          {' • '}
          <a href="/help" className="hover:text-white">
            Help
          </a>
          {' • '}
          <a href="/privacy" className="hover:text-white">
            Privacy
          </a>
        </div>
      </div>
    </div>
  );
}
