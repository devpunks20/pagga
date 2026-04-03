'use client';

import AnalyticsDashboard from '@/components/analytics/AnalyticsDashboard';
import { usePrivy } from '@privy-io/react-auth';

export default function AnalyticsPage() {
  const { user } = usePrivy();

  // Get user's wallet address from Privy
  const walletAddress = user?.wallet?.address;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-950">
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
            Financial Analytics
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            AI-powered insights for your Sp3nd transactions
          </p>
        </div>

        <AnalyticsDashboard userId={walletAddress} />
      </div>
    </div>
  );
}
