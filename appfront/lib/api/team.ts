/**
 * Team API Service
 * Handles team member management operations
 */

import { apiClient } from './client';
import type {
  TeamMember,
  InviteMemberRequest,
  UpdateMemberRequest,
  UpdateMemberRoleRequest,
  GetTeamMembersResponse,
} from '@/types/api';

/**
 * Team Service
 */
export class TeamService {
  /**
   * Get all team members for authenticated user's company
   * @returns List of team members
   */
  async getTeamMembers(): Promise<TeamMember[]> {
    const response = await apiClient.get<GetTeamMembersResponse>('/team/members');
    return response.members || [];
  }

  /**
   * Get team member by ID
   * @param id Member ID (external or numeric)
   * @returns Team member details
   */
  async getTeamMemberById(id: string): Promise<TeamMember> {
    return apiClient.get<TeamMember>(`/team/members/${id}`);
  }

  /**
   * Invite new team member
   * @param request Invite member request
   * @returns Invited team member (with PENDING status)
   */
  async inviteMember(request: InviteMemberRequest): Promise<TeamMember> {
    return apiClient.post<TeamMember>('/team/members/invite', request);
  }

  /**
   * Update team member details
   * @param id Member ID
   * @param request Update member request
   * @returns Updated team member
   */
  async updateMember(id: string, request: UpdateMemberRequest): Promise<TeamMember> {
    return apiClient.put<TeamMember>(`/team/members/${id}`, request);
  }

  /**
   * Update team member role
   * @param id Member ID
   * @param request Update role request
   * @returns Updated team member
   */
  async updateMemberRole(id: string, request: UpdateMemberRoleRequest): Promise<TeamMember> {
    return apiClient.put<TeamMember>(`/team/members/${id}/role`, request);
  }

  /**
   * Resend invitation to team member
   * @param id Member ID
   * @returns Success response
   */
  async resendInvite(id: string): Promise<void> {
    return apiClient.post<void>(`/team/members/${id}/resend-invite`, {});
  }

  /**
   * Remove team member
   * @param id Member ID
   */
  async removeMember(id: string): Promise<void> {
    return apiClient.delete<void>(`/team/members/${id}`);
  }

  /**
   * Accept team invitation (by token)
   * @param token Invitation token
   * @returns Team member details
   */
  async acceptInvitation(token: string): Promise<TeamMember> {
    return apiClient.post<TeamMember>(`/team/invitations/${token}/accept`, {});
  }

  /**
   * Get current user's permissions
   * @returns Team permissions for current user
   */
  async getMyPermissions(): Promise<{ permissions: any }> {
    return apiClient.get<{ permissions: any }>('/team/me/permissions');
  }
}

// Export singleton instance
export const teamService = new TeamService();
export default teamService;
