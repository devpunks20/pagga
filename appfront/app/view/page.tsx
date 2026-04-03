'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { contractsService } from '@/lib/api';
import type { Contract } from '@/types/api';
import { FileText, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

function ViewContractContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [contract, setContract] = useState<Contract | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const token = searchParams.get('token');
  const email = searchParams.get('email');

  useEffect(() => {
    async function loadContract() {
      if (!token) {
        setError('Invalid or missing token');
        setLoading(false);
        return;
      }

      try {
        // Try to fetch contract using the share token
        // This would require a new API method to get contract by share token
        // For now, redirect to login and then to the contract

        // Check if user is logged in by trying to get current user
        // Note: getCurrentUser method not available, always redirect to signup
        const user = null;

        if (user) {
          // User is logged in, we can redirect them to the dashboard
          // We need to get the contract ID from the token first
          // For now, let's show an error and ask them to use the dashboard
          setError('Please access this contract from your dashboard');
        } else {
          // User not logged in, redirect to signup/login with return URL
          const returnUrl = encodeURIComponent(`/view?token=${token}${email ? `&email=${email}` : ''}`);
          router.push(`/signup?returnUrl=${returnUrl}`);
        }
      } catch (err) {
        console.error('Error loading contract:', err);
        setError('Failed to load contract. The link may be invalid or expired.');
      } finally {
        setLoading(false);
      }
    }

    loadContract();
  }, [token, email, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-purple-400 animate-spin mx-auto mb-4" />
          <p className="text-white text-lg">Loading contract...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20">
          <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white text-center mb-4">
            Unable to Load Contract
          </h1>
          <p className="text-gray-300 text-center mb-6">{error}</p>
          <div className="flex gap-3 justify-center">
            <Button
              onClick={() => router.push('/signup')}
              className="bg-gradient-to-r from-purple-500 to-cyan-500 hover:from-purple-600 hover:to-cyan-600"
            >
              Sign In
            </Button>
            <Button
              onClick={() => router.push('/dashboard/legal')}
              variant="secondary"
              className="border-white/20 text-white hover:bg-white/10"
            >
              Go to Dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20">
        <FileText className="w-16 h-16 text-purple-400 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white text-center mb-4">
          Contract Access Required
        </h1>
        <p className="text-gray-300 text-center mb-6">
          To view and sign this contract, please sign in to your Pagga account.
        </p>
        <div className="flex gap-3 justify-center">
          <Button
            onClick={() => {
              const returnUrl = encodeURIComponent(`/view?token=${token}${email ? `&email=${email}` : ''}`);
              router.push(`/signup?returnUrl=${returnUrl}`);
            }}
            className="bg-gradient-to-r from-purple-500 to-cyan-500 hover:from-purple-600 hover:to-cyan-600"
          >
            Sign In to Continue
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ViewContractPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-purple-400 animate-spin" />
      </div>
    }>
      <ViewContractContent />
    </Suspense>
  );
}
