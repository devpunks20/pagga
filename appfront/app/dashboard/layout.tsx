'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import AIAssistantWidget from '@/components/chat/AIAssistantWidget';
import { motion } from 'framer-motion';
import { useAuth } from '@/hooks/useAuth';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [hasCheckedAuth, setHasCheckedAuth] = useState(false);
  const [backendAuthReady, setBackendAuthReady] = useState(false);
  const router = useRouter();
  const { isAuthenticated, isReady, isLoading, isAuthenticating, backendToken } = useAuth();

  // Wait for Privy to be ready, then check authentication
  useEffect(() => {
    if (isReady && !isLoading) {
      setHasCheckedAuth(true);

      // Only redirect if we've checked and user is not authenticated with Privy
      if (!isAuthenticated) {
        // Small delay to prevent flash
        const timer = setTimeout(() => {
          router.push('/signup');
        }, 100);
        return () => clearTimeout(timer);
      }
    }
  }, [isReady, isAuthenticated, isLoading, router]);

  // Wait for backend authentication to complete or timeout
  useEffect(() => {
    if (isAuthenticated && hasCheckedAuth) {
      // If backend authentication is in progress, wait for it (with timeout)
      if (isAuthenticating) {
        // Timeout after 5 seconds
        const timeout = setTimeout(() => {
          console.warn('Backend authentication timeout, proceeding anyway');
          setBackendAuthReady(true);
        }, 5000);
        return () => clearTimeout(timeout);
      }

      // Backend auth completed (successfully or failed)
      // We'll allow the page to render either way
      setBackendAuthReady(true);
    }
  }, [isAuthenticated, hasCheckedAuth, isAuthenticating, backendToken]);

  // Show loading state while Privy initializes or backend auth is in progress
  if (!isReady || isLoading || !hasCheckedAuth || (isAuthenticated && !backendAuthReady)) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-gray-400">
            {isAuthenticating ? 'Authenticating...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  // Don't render dashboard until authenticated
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:ml-60">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />
        <motion.main
          className="p-4 md:p-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {children}
        </motion.main>
      </div>
      {/* AI Assistant Widget - appears on all dashboard pages */}
      <AIAssistantWidget />
    </div>
  );
}
