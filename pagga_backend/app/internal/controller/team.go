package controller

import (
	"context"
	"net/http"
	"strconv"

	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
)

// GetTeamMembers returns all team members for a company.
// @Summary Get team members
// @Description Get list of team members for the authenticated user's company
// @Tags Team
// @Accept json
// @Produce json
// @Param status query string false "Filter by status (ACTIVE, PENDING, INACTIVE)"
// @Param role query string false "Filter by role"
// @Param page query int false "Page number" default(1)
// @Param limit query int false "Items per page" default(50)
// @Success 200 {object} map[string]interface{} "members, total, page, limit, hasMore"
// @Failure 401 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/members [get]
func (c *Controller) GetTeamMembers(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	// Get company ID from context (set by auth middleware)
	companyIDStr := ctx.GetString("company_id")
	companyID, err := strconv.ParseUint(companyIDStr, 10, 32)
	if err != nil || companyID == 0 {
		// If no company_id in context, try to get user's first company
		// For now, return error. Later we can implement company selection.
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "no_company_selected"})
		return
	}

	// Parse query parameters
	filters := make(map[string]interface{})
	if status := ctx.Query("status"); status != "" {
		filters["status"] = status
	}
	if role := ctx.Query("role"); role != "" {
		filters["role"] = role
	}

	page := 1
	if pageStr := ctx.Query("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}
	filters["page"] = page

	limit := 50
	if limitStr := ctx.Query("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}
	filters["limit"] = limit

	members, total, err := c.services.Team.GetMembers(ctx, uint(companyID), filters)
	if err != nil {
		c.log.Errorf("error getting team members: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_get_team_members"})
		return
	}

	hasMore := (page * limit) < int(total)

	ctx.JSON(http.StatusOK, gin.H{
		"members": members,
		"total":   total,
		"page":    page,
		"limit":   limit,
		"hasMore": hasMore,
	})
}

// GetTeamMemberByID returns a specific team member.
// @Summary Get team member by ID
// @Description Get team member details
// @Tags Team
// @Accept json
// @Produce json
// @Param id path string true "Team Member External ID"
// @Success 200 {object} models.TeamMember
// @Failure 401 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/members/{id} [get]
func (c *Controller) GetTeamMemberByID(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	memberID := ctx.Param("id")
	if memberID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_member_id"})
		return
	}

	member, err := c.services.Team.GetMemberByID(ctx, memberID)
	if err != nil {
		c.log.Errorf("error getting team member: %v", err)
		ctx.JSON(http.StatusNotFound, gin.H{"error": "team_member_not_found"})
		return
	}

	ctx.JSON(http.StatusOK, member)
}

// InviteTeamMember invites a new team member.
// @Summary Invite team member
// @Description Invite a new team member to the company
// @Tags Team
// @Accept json
// @Produce json
// @Param request body services.InviteMemberRequest true "Invitation details"
// @Success 201 {object} models.TeamMember
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 409 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/members/invite [post]
func (c *Controller) InviteTeamMember(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	// Convert user_id string to uint
	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	companyIDStr := ctx.GetString("company_id")
	companyID, err := strconv.ParseUint(companyIDStr, 10, 32)
	if err != nil || companyID == 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "no_company_selected"})
		return
	}

	var req services.InviteMemberRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	member, err := c.services.Team.InviteMember(ctx, uint(companyID), userID, &req)
	if err != nil {
		c.log.Errorf("error inviting team member: %v", err)
		if err.Error() == "email already exists in company" {
			ctx.JSON(http.StatusConflict, gin.H{"error": "email_already_exists"})
		} else if err.Error() == "cannot invite owner role" {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "cannot_invite_owner"})
		} else {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_invite_member"})
		}
		return
	}

	ctx.JSON(http.StatusCreated, member)
}

// UpdateTeamMember updates a team member.
// @Summary Update team member
// @Description Update team member details
// @Tags Team
// @Accept json
// @Produce json
// @Param id path string true "Team Member External ID"
// @Param request body services.UpdateMemberRequest true "Update details"
// @Success 200 {object} models.TeamMember
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/members/{id} [put]
func (c *Controller) UpdateTeamMember(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	memberID := ctx.Param("id")
	if memberID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_member_id"})
		return
	}

	var req services.UpdateMemberRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	member, err := c.services.Team.UpdateMember(ctx, memberID, &req)
	if err != nil {
		c.log.Errorf("error updating team member: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_update_member"})
		return
	}

	ctx.JSON(http.StatusOK, member)
}

