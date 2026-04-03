package controller

import (
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// GetNotifications returns notifications for the authenticated user
// @Summary Get user notifications
// @Tags Notifications
// @Param limit query int false "Limit (default 50)"
// @Param offset query int false "Offset (default 0)"
// @Success 200 {object} gin.H
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /notifications [get]
func (c *Controller) GetNotifications(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	limit := 50
	if limitStr := ctx.Query("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 {
			limit = l
		}
	}

	offset := 0
	if offsetStr := ctx.Query("offset"); offsetStr != "" {
		if o, err := strconv.Atoi(offsetStr); err == nil && o >= 0 {
			offset = o
		}
	}

	notifications, err := c.services.Notification.GetUserNotifications(ctx, userID, limit, offset)
	if err != nil {
		c.log.Errorf("error getting notifications: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "notifications_get_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"notifications": notifications})
}

// GetUnreadNotifications returns unread notifications for the authenticated user
// @Summary Get unread notifications
// @Tags Notifications
// @Success 200 {object} gin.H
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /notifications/unread [get]
func (c *Controller) GetUnreadNotifications(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	c.log.Infof("🔔 Getting unread notifications for user: %s", userID)

	notifications, err := c.services.Notification.GetUnreadNotifications(ctx, userID)
	if err != nil {
		c.log.Errorf("error getting unread notifications: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "notifications_get_failed"})
		return
	}

	c.log.Infof("🔔 Found %d unread notifications for user %s", len(notifications), userID)

	ctx.JSON(http.StatusOK, gin.H{"notifications": notifications})
}

// GetNotificationSummary returns notification summary for the authenticated user
// @Summary Get notification summary
// @Tags Notifications
// @Success 200 {object} models.NotificationSummary
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /notifications/summary [get]
func (c *Controller) GetNotificationSummary(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	summary, err := c.services.Notification.GetNotificationSummary(ctx, userID)
	if err != nil {
		c.log.Errorf("error getting notification summary: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "summary_get_failed"})
		return
	}

	ctx.JSON(http.StatusOK, summary)
}

// MarkNotificationAsRead marks a notification as read
// @Summary Mark notification as read
// @Tags Notifications
// @Param id path int true "Notification ID"
// @Success 200 {object} gin.H
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /notifications/{id}/read [put]
func (c *Controller) MarkNotificationAsRead(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	idStr := ctx.Param("id")
	id, err := strconv.ParseUint(idStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_notification_id"})
		return
	}

	if err := c.services.Notification.MarkAsRead(ctx, uint(id), userID); err != nil {
		c.log.Errorf("error marking notification as read: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "mark_read_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"status": "marked_as_read"})
}

// MarkAllNotificationsAsRead marks all notifications as read
// @Summary Mark all notifications as read
// @Tags Notifications
// @Success 200 {object} gin.H
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /notifications/read-all [put]
func (c *Controller) MarkAllNotificationsAsRead(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	if err := c.services.Notification.MarkAllAsRead(ctx, userID); err != nil {
		c.log.Errorf("error marking all notifications as read: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "mark_all_read_failed"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"status": "all_marked_as_read"})
}

// GetInvitationDetails returns public info about a partner invitation (no auth required)
// @Summary Get invitation details by token (public)
// @Tags Notifications
// @Param token path string true "Invitation Token (partner externalId)"
// @Success 200 {object} gin.H
// @Failure 404 {object} gin.H
// @Router /invite/{token} [get]
func (c *Controller) GetInvitationDetails(ctx *gin.Context) {
	token := ctx.Param("token")
	if token == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_token"})
		return
	}

	partner, err := c.services.PartnerService.GetPartnerPublicByExternalID(token)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "invitation_not_found", "status": "invalid"})
		return
	}

	// Look up the inviting company's name (the company that owns this partner record)
	invitedBy := "Pagga Platform"
	if partner.UserID != "" {
		var inviterCompany struct {
			Name string
		}
		if err := c.db.Raw("SELECT name FROM companies WHERE user_id = ? LIMIT 1", partner.UserID).Scan(&inviterCompany).Error; err == nil && inviterCompany.Name != "" {
			invitedBy = inviterCompany.Name
		}
	}

	ctx.JSON(http.StatusOK, gin.H{
		"companyName":  partner.LegalName,
		"contactEmail": partner.PrimaryContactEmail,
		"invitedBy":    invitedBy,
		"status":       "valid",
	})
}

// SendPartnerInvitation sends a partner invitation notification
// @Summary Send partner invitation
// @Tags Notifications
// @Param request body object true "Invitation details"
// @Success 200 {object} gin.H
// @Failure 400 {object} ErrorResponse
// @Failure 401 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/invite [post]
func (c *Controller) SendPartnerInvitation(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	var req struct {
		PartnerID     string `json:"partnerId" binding:"required"`
		PartnerName   string `json:"partnerName" binding:"required"`
		RecipientEmail string `json:"recipientEmail" binding:"required,email"`
		InviterName   string `json:"inviterName" binding:"required"`
	}

	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid_request", "details": err.Error()})
		return
	}

	// Generate invitation token
	invitationToken := generateInvitationToken()

	// Send invitation notification (creates DB record + sends email)
	if err := c.services.Notification.NotifyPartnerInvited(
		ctx,
		req.PartnerID,
		req.PartnerName,
		invitationToken,
		req.InviterName,
		userID, // inviter email
		req.RecipientEmail,
	); err != nil {
		c.log.Errorf("error sending partner invitation: %v", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "invitation_send_failed"})
		return
	}

	// Update partner status to "invited" so the UI clearly reflects the invitation was sent
	if err := c.services.PartnerService.UpdatePartnerStatus(req.PartnerID, "invited"); err != nil {
		// Non-fatal — invitation was already sent, just log
		c.log.Warnf("failed to update partner status after invitation: %v", err)
	}

	ctx.JSON(http.StatusOK, gin.H{
		"status":          "invitation_sent",
		"partnerStatus":   "invited",
		"invitationToken": invitationToken,
		"recipientEmail":  req.RecipientEmail,
	})
}

