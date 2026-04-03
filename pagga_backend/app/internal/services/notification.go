package services

import (
	"context"
	"fmt"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/models"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"
)

// NotificationService handles notification business logic
type NotificationService interface {
	// Create a notification for a user
	CreateNotification(ctx context.Context, notification *models.Notification) error

	// Notify about contract events
	NotifyContractShared(ctx context.Context, contractID, contractTitle string, recipientIDs []string, senderName, senderEmail string) error
	NotifyContractSigned(ctx context.Context, contractID, contractTitle string, recipientIDs []string, signerName, signerEmail string) error
	NotifyContractFullySigned(ctx context.Context, contractID, contractTitle string, recipientIDs []string) error
	NotifySignatureRequested(ctx context.Context, contractID, contractTitle string, recipientIDs []string, requesterName string) error

	// Notify about reimbursement events
	NotifyReimbursementApproved(ctx context.Context, reimbursementID string, amount float64, currency string, recipientIDs []string) error
	NotifyReimbursementRejected(ctx context.Context, reimbursementID string, amount float64, currency string, recipientIDs []string, reason string) error

	// Notify about partner/team events
	NotifyPartnerInvited(ctx context.Context, partnerID, partnerName, invitationToken, inviterName, inviterEmail, recipientEmail string) error
	NotifyPartnerAccepted(ctx context.Context, partnerID, partnerName string, recipientIDs []string, acceptorName string) error
	NotifyPartnerDeclined(ctx context.Context, partnerID, partnerName string, recipientIDs []string, declinerName string) error
	NotifyPartnerRemoved(ctx context.Context, partnerID, partnerName string, recipientIDs []string, removerName string) error

	// Get notifications
	GetUserNotifications(ctx context.Context, userID string, limit, offset int) ([]models.Notification, error)
	GetUnreadNotifications(ctx context.Context, userID string) ([]models.Notification, error)
	GetNotificationSummary(ctx context.Context, userID string) (*models.NotificationSummary, error)

	// Mark as read
	MarkAsRead(ctx context.Context, notificationID uint, userID string) error
	MarkAllAsRead(ctx context.Context, userID string) error

	// Partner invitation actions
	AcceptPartnerInvitation(ctx context.Context, invitationToken, userEmail string) error
	DeclinePartnerInvitation(ctx context.Context, invitationToken, userEmail string) error
}

type notificationService struct {
	storage *storage.Storage
	log     *logging.Logger
	email   EmailSender
	cfg     *config.Config
}

// NewNotificationService creates a new notification service
func NewNotificationService(storage *storage.Storage, log *logging.Logger, email EmailSender, cfg *config.Config) NotificationService {
	return &notificationService{
		storage: storage,
		log:     log,
		email:   email,
		cfg:     cfg,
	}
}

func (s *notificationService) CreateNotification(ctx context.Context, notification *models.Notification) error {
	if notification.UserID == "" {
		return fmt.Errorf("user_id is required")
	}
	if notification.Title == "" {
		return fmt.Errorf("title is required")
	}
	if notification.Message == "" {
		return fmt.Errorf("message is required")
	}

	return s.storage.Notification.Create(ctx, notification)
}

