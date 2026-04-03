'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Landmark, Plus, Copy, RefreshCw, Loader2, CheckCircle,
  AlertCircle, ArrowUpRight, ArrowDownLeft, Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { wirexService } from '@/lib/api/wirex';
import { KYCStatusBanner } from '@/components/dashboard/KYCStatusBanner';
import { KYCOnboarding } from '@/components/dashboard/KYCOnboarding';
import { BankTransferModal } from '@/components/bank/BankTransferModal';
import type { WirexBankAccount, WirexActivity, WirexUserStatus } from '@/lib/types/wirex';

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button onClick={handleCopy} className="text-[#64748B] hover:text-white transition-colors ml-1">
      {copied ? <CheckCircle className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function AccountCard({ account, onTransfer }: { account: WirexBankAccount; onTransfer: () => void }) {
  const statusColor = {
    active: 'bg-green-500/20 text-green-400 border-green-500/30',
    pending: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    closed: 'bg-red-500/20 text-red-400 border-red-500/30',
  }[account.status] ?? 'bg-[#1E3A5F] text-[#64748B] border-[#2A4A7F]';

  return (
    <Card className="bg-[#0A1628] border-[#1E3A5F]">
      <CardContent className="p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center">
              <Landmark className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white capitalize">{account.type} Account</p>
              <p className="text-xs text-[#64748B] uppercase">{account.currency}</p>
            </div>
          </div>
          <Badge className={`text-xs border ${statusColor} capitalize`}>{account.status}</Badge>
        </div>

        <div className="space-y-2 text-sm">
          {account.iban && (
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">IBAN</span>
              <span className="flex items-center font-mono text-white text-xs">
                {account.iban}
                <CopyButton text={account.iban} />
              </span>
            </div>
          )}
          {account.accountNumber && (
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Account No.</span>
              <span className="flex items-center font-mono text-white text-xs">
                {account.accountNumber}
                <CopyButton text={account.accountNumber} />
              </span>
            </div>
          )}
          {account.sortCode && (
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Sort Code</span>
              <span className="flex items-center font-mono text-white text-xs">
                {account.sortCode}
                <CopyButton text={account.sortCode} />
              </span>
            </div>
          )}
          {account.routingNumber && (
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Routing No.</span>
              <span className="flex items-center font-mono text-white text-xs">
                {account.routingNumber}
                <CopyButton text={account.routingNumber} />
              </span>
            </div>
          )}
        </div>

        {account.status === 'active' && (
          <Button
            variant="primary"
            size="sm"
            className="w-full gap-2"
            onClick={onTransfer}
          >
            <ArrowUpRight className="w-4 h-4" />
            Send Transfer
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function ActivityRow({ item }: { item: WirexActivity }) {
  const isCredit = item.type === 'credit' || item.type === 'deposit' || item.type === 'receive';
  const isDebit = item.type === 'debit' || item.type === 'withdrawal' || item.type === 'send';

  const statusIcon = {
    completed: <CheckCircle className="w-3.5 h-3.5 text-green-400" />,
    pending: <Clock className="w-3.5 h-3.5 text-yellow-400" />,
    failed: <AlertCircle className="w-3.5 h-3.5 text-red-400" />,
  }[item.status] ?? null;

  return (
    <div className="flex items-center justify-between py-3 border-b border-[#1E3A5F] last:border-0">
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
          isCredit ? 'bg-green-500/20' : isDebit ? 'bg-red-500/20' : 'bg-[#1E3A5F]'
        }`}>
          {isCredit ? (
            <ArrowDownLeft className="w-4 h-4 text-green-400" />
          ) : isDebit ? (
            <ArrowUpRight className="w-4 h-4 text-red-400" />
          ) : (
            <Landmark className="w-4 h-4 text-[#64748B]" />
          )}
        </div>
        <div>
          <p className="text-sm text-white">{item.description}</p>
          <p className="text-xs text-[#64748B]">{new Date(item.createdAt).toLocaleDateString()}</p>
        </div>
      </div>
      <div className="text-right flex items-center gap-2">
        {statusIcon}
        {item.amount && (
          <p className={`text-sm font-medium ${
            isCredit ? 'text-green-400' : isDebit ? 'text-red-400' : 'text-white'
          }`}>
            {isCredit ? '+' : isDebit ? '-' : ''}{item.amount} {item.currency}
          </p>
        )}
      </div>
    </div>
  );
}

export default function BankPage() {
  const [loading, setLoading] = useState(true);
  const [userStatus, setUserStatus] = useState<WirexUserStatus | null>(null);
  const [accounts, setAccounts] = useState<WirexBankAccount[]>([]);
  const [activity, setActivity] = useState<WirexActivity[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferAccount, setTransferAccount] = useState<WirexBankAccount | null>(null);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const status = await wirexService.getUserStatus();
      setUserStatus(status);

      if (status.onboarded && status.kycStatus === 'verified') {
        const [accs, acts] = await Promise.allSettled([
          wirexService.getBankAccounts(),
          wirexService.getActivityFeed(),
        ]);
        if (accs.status === 'fulfilled') setAccounts(accs.value.accounts);
        if (acts.status === 'fulfilled') setActivity(acts.value.activities);
      }
    } catch {
      // Not onboarded
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleCreateAccount = async (currency: string) => {
    setCreatingAccount(true);
    setError(null);
    try {
      const { account: acc } = await wirexService.createBankAccount({ currency });
      setAccounts(prev => [...prev, acc]);
    } catch (err: any) {
      setError(err?.message || 'Failed to create bank account');
    } finally {
      setCreatingAccount(false);
    }
  };

  const handleOnboardingComplete = (status: WirexUserStatus) => {
    setUserStatus(status);
    setShowOnboarding(false);
    loadData();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
      </div>
    );
  }

  // Not onboarded
  if (!userStatus?.onboarded) {
    if (showOnboarding) {
      return (
        <div className="max-w-md mx-auto py-8">
          <KYCOnboarding onComplete={handleOnboardingComplete} />
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center gap-6">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center">
          <Landmark className="w-10 h-10 text-white" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">Bank Accounts</h2>
          <p className="text-[#94A3B8] mt-2 text-sm max-w-sm">
            Receive SEPA, ACH, and Faster Payments with dedicated <span className="text-white italic font-medium">pagga</span> bank accounts.
          </p>
        </div>
        <Button variant="primary" className="gap-2" onClick={() => setShowOnboarding(true)}>
          <Plus className="w-4 h-4" />
          Get Started
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Bank Accounts</h1>
          <p className="text-[#94A3B8] text-sm mt-0.5">SEPA, ACH, and Faster Payments</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={loadData} className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
        </div>
      </div>

      <KYCStatusBanner
        status={userStatus}
        onStartKYC={() => setShowOnboarding(true)}
      />

      {showOnboarding && (
        <Card className="bg-[#0A1628] border-[#1E3A5F]">
          <CardContent className="p-5">
            <KYCOnboarding onComplete={handleOnboardingComplete} />
          </CardContent>
        </Card>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {userStatus.kycStatus === 'verified' && (
        <>
          {/* Accounts grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {accounts.map(acc => (
              <AccountCard
                key={acc.id}
                account={acc}
                onTransfer={() => {
                  setTransferAccount(acc);
                  setShowTransfer(true);
                }}
              />
            ))}

            {/* Add account card */}
            <Card className="bg-[#0A1628] border-[#1E3A5F] border-dashed">
              <CardContent className="p-5 flex flex-col items-center justify-center h-full min-h-[180px] gap-4 text-center">
                <p className="text-sm text-[#64748B]">Add a new bank account</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {['EUR', 'GBP', 'USD'].map(cur => (
                    <Button
                      key={cur}
                      variant="ghost"
                      size="sm"
                      disabled={creatingAccount}
                      onClick={() => handleCreateAccount(cur)}
                      className="gap-1 border border-[#1E3A5F] hover:border-purple-500"
                    >
                      {creatingAccount ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                      {cur}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Activity Feed */}
          {activity.length > 0 && (
            <Card className="bg-[#0A1628] border-[#1E3A5F]">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold text-white">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                {activity.map(item => (
                  <ActivityRow key={item.id} item={item} />
                ))}
              </CardContent>
            </Card>
          )}

          {accounts.length === 0 && activity.length === 0 && (
            <div className="text-center py-12 text-[#64748B] text-sm">
              No bank accounts yet. Add one above to get started.
            </div>
          )}
        </>
      )}

      {showTransfer && (
        <BankTransferModal
          accounts={transferAccount ? [transferAccount, ...accounts.filter(a => a.id !== transferAccount.id)] : accounts}
          onClose={() => setShowTransfer(false)}
          onSuccess={loadData}
        />
      )}
    </div>
  );
}