// AcceptPartnerInvitation accepts a partner invitation
// @Summary Accept partner invitation
// @Tags Notifications
// @Param token path string true "Invitation Token"
// @Success 200 {object} gin.H
// @Failure 400 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/invitation/{token}/accept [post]
func (c *Controller) AcceptPartnerInvitation(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	token := ctx.Param("token")
	if token == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_token"})
		return
	}

	// Look up the notification to get inviter info BEFORE accepting
	var notif struct {
		ActorEmail  string
		PartnerID   *string
		PartnerName string
	}
	c.db.Raw(
		"SELECT actor_email, partner_id, partner_name FROM notifications WHERE invitation_token = ? LIMIT 1",
		token,
	).Scan(&notif)

	if err := c.services.Notification.AcceptPartnerInvitation(ctx, token, userID); err != nil {
		c.log.Errorf("error accepting partner invitation: %v", err)
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// ── Mutual partnership: update original record + create reverse record ──

	// 1. Mark the original partner record (owned by the inviter, about the acceptor) as active
	c.db.Exec(
		"UPDATE partners SET status = 'active', updated_at = NOW() WHERE primary_contact_email = ? AND status = 'invited'",
		userID,
	)

	// 1b. Sync the acceptor's Privy wallet address into the partner record so the inviter
	// can see it when looking up the partner (e.g. for @mention send-money).
	var acceptorWallet string
	c.db.Raw("SELECT privy_wallet_address FROM users WHERE email = ? LIMIT 1", userID).Scan(&acceptorWallet)
	if acceptorWallet != "" {
		// Use jsonb_set so we don't overwrite any existing keys in wallet_addresses
		walletValue := fmt.Sprintf(`"%s"`, acceptorWallet)
		c.db.Exec(
			`UPDATE partners SET wallet_addresses = jsonb_set(COALESCE(wallet_addresses, '{}'), '{solana}', ?::jsonb, true), updated_at = NOW() WHERE primary_contact_email = ?`,
			walletValue, userID,
		)
		c.log.Infof("✅ Synced wallet %s into partner record(s) for %s", acceptorWallet, userID)
	}

	// 2. Look up the inviter's company name
	inviterCompanyName := ""
	if notif.ActorEmail != "" {
		var company struct{ Name string }
		c.db.Raw("SELECT name FROM companies WHERE user_id = ? LIMIT 1", notif.ActorEmail).Scan(&company)
		inviterCompanyName = company.Name
	}
	if inviterCompanyName == "" {
		inviterCompanyName = notif.PartnerName // fallback to whatever we have
	}

	// 3. Create a reverse partner record so the acceptor sees the inviter in their partner list
	// Only create if one doesn't already exist
	if notif.ActorEmail != "" {
		var existingCount int64
		c.db.Raw(
			"SELECT COUNT(*) FROM partners WHERE user_id = ? AND primary_contact_email = ?",
			userID, notif.ActorEmail,
		).Scan(&existingCount)

		if existingCount == 0 {
			c.db.Exec(`
				INSERT INTO partners (id, external_id, user_id, legal_name, primary_contact_email, status, created_at, updated_at)
				VALUES (gen_random_uuid(), 'ptr_mutual_' || substr(gen_random_uuid()::text, 1, 8), ?, ?, ?, 'active', NOW(), NOW())
			`, userID, inviterCompanyName, notif.ActorEmail)
			c.log.Infof("✅ Created mutual partner record: %s ↔ %s", userID, notif.ActorEmail)
		}
	}

	ctx.JSON(http.StatusOK, gin.H{"status": "invitation_accepted"})
}

// DeclinePartnerInvitation declines a partner invitation
// @Summary Decline partner invitation
// @Tags Notifications
// @Param token path string true "Invitation Token"
// @Success 200 {object} gin.H
// @Failure 400 {object} ErrorResponse
// @Failure 404 {object} ErrorResponse
// @Security BearerAuth
// @Router /partners/invitation/{token}/decline [post]
func (c *Controller) DeclinePartnerInvitation(ctx *gin.Context) {
	userID := ctx.GetString("user_id")
	if userID == "" {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}

	token := ctx.Param("token")
	if token == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "missing_token"})
		return
	}

	if err := c.services.Notification.DeclinePartnerInvitation(ctx, token, userID); err != nil {
		c.log.Errorf("error declining partner invitation: %v", err)
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"status": "invitation_declined"})
}

// generateInvitationToken generates a unique invitation token
func generateInvitationToken() string {
	return fmt.Sprintf("inv_%s_%d", uuid.New().String()[:8], time.Now().Unix())
}
