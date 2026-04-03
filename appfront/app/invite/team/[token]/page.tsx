'use client';

import { use, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, AlertCircle, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface InvitationDetails {
  name: string;
  email: string;
  role: string;
  companyName?: string;
}

export default function TeamInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const router = useRouter();
  const { token } = use(params);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invitation, setInvitation] = useState<InvitationDetails | null>(null);
  const [formData, setFormData] = useState({
    password: '',
    confirmPassword: '',
    phoneNumber: '',
  });

  useEffect(() => {
    loadInvitation(token);
  }, [token]);

  const loadInvitation = async (inviteToken: string) => {
    try {
      setLoading(true);
      setError(null);

      // Mock invitation details - in production, fetch from API
      const mockInvitation: InvitationDetails = {
        name: 'John Doe',
        email: 'john@example.com',
        role: 'MEMBER',
        companyName: 'Acme Corporation',
      };

      setInvitation(mockInvitation);
    } catch (err: any) {
      console.error('Failed to load invitation:', err);
      setError('Invalid or expired invitation link');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptInvitation = async () => {
    if (!invitation) return;

    // Validate passwords
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    try {
      setAccepting(true);
      setError(null);

      // Mock acceptance - in production, call API
      console.log('Accepting invitation:', {
        token,
        ...formData,
      });

      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Redirect to login or dashboard
      router.push('/signup?message=Team+invitation+accepted');
    } catch (err: any) {
      console.error('Failed to accept invitation:', err);
      setError(err.message || 'Failed to accept invitation');
    } finally {
      setAccepting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 animate-spin text-purple-400" />
            <p className="text-gray-400">Loading invitation...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !invitation) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-red-500/30">
          <CardContent className="pt-6 flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-red-400" />
            </div>
            <div className="text-center">
              <h2 className="text-xl font-semibold text-white mb-2">Invalid Invitation</h2>
              <p className="text-gray-400">{error}</p>
            </div>
            <Button onClick={() => router.push('/signup')}>
              Go to Sign Up
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl">Team Invitation</CardTitle>
          <p className="text-gray-400 mt-2">
            You've been invited to join {invitation?.companyName || 'the team'}
          </p>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Invitation Details */}
          <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 text-purple-400" />
              <div>
                <p className="text-sm text-gray-400">Name</p>
                <p className="text-white font-medium">{invitation?.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 text-purple-400" />
              <div>
                <p className="text-sm text-gray-400">Email</p>
                <p className="text-white font-medium">{invitation?.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 text-purple-400" />
              <div>
                <p className="text-sm text-gray-400">Role</p>
                <p className="text-white font-medium capitalize">
                  {invitation?.role.replace('_', ' ').toLowerCase()}
                </p>
              </div>
            </div>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          {/* Acceptance Form */}
          <div className="space-y-4">
            <div>
              <Label htmlFor="password">Create Password *</Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Min. 8 characters"
                disabled={accepting}
              />
            </div>

            <div>
              <Label htmlFor="confirmPassword">Confirm Password *</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                placeholder="Re-enter password"
                disabled={accepting}
              />
            </div>

            <div>
              <Label htmlFor="phoneNumber">Phone Number (Optional)</Label>
              <Input
                id="phoneNumber"
                type="tel"
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="+1 (555) 000-0000"
                disabled={accepting}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-3 pt-4">
            <Button
              onClick={handleAcceptInvitation}
              disabled={accepting || !formData.password || !formData.confirmPassword}
              className="w-full"
              variant="primary"
            >
              {accepting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Accepting Invitation...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Accept Invitation
                </>
              )}
            </Button>

            <Button
              onClick={() => router.push('/signup')}
              disabled={accepting}
              variant="ghost"
              className="w-full"
            >
              Decline
            </Button>
          </div>

          {/* Footer */}
          <div className="text-center pt-4 border-t border-white/10">
            <p className="text-xs text-gray-500">
              By accepting this invitation, you agree to join the team and gain access to company resources.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