func (s *notificationService) NotifyContractShared(ctx context.Context, contractID, contractTitle string, recipientIDs []string, senderName, senderEmail string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:     recipientID,
			Type:       models.NotificationTypeContractShared,
			Title:      "Contract Shared With You",
			Message:    fmt.Sprintf("%s shared \"%s\" with you", senderName, contractTitle),
			ContractID: &contractID,
			ActionURL:  fmt.Sprintf("/dashboard/legal/contracts/%s", contractID),
			ActorID:    &recipientID,
			ActorName:  senderName,
			ActorEmail: senderEmail,
			IconType:   "share",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

func (s *notificationService) NotifyContractSigned(ctx context.Context, contractID, contractTitle string, recipientIDs []string, signerName, signerEmail string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:     recipientID,
			Type:       models.NotificationTypeContractSigned,
			Title:      "Contract Signed",
			Message:    fmt.Sprintf("%s signed \"%s\"", signerName, contractTitle),
			ContractID: &contractID,
			ActionURL:  fmt.Sprintf("/dashboard/legal/contracts/%s", contractID),
			ActorName:  signerName,
			ActorEmail: signerEmail,
			IconType:   "signature",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

func (s *notificationService) NotifyContractFullySigned(ctx context.Context, contractID, contractTitle string, recipientIDs []string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:     recipientID,
			Type:       models.NotificationTypeContractFullySigned,
			Title:      "Contract Fully Executed",
			Message:    fmt.Sprintf("\"%s\" has been signed by all parties", contractTitle),
			ContractID: &contractID,
			ActionURL:  fmt.Sprintf("/dashboard/legal/contracts/%s", contractID),
			IconType:   "check-circle",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

func (s *notificationService) NotifySignatureRequested(ctx context.Context, contractID, contractTitle string, recipientIDs []string, requesterName string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:     recipientID,
			Type:       models.NotificationTypeSignatureRequested,
			Title:      "Signature Required",
			Message:    fmt.Sprintf("%s requests your signature on \"%s\"", requesterName, contractTitle),
			ContractID: &contractID,
			ActionURL:  fmt.Sprintf("/dashboard/legal/contracts/%s", contractID),
			ActorName:  requesterName,
			IconType:   "file-signature",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

func (s *notificationService) GetUserNotifications(ctx context.Context, userID string, limit, offset int) ([]models.Notification, error) {
	return s.storage.Notification.GetByUserID(ctx, userID, limit, offset)
}

func (s *notificationService) GetUnreadNotifications(ctx context.Context, userID string) ([]models.Notification, error) {
	s.log.Infof("🔔 SERVICE: Getting unread notifications for user_id: '%s'", userID)
	notifications, err := s.storage.Notification.GetUnreadByUserID(ctx, userID, 50)
	s.log.Infof("🔔 SERVICE: Found %d unread notifications for user_id: '%s', err: %v", len(notifications), userID, err)
	return notifications, err
}

func (s *notificationService) GetNotificationSummary(ctx context.Context, userID string) (*models.NotificationSummary, error) {
	return s.storage.Notification.GetSummary(ctx, userID)
}

func (s *notificationService) MarkAsRead(ctx context.Context, notificationID uint, userID string) error {
	return s.storage.Notification.MarkAsRead(ctx, notificationID, userID)
}

func (s *notificationService) MarkAllAsRead(ctx context.Context, userID string) error {
	return s.storage.Notification.MarkAllAsRead(ctx, userID)
}

func (s *notificationService) NotifyReimbursementApproved(ctx context.Context, reimbursementID string, amount float64, currency string, recipientIDs []string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:    recipientID,
			Type:      "REIMBURSEMENT_APPROVED",
			Title:     "Reimbursement Approved",
			Message:   fmt.Sprintf("Your reimbursement of %.2f %s has been approved", amount, currency),
			ActionURL: "/dashboard/billing/reimbursements",
			IconType:  "check-circle",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create reimbursement approval notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

func (s *notificationService) NotifyReimbursementRejected(ctx context.Context, reimbursementID string, amount float64, currency string, recipientIDs []string, reason string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:    recipientID,
			Type:      "REIMBURSEMENT_REJECTED",
			Title:     "Reimbursement Rejected",
			Message:   fmt.Sprintf("Your reimbursement of %.2f %s was rejected. Reason: %s", amount, currency, reason),
			ActionURL: "/dashboard/billing/reimbursements",
			IconType:  "x-circle",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create reimbursement rejection notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

// Partner invitation notifications

func (s *notificationService) NotifyPartnerInvited(ctx context.Context, partnerID, partnerName, invitationToken, inviterName, inviterEmail, recipientEmail string) error {
	notification := &models.Notification{
		UserID:           recipientEmail, // Use email as user ID until they accept
		Type:             models.NotificationTypePartnerInvited,
		Title:            "Partner Invitation",
		Message:          fmt.Sprintf("%s invited you to join %s as a partner", inviterName, partnerName),
		PartnerID:        &partnerID,
		PartnerName:      partnerName,
		InvitationToken:  invitationToken,
		InvitationStatus: "pending",
		ActionURL:        "/dashboard/partners", // no dedicated invitation page; show partners list
		ActorName:        inviterName,
		ActorEmail:       inviterEmail,
		IconType:         "user-plus",
	}

	if err := s.storage.Notification.Create(ctx, notification); err != nil {
		s.log.Errorf("failed to create partner invitation notification: %v", err)
		return err
	}

	// Build the invitation URL
	baseURL := "https://stage.pagga.io"
	if s.cfg != nil && s.cfg.AppConfig.Api.FrontendURL != "" {
		baseURL = s.cfg.AppConfig.Api.FrontendURL
	}
	actionURL := fmt.Sprintf("%s/invite/%s", baseURL, invitationToken)

	// Send actual invitation email (fails gracefully — DB record already persisted)
	if err := s.email.SendPartnerInvitation(recipientEmail, inviterName, partnerName, actionURL); err != nil {
		s.log.Warnf("⚠️ Failed to send partner invitation email to %s: %v (DB record saved)", recipientEmail, err)
	} else {
		s.log.Infof("✉️ Partner invitation email sent to %s for %s", recipientEmail, partnerName)
	}

	return nil
}

func (s *notificationService) NotifyPartnerAccepted(ctx context.Context, partnerID, partnerName string, recipientIDs []string, acceptorName string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:      recipientID,
			Type:        models.NotificationTypePartnerAccepted,
			Title:       "Partner Invitation Accepted",
			Message:     fmt.Sprintf("%s accepted the invitation to join %s", acceptorName, partnerName),
			PartnerID:   &partnerID,
			PartnerName: partnerName,
			ActionURL:   fmt.Sprintf("/dashboard/partners/%s", partnerID),
			ActorName:   acceptorName,
			IconType:    "check-circle",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create partner accepted notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

func (s *notificationService) NotifyPartnerDeclined(ctx context.Context, partnerID, partnerName string, recipientIDs []string, declinerName string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:      recipientID,
			Type:        models.NotificationTypePartnerDeclined,
			Title:       "Partner Invitation Declined",
			Message:     fmt.Sprintf("%s declined the invitation to join %s", declinerName, partnerName),
			PartnerID:   &partnerID,
			PartnerName: partnerName,
			ActionURL:   fmt.Sprintf("/dashboard/partners/%s", partnerID),
			ActorName:   declinerName,
			IconType:    "x-circle",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create partner declined notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

func (s *notificationService) NotifyPartnerRemoved(ctx context.Context, partnerID, partnerName string, recipientIDs []string, removerName string) error {
	for _, recipientID := range recipientIDs {
		notification := &models.Notification{
			UserID:      recipientID,
			Type:        models.NotificationTypePartnerRemoved,
			Title:       "Partner Removed",
			Message:     fmt.Sprintf("%s removed a partner from %s", removerName, partnerName),
			PartnerID:   &partnerID,
			PartnerName: partnerName,
			ActionURL:   fmt.Sprintf("/dashboard/partners"),
			ActorName:   removerName,
			IconType:    "user-minus",
		}

		if err := s.storage.Notification.Create(ctx, notification); err != nil {
			s.log.Errorf("failed to create partner removed notification for user %s: %v", recipientID, err)
		}
	}
	return nil
}

// Partner invitation actions

func (s *notificationService) AcceptPartnerInvitation(ctx context.Context, invitationToken, userEmail string) error {
	// Find the notification by invitation token
	notification, err := s.storage.Notification.GetByInvitationToken(ctx, invitationToken)
	if err != nil {
		return fmt.Errorf("invitation not found: %w", err)
	}

	if notification.InvitationStatus != "pending" {
		return fmt.Errorf("invitation already %s", notification.InvitationStatus)
	}

	// Update invitation status
	notification.InvitationStatus = "accepted"
	if err := s.storage.Notification.Update(ctx, notification); err != nil {
		return fmt.Errorf("failed to update invitation: %w", err)
	}

	// Notify the inviter and other partners
	// This would typically integrate with a partner service to add the user to the company
	s.log.Infof("✅ Partner invitation accepted by %s for %s", userEmail, notification.PartnerName)

	return nil
}

func (s *notificationService) DeclinePartnerInvitation(ctx context.Context, invitationToken, userEmail string) error {
	// Find the notification by invitation token
	notification, err := s.storage.Notification.GetByInvitationToken(ctx, invitationToken)
	if err != nil {
		return fmt.Errorf("invitation not found: %w", err)
	}

	if notification.InvitationStatus != "pending" {
		return fmt.Errorf("invitation already %s", notification.InvitationStatus)
	}

	// Update invitation status
	notification.InvitationStatus = "declined"
	if err := s.storage.Notification.Update(ctx, notification); err != nil {
		return fmt.Errorf("failed to update invitation: %w", err)
	}

	s.log.Infof("❌ Partner invitation declined by %s for %s", userEmail, notification.PartnerName)

	return nil
}
