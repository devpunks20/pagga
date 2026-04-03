'use client';

import { useState, useEffect } from 'react';
import {
  Users, UserPlus, Mail, Shield, Crown, Edit, Trash2,
  Check, X, AlertCircle, Copy, MoreVertical, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { teamService } from '@/lib/api';
import type { TeamMember, TeamRole } from '@/types/api';

export default function TeamPage() {
  const { user, backendUser } = useAuth();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('MEMBER');
  const [inviting, setInviting] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editProfileName, setEditProfileName] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);

  // Load team members from API or localStorage
  useEffect(() => {
    loadTeamMembers();
  }, []);

  // Save to localStorage whenever team members change
  useEffect(() => {
    if (teamMembers.length > 0) {
      localStorage.setItem('pagga_team_members', JSON.stringify(teamMembers));
    }
  }, [teamMembers]);

  const loadTeamMembers = async () => {
    try {
      setLoading(true);
      setError(null);
      const members = await teamService.getTeamMembers();
      setTeamMembers(members);
    } catch (err: any) {
      console.log('[Team] API not available - checking localStorage');

      // Try to load from localStorage first
      const stored = localStorage.getItem('pagga_team_members');
      if (stored) {
        try {
          const parsedMembers = JSON.parse(stored);
          console.log('[Team] Loaded from localStorage:', parsedMembers.length, 'members');
          setTeamMembers(parsedMembers);
          return;
        } catch (parseErr) {
          console.error('[Team] Failed to parse localStorage data:', parseErr);
        }
      }

      // Fall back to mock data for development
      console.log('[Team] Using fresh mock data');
      const mockTeam: TeamMember[] = [
        {
          id: 1,
          externalId: '1',
          name: backendUser?.email?.split('@')[0] || 'You',
          email: backendUser?.email || 'you@example.com',
          role: 'OWNER',
          status: 'ACTIVE',
          invitedAt: new Date().toISOString(),
          joinedAt: new Date().toISOString(),
          lastActive: new Date().toISOString(),
          permissions: {
            canSignContracts: true,
            canCreateContracts: true,
            canEditContracts: true,
            canDeleteContracts: true,
            canInviteMembers: true,
            canManageTeam: true,
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
      setTeamMembers(mockTeam);
    } finally {
      setLoading(false);
    }
  };

  // Handle invite
  const handleInvite = async () => {
    if (!inviteEmail || !inviteName) return;

    try {
      setInviting(true);
      setError(null);

      // Generate unique invitation token
      const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      const invitationLink = `${window.location.origin}/invite/team/${token}`;

      try {
        // Try to call API to send invitation
        const newMember = await teamService.inviteMember({
          email: inviteEmail,
          name: inviteName,
          role: inviteRole,
        });

        // Add to local state with invitation link
        setTeamMembers([...teamMembers, { ...newMember, invitationLink }]);
      } catch (apiError: any) {
        console.log('[Team] Invite API not implemented yet - using mock data');

        // Fallback: Create mock member for development
        const mockMember: TeamMember = {
          id: teamMembers.length + 1,
          externalId: token,
          name: inviteName,
          email: inviteEmail,
          role: inviteRole,
          status: 'PENDING',
          invitedAt: new Date().toISOString(),
          permissions: getDefaultPermissions(inviteRole),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          invitationLink,
        };

        setTeamMembers([...teamMembers, mockMember]);
      }

      setShowInviteModal(false);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('MEMBER');
    } catch (error: any) {
      console.error('Failed to invite member:', error);
      setError(error.message || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  // Handle remove member
  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('Are you sure you want to remove this team member?')) return;

    try {
      await teamService.removeMember(memberId);
      setTeamMembers(teamMembers.filter(m => m.externalId !== memberId));
    } catch (error: any) {
      console.error('Failed to remove member:', error);
      setError(error.message || 'Failed to remove member');
    }
  };

  // Handle edit own profile
  const handleEditProfile = () => {
    const currentUser = teamMembers.find(m => m.email === backendUser?.email);
    if (currentUser) {
      setEditProfileName(currentUser.name);
      setShowEditProfileModal(true);
    }
  };

  // Handle save profile
  const handleSaveProfile = async () => {
    if (!editProfileName.trim()) return;

    try {
      setEditingProfile(true);
      setError(null);

      const currentUser = teamMembers.find(m => m.email === backendUser?.email);
      if (!currentUser) return;

      try {
        // Try to update via API
        const updatedMember = await teamService.updateMember(currentUser.externalId, {
          name: editProfileName,
        });

        // Update local state
        setTeamMembers(teamMembers.map(m =>
          m.externalId === currentUser.externalId ? updatedMember : m
        ));
      } catch (apiError: any) {
        console.log('[Team] Update API not implemented yet - using local update');

        // Fallback: Update locally for development
        setTeamMembers(teamMembers.map(m =>
          m.externalId === currentUser.externalId
            ? { ...m, name: editProfileName, updatedAt: new Date().toISOString() }
            : m
        ));
      }

      setShowEditProfileModal(false);
      setEditProfileName('');
    } catch (error: any) {
      console.error('Failed to update profile:', error);
      setError(error.message || 'Failed to update profile');
    } finally {
      setEditingProfile(false);
    }
  };

  // Get default permissions based on role
  const getDefaultPermissions = (role: TeamRole) => {
    switch (role) {
      case 'OWNER':
        return {
          canSignContracts: true,
          canCreateContracts: true,
          canEditContracts: true,
          canDeleteContracts: true,
          canInviteMembers: true,
          canManageTeam: true,
        };
      case 'ADMIN':
        return {
          canSignContracts: true,
          canCreateContracts: true,
          canEditContracts: true,
          canDeleteContracts: true,
          canInviteMembers: true,
          canManageTeam: true,
        };
      case 'LEGAL_COUNSEL':
        return {
          canSignContracts: true,
          canCreateContracts: true,
          canEditContracts: true,
          canDeleteContracts: false,
          canInviteMembers: false,
          canManageTeam: false,
        };
      case 'MEMBER':
        return {
          canSignContracts: false,
          canCreateContracts: false,
          canEditContracts: false,
          canDeleteContracts: false,
          canInviteMembers: false,
          canManageTeam: false,
        };
    }
  };

  // Get role badge variant
  const getRoleBadgeVariant = (role: TeamRole): 'error' | 'default' | 'success' | 'warning' | 'info' => {
    switch (role) {
      case 'OWNER':
        return 'default';
      case 'ADMIN':
        return 'info';
      case 'LEGAL_COUNSEL':
        return 'default';
      case 'MEMBER':
        return 'default';
    }
  };

  // Get role icon
  const getRoleIcon = (role: TeamRole) => {
    switch (role) {
      case 'OWNER':
        return <Crown className="w-4 h-4" />;
      case 'ADMIN':
        return <Shield className="w-4 h-4" />;
      case 'LEGAL_COUNSEL':
        return <Shield className="w-4 h-4" />;
      case 'MEMBER':
        return <Users className="w-4 h-4" />;
    }
  };

  // Handle copy invite link
  const handleCopyInviteLink = (inviteLink: string, memberId: string) => {
    navigator.clipboard.writeText(inviteLink);
    setCopiedInvite(memberId);
    setTimeout(() => setCopiedInvite(null), 2000);
  };

  // Find current user - match by email or if it's the mock 'you@example.com' user
  const currentUserMember = teamMembers.find(m =>
    m.email === backendUser?.email ||
    (m.email === 'you@example.com' && !backendUser?.email)
  );
  const currentUserRole = currentUserMember?.role;
  const canManageTeam = currentUserRole === 'OWNER' || currentUserRole === 'ADMIN';

  // Debug logging for permission check
  console.log('Team Page Debug:', {
    backendUserEmail: backendUser?.email,
    teamMembersCount: teamMembers.length,
    teamMembersEmails: teamMembers.map(m => m.email),
    currentUserRole,
    canManageTeam,
    currentUserMember,
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Error Alert */}
      {error && (
        <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-red-400">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-red-400 hover:text-red-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Team Management</h1>
          <p className="text-gray-400">
            Manage your team members, roles, and permissions
          </p>
        </div>
        {canManageTeam && (
          <Button variant="primary" onClick={() => setShowInviteModal(true)}>
            <UserPlus className="w-4 h-4" />
            Invite Member
          </Button>
        )}
      </div>

      {/* Team Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Total Members</p>
                <p className="text-2xl font-bold text-white">{teamMembers.length}</p>
              </div>
              <Users className="w-8 h-8 text-purple-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Active</p>
                <p className="text-2xl font-bold text-green-400">
                  {teamMembers.filter(m => m.status === 'ACTIVE').length}
                </p>
              </div>
              <Check className="w-8 h-8 text-green-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Pending</p>
                <p className="text-2xl font-bold text-yellow-400">
                  {teamMembers.filter(m => m.status === 'PENDING').length}
                </p>
              </div>
              <AlertCircle className="w-8 h-8 text-yellow-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Admins</p>
                <p className="text-2xl font-bold text-cyan-400">
                  {teamMembers.filter(m => m.role === 'ADMIN' || m.role === 'OWNER').length}
                </p>
              </div>
              <Shield className="w-8 h-8 text-cyan-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Team Members List */}
      <Card>
        <CardHeader>
          <CardTitle>Team Members ({teamMembers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
            </div>
          ) : (
            <div className="space-y-3">
              {teamMembers.map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-4 p-4 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
              >
                {/* Avatar */}
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-lg">
                    {member.name.slice(0, 2).toUpperCase()}
                  </span>
                </div>

                {/* Member Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-white truncate">{member.name}</h3>
                    {(member.email === backendUser?.email || (member.email === 'you@example.com' && !backendUser?.email)) && (
                      <Badge variant="info" className="text-xs">You</Badge>
                    )}
                  </div>
                  <p className="text-sm text-gray-400 truncate">{member.email}</p>
                  {member.status === 'PENDING' && member.invitationLink && (
                    <div className="mt-2 flex items-center gap-2 p-2 bg-yellow-500/10 border border-yellow-500/30 rounded">
                      <Mail className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                      <p className="text-xs text-yellow-400">Invitation pending - Share link to complete</p>
                    </div>
                  )}
                  {member.lastActive && member.status === 'ACTIVE' && (
                    <p className="text-xs text-gray-500 mt-1">
                      Last active: {new Date(member.lastActive).toLocaleDateString()}
                    </p>
                  )}
                </div>

                {/* Role Badge */}
                <div className="flex items-center gap-2">
                  <Badge variant={getRoleBadgeVariant(member.role)} className="gap-1">
                    {getRoleIcon(member.role)}
                    {member.role.replace('_', ' ')}
                  </Badge>
                </div>

                {/* Status */}
                <div>
                  {member.status === 'ACTIVE' && (
                    <Badge variant="default" className="bg-green-500/20 text-green-400 border-green-500/30">
                      Active
                    </Badge>
                  )}
                  {member.status === 'PENDING' && (
                    <Badge variant="default" className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
                      Pending
                    </Badge>
                  )}
                  {member.status === 'INACTIVE' && (
                    <Badge variant="default">Inactive</Badge>
                  )}
                </div>

                {/* Actions */}
                {(member.email === backendUser?.email || (member.email === 'you@example.com' && !backendUser?.email)) ? (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleEditProfile}
                      title="Edit your profile"
                    >
                      <Edit className="w-4 h-4" />
                      <span className="ml-2 text-xs">Edit Profile</span>
                    </Button>
                  </div>
                ) : canManageTeam ? (
                  <div className="flex items-center gap-2">
                    {member.status === 'PENDING' && member.invitationLink && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopyInviteLink(member.invitationLink!, member.externalId)}
                        title="Copy invitation link"
                      >
                        {copiedInvite === member.externalId ? (
                          <>
                            <Check className="w-4 h-4 text-green-400" />
                            <span className="ml-2 text-xs text-green-400">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span className="ml-2 text-xs">Copy Link</span>
                          </>
                        )}
                      </Button>
                    )}
                    <Button variant="ghost" size="sm">
                      <Edit className="w-4 h-4" />
                    </Button>
                    {member.role !== 'OWNER' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-400 hover:text-red-300"
                        onClick={() => handleRemoveMember(member.externalId)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ) : null}
              </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite Modal */}
      {showInviteModal && (
        <>
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99998]"
            onClick={() => setShowInviteModal(false)}
          />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md z-[99999] px-4">
            <Card>
              <CardHeader>
                <CardTitle>Invite Team Member</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Name *</label>
                    <Input
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      placeholder="John Doe"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Email *</label>
                    <Input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="john@example.com"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Role *</label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as TeamRole)}
                      className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="MEMBER">Member - View only</option>
                      <option value="LEGAL_COUNSEL">Legal Counsel - Can sign & edit contracts</option>
                      <option value="ADMIN">Administrator - Full access (no ownership transfer)</option>
                    </select>
                    <p className="text-xs text-gray-500 mt-2">
                      {inviteRole === 'ADMIN' && 'Admins can manage all contracts and team members'}
                      {inviteRole === 'LEGAL_COUNSEL' && 'Legal Counsel can create, edit, and sign contracts'}
                      {inviteRole === 'MEMBER' && 'Members can only view contracts'}
                    </p>
                  </div>

                  <div className="flex gap-2 pt-4">
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setShowInviteModal(false);
                        setInviteEmail('');
                        setInviteName('');
                        setInviteRole('MEMBER');
                      }}
                      disabled={inviting}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      onClick={handleInvite}
                      disabled={inviting || !inviteEmail || !inviteName}
                      className="flex-1"
                    >
                      {inviting ? (
                        <>
                          <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Mail className="w-4 h-4" />
                          Send Invite
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Edit Profile Modal */}
      {showEditProfileModal && (
        <>
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99998]"
            onClick={() => setShowEditProfileModal(false)}
          />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md z-[99999] px-4">
            <Card>
              <CardHeader>
                <CardTitle>Edit Your Profile</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Display Name *</label>
                    <Input
                      value={editProfileName}
                      onChange={(e) => setEditProfileName(e.target.value)}
                      placeholder="Your name"
                      autoFocus
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      This is how your name will appear to other team members and in AI agent interactions.
                    </p>
                  </div>

                  <div className="flex gap-2 pt-4">
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setShowEditProfileModal(false);
                        setEditProfileName('');
                      }}
                      disabled={editingProfile}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      onClick={handleSaveProfile}
                      disabled={editingProfile || !editProfileName.trim()}
                      className="flex-1"
                    >
                      {editingProfile ? (
                        <>
                          <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          Save Changes
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