// UpdateTeamMemberRole updates a team member's role.
// @Summary Update team member role
// @Description Update team member role (owner/admin only)
// @Tags Team
// @Accept json
// @Produce json
// @Param id path string true "Team Member External ID"
// @Param request body map[string]string true "role"
// @Success 200 {object} models.TeamMember
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/members/{id}/role [put]
func (c *Controller) UpdateTeamMemberRole(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	memberID := ctx.Param("id")
	if memberID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_member_id"})
		return
	}

	var req struct {
		Role string `json:"role" binding:"required"`
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	member, err := c.services.Team.UpdateMemberRole(ctx, memberID, userID, req.Role)
	if err != nil {
		c.log.Errorf("error updating team member role: %v", err)
		ctx.JSON(http.StatusForbidden, gin.H{"error": "failed_to_update_role"})
		return
	}

	ctx.JSON(http.StatusOK, member)
}

// DeleteTeamMember removes a team member.
// @Summary Delete team member
// @Description Remove a team member from the company
// @Tags Team
// @Accept json
// @Produce json
// @Param id path string true "Team Member External ID"
// @Success 204
// @Failure 401 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/members/{id} [delete]
func (c *Controller) DeleteTeamMember(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	memberID := ctx.Param("id")
	if memberID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_member_id"})
		return
	}

	err := c.services.Team.DeleteMember(ctx, memberID)
	if err != nil {
		c.log.Errorf("error deleting team member: %v", err)
		if err.Error() == "cannot remove the owner" {
			ctx.JSON(http.StatusForbidden, gin.H{"error": "cannot_remove_owner"})
		} else {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "team_member_not_found"})
		}
		return
	}

	ctx.JSON(http.StatusNoContent, nil)
}

// ResendTeamInvitation resends an invitation email.
// @Summary Resend team invitation
// @Description Resend invitation email to a pending team member
// @Tags Team
// @Accept json
// @Produce json
// @Param id path string true "Team Member External ID"
// @Success 200 {object} map[string]string
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/members/{id}/resend-invite [post]
func (c *Controller) ResendTeamInvitation(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	memberID := ctx.Param("id")
	if memberID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_member_id"})
		return
	}

	err := c.services.Team.ResendInvitation(ctx, memberID)
	if err != nil {
		c.log.Errorf("error resending invitation: %v", err)
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "invitation_resent_successfully"})
}

// AcceptTeamInvitation accepts a team invitation.
// @Summary Accept team invitation
// @Description Accept a team invitation via token
// @Tags Team
// @Accept json
// @Produce json
// @Param token path string true "Invitation Token"
// @Success 200 {object} models.TeamMember
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/invitations/{token}/accept [post]
func (c *Controller) AcceptTeamInvitation(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	token := ctx.Param("token")
	if token == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_invitation_token"})
		return
	}

	member, err := c.services.Team.AcceptInvitation(ctx, token, userID)
	if err != nil {
		c.log.Errorf("error accepting invitation: %v", err)
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, member)
}

// GetMyPermissions returns the current user's permissions in their company.
// @Summary Get my permissions
// @Description Get permissions for the current user in their company
// @Tags Team
// @Accept json
// @Produce json
// @Success 200 {object} map[string]bool
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /team/me/permissions [get]
func (c *Controller) GetMyPermissions(ctx *gin.Context) {
	userIDStr := ctx.GetString("user_id")
	if userIDStr == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	userID, err := c.getUserIDFromString(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid_user_id"})
		return
	}

	companyIDStr := ctx.GetString("company_id")
	companyID, err := strconv.ParseUint(companyIDStr, 10, 32)
	if err != nil || companyID == 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "no_company_selected"})
		return
	}

	permissions, err := c.services.Team.GetPermissions(ctx, userID, uint(companyID))
	if err != nil {
		c.log.Errorf("error getting permissions: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed_to_get_permissions"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"permissions": permissions})
}

// Helper function to convert user_id string to uint
func (c *Controller) getUserIDFromString(userIDStr string) (uint, error) {
	// Try to get user from storage by email/privy ID
	user, err := c.storage.User.GetByEmail(context.Background(), userIDStr)
	if err == nil && user != nil {
		return user.ID, nil
	}

	// If that fails, try to get by privy linked account ID
	user, err = c.storage.User.FindByPrivyLinkedAccount(context.Background(), userIDStr)
	if err == nil && user != nil {
		return user.ID, nil
	}

	// If it's a numeric ID, try to convert
	id, err := strconv.ParseUint(userIDStr, 10, 32)
	if err == nil {
		return uint(id), nil
	}

	return 0, err
}
