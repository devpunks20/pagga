'use client';

import { useState } from 'react';
import {
  User, Lock, Users, Bell, Zap, Key, CreditCard, LogOut,
  Mail, Wallet, CheckCircle, ExternalLink
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import { LogoutModal } from '@/components/auth/LogoutModal';

const tabs = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'integrations', label: 'Integrations', icon: Zap },
  { id: 'api', label: 'API', icon: Key },
  { id: 'billing', label: 'Billing', icon: CreditCard },
];

const integrations = [
  {
    name: 'QuickBooks Online',
    description: 'Sync transactions and invoices',
    connected: true,
    lastSync: '2 hours ago',
    icon: '📊',
  },
  {
    name: 'Slack',
    description: 'Receive notifications and alerts',
    connected: true,
    lastSync: null,
    icon: '💬',
  },
  {
    name: 'Gmail',
    description: 'Email integration for bill tracking',
    connected: false,
    lastSync: null,
    icon: '📧',
  },
];

export default function SettingsPage() {
  const router = useRouter();
  const { user, backendUser, logout, wallets, activeWallet } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const handleLogoutConfirm = async () => {
    try {
      setLoggingOut(true);
      await logout();
      router.push('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      setLoggingOut(false);
      setShowLogoutModal(false);
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'profile':
        return (
          <div className="space-y-6">
            {/* User Info */}
            <div className="flex items-start gap-6 p-6 rounded-lg bg-gradient-to-br from-purple-500/10 to-cyan-500/10 border border-purple-500/20">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                <User className="w-10 h-10 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-bold mb-2">
                  {user?.email?.address?.split('@')[0] || 'User'}
                </h3>
                <p className="text-sm text-gray-400 mb-4">
                  {backendUser?.email || user?.email?.address || 'Not connected'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {user?.email?.address && (
                    <Badge variant="success" className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      Email Verified
                    </Badge>
                  )}
                  {activeWallet && (
                    <Badge variant="success" className="flex items-center gap-1">
                      <Wallet className="w-3 h-3" />
                      Wallet Connected
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Connected Accounts */}
            <div>
              <h3 className="font-semibold mb-4">Connected Accounts</h3>
              <div className="space-y-3">
                {/* Email */}
                {user?.email?.address && (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-white/10 bg-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                        <Mail className="w-5 h-5 text-purple-400" />
                      </div>
                      <div>
                        <div className="font-medium">Email</div>
                        <div className="text-sm text-gray-400">{user.email.address}</div>
                      </div>
                    </div>
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                )}

                {/* Wallet */}
                {activeWallet && (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-white/10 bg-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-cyan-500/20 flex items-center justify-center">
                        <Wallet className="w-5 h-5 text-cyan-400" />
                      </div>
                      <div>
                        <div className="font-medium">Wallet</div>
                        <div className="text-sm text-gray-400 font-mono">
                          {activeWallet.address.slice(0, 6)}...{activeWallet.address.slice(-4)}
                        </div>
                      </div>
                    </div>
                    <a
                      href={`https://etherscan.io/address/${activeWallet.address}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan-400 hover:text-cyan-300"
                    >
                      <ExternalLink className="w-5 h-5" />
                    </a>
                  </div>
                )}

                {/* Google */}
                {user?.google && (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-white/10 bg-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                        <span className="text-xl">G</span>
                      </div>
                      <div>
                        <div className="font-medium">Google</div>
                        <div className="text-sm text-gray-400">{user.google.email}</div>
                      </div>
                    </div>
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                )}

                {/* Twitter */}
                {user?.twitter && (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-white/10 bg-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                        <span className="text-xl">𝕏</span>
                      </div>
                      <div>
                        <div className="font-medium">Twitter</div>
                        <div className="text-sm text-gray-400">@{user.twitter.username}</div>
                      </div>
                    </div>
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                )}

                {/* Discord */}
                {user?.discord && (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-white/10 bg-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center">
                        <span className="text-xl">💬</span>
                      </div>
                      <div>
                        <div className="font-medium">Discord</div>
                        <div className="text-sm text-gray-400">{user.discord.username}</div>
                      </div>
                    </div>
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                )}
              </div>
            </div>

            {/* Profile Settings */}
            <div>
              <h3 className="font-semibold mb-4">Profile Settings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    Display Name
                  </label>
                  <Input
                    defaultValue={user?.email?.address?.split('@')[0] || ''}
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    Email
                  </label>
                  <Input
                    value={backendUser?.email || user?.email?.address || ''}
                    disabled
                    className="bg-white/5"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4 border-t border-white/10">
              <Button variant="primary">Save Changes</Button>
              <Button variant="secondary">Cancel</Button>
            </div>

            {/* Danger Zone */}
            <div className="pt-6 border-t border-white/10">
              <h3 className="font-semibold text-red-400 mb-4">Danger Zone</h3>
              <Card className="border-red-500/20 bg-red-500/5">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-medium text-red-400 mb-1">Sign Out</div>
                      <div className="text-sm text-gray-400">
                        Sign out of your account and clear all session data
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                    >
                      {loggingOut ? (
                        <>
                          <div className="animate-spin w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full mr-2" />
                          Signing out...
                        </>
                      ) : (
                        <>
                          <LogOut className="w-4 h-4 mr-2" />
                          Sign Out
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        );

      case 'security':
        return (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Authentication</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg bg-white/5">
                  <div>
                    <div className="font-medium">Privy Authentication</div>
                    <div className="text-sm text-gray-400">
                      Powered by Privy for secure Web3 authentication
                    </div>
                  </div>
                  <Badge variant="success">Active</Badge>
                </div>

                <div className="text-sm text-gray-400">
                  Your account is secured with Privy's enterprise-grade authentication.
                  You can sign in with email, wallet, or social accounts.
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Two-Factor Authentication</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Authenticator App</div>
                    <div className="text-sm text-gray-400">
                      Use an authenticator app for 2FA
                    </div>
                  </div>
                  <Button variant="secondary" size="sm">Enable</Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Active Sessions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-white/5">
                    <div>
                      <div className="font-medium">Current Session</div>
                      <div className="text-sm text-gray-400">
                        {typeof window !== 'undefined' && window.navigator.userAgent.includes('Chrome') ? 'Chrome' : 'Browser'} •
                        {' '}Just now
                      </div>
                    </div>
                    <Badge variant="success">Active</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );

      case 'integrations':
        return (
          <div className="space-y-4">
            {integrations.map((integration, i) => (
              <Card key={i}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <span className="text-4xl">{integration.icon}</span>
                      <div>
                        <div className="font-semibold mb-1">
                          {integration.name}
                        </div>
                        <div className="text-sm text-gray-400 mb-2">
                          {integration.description}
                        </div>
                        {integration.connected && integration.lastSync && (
                          <div className="text-xs text-gray-500">
                            Last sync: {integration.lastSync}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {integration.connected && (
                        <Badge variant="success">Connected</Badge>
                      )}
                      <Button variant={integration.connected ? 'secondary' : 'primary'} size="sm">
                        {integration.connected ? 'Manage' : 'Connect'}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        );

      case 'api':
        return (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">API Keys</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-white/5">
                    <div className="flex items-center justify-between mb-2">
                      <div className="font-medium">
                        Production Key
                      </div>
                      <Badge variant="success">Active</Badge>
                    </div>
                    <div className="font-mono text-sm text-gray-400">
                      pk_live_••••••••••••••••••••••••4242
                    </div>
                    <div className="text-xs text-gray-500 mt-2">
                      Created on Jan 1, 2024
                    </div>
                  </div>
                  <Button variant="secondary">
                    <Key className="w-4 h-4 mr-2" />
                    Generate New Key
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">API Documentation</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-400 mb-4">
                  Access our complete API documentation to integrate Pagga into your applications.
                </p>
                <a
                  href="https://pagga.stage.rpine.xyz/api/v1/swagger/index.html"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="secondary">
                    View API Docs
                    <ExternalLink className="w-4 h-4 ml-2" />
                  </Button>
                </a>
              </CardContent>
            </Card>
          </div>
        );

      default:
        return (
          <div className="text-center py-12">
            <p className="text-gray-400">
              {tabs.find((t) => t.id === activeTab)?.label} settings coming soon
            </p>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Settings</h1>
        <p className="text-gray-400">Manage your account and preferences</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Tabs sidebar */}
        <Card className="lg:w-64 flex-shrink-0">
          <CardContent className="pt-6">
            <nav className="space-y-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      activeTab === tab.id
                        ? 'bg-purple-500/15 text-purple-400'
                        : 'text-gray-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </CardContent>
        </Card>

        {/* Content */}
        <div className="flex-1">
          <Card>
            <CardHeader>
              <CardTitle>{tabs.find((t) => t.id === activeTab)?.label}</CardTitle>
            </CardHeader>
            <CardContent>{renderTabContent()}</CardContent>
          </Card>
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      <LogoutModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleLogoutConfirm}
        isLoggingOut={loggingOut}
      />
    </div>
  );
}
