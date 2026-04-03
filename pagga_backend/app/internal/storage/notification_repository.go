package storage

import (
	"context"
	"time"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// NotificationRepository defines persistence operations for notifications.
type NotificationRepository interface {
	Create(ctx context.Context, notification *models.Notification) error
	Update(ctx context.Context, notification *models.Notification) error
	GetByUserID(ctx context.Context, userID string, limit, offset int) ([]models.Notification, error)
	GetUnreadByUserID(ctx context.Context, userID string, limit int) ([]models.Notification, error)
	GetByInvitationToken(ctx context.Context, token string) (*models.Notification, error)
	MarkAsRead(ctx context.Context, notificationID uint, userID string) error
	MarkAllAsRead(ctx context.Context, userID string) error
	GetSummary(ctx context.Context, userID string) (*models.NotificationSummary, error)
	DeleteOld(ctx context.Context, olderThan time.Time) error
}

type notificationRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewNotificationRepository creates NotificationRepository.
func NewNotificationRepository(db *gorm.DB, log logging.Logger) NotificationRepository {
	return &notificationRepository{db: db, log: log}
}

func (r *notificationRepository) Create(ctx context.Context, notification *models.Notification) error {
	return r.db.WithContext(ctx).Create(notification).Error
}

func (r *notificationRepository) Update(ctx context.Context, notification *models.Notification) error {
	return r.db.WithContext(ctx).Save(notification).Error
}

func (r *notificationRepository) GetByInvitationToken(ctx context.Context, token string) (*models.Notification, error) {
	var notification models.Notification
	if err := r.db.WithContext(ctx).
		Where("invitation_token = ?", token).
		First(&notification).Error; err != nil {
		return nil, err
	}
	return &notification, nil
}

func (r *notificationRepository) GetByUserID(ctx context.Context, userID string, limit, offset int) ([]models.Notification, error) {
	var notifications []models.Notification
	query := r.db.WithContext(ctx).
		Where("user_id = ?", userID).
		Order("created_at DESC")

	if limit > 0 {
		query = query.Limit(limit)
	}
	if offset > 0 {
		query = query.Offset(offset)
	}

	if err := query.Find(&notifications).Error; err != nil {
		return nil, err
	}
	return notifications, nil
}

func (r *notificationRepository) GetUnreadByUserID(ctx context.Context, userID string, limit int) ([]models.Notification, error) {
	var notifications []models.Notification
	query := r.db.WithContext(ctx).
		Where("user_id = ? AND is_read = ?", userID, false).
		Order("created_at DESC")

	if limit > 0 {
		query = query.Limit(limit)
	}

	if err := query.Find(&notifications).Error; err != nil {
		return nil, err
	}
	return notifications, nil
}

func (r *notificationRepository) MarkAsRead(ctx context.Context, notificationID uint, userID string) error {
	return r.db.WithContext(ctx).
		Model(&models.Notification{}).
		Where("id = ? AND user_id = ?", notificationID, userID).
		Update("is_read", true).Error
}

func (r *notificationRepository) MarkAllAsRead(ctx context.Context, userID string) error {
	return r.db.WithContext(ctx).
		Model(&models.Notification{}).
		Where("user_id = ? AND is_read = ?", userID, false).
		Update("is_read", true).Error
}

func (r *notificationRepository) GetSummary(ctx context.Context, userID string) (*models.NotificationSummary, error) {
	var summary models.NotificationSummary
	var total, unread, unreadToday int64

	// Total count
	if err := r.db.WithContext(ctx).
		Model(&models.Notification{}).
		Where("user_id = ?", userID).
		Count(&total).Error; err != nil {
		return nil, err
	}
	summary.Total = int(total)

	// Unread count
	if err := r.db.WithContext(ctx).
		Model(&models.Notification{}).
		Where("user_id = ? AND is_read = ?", userID, false).
		Count(&unread).Error; err != nil {
		return nil, err
	}
	summary.Unread = int(unread)

	// Unread today count
	today := time.Now().Truncate(24 * time.Hour)
	if err := r.db.WithContext(ctx).
		Model(&models.Notification{}).
		Where("user_id = ? AND is_read = ? AND created_at >= ?", userID, false, today).
		Count(&unreadToday).Error; err != nil {
		return nil, err
	}
	summary.UnreadToday = int(unreadToday)

	return &summary, nil
}

func (r *notificationRepository) DeleteOld(ctx context.Context, olderThan time.Time) error {
	return r.db.WithContext(ctx).
		Where("created_at < ?", olderThan).
		Delete(&models.Notification{}).Error
}
