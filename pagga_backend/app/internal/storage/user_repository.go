package storage

import (
	"context"

	"pagga_backend/app/internal/models"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// UserRepository defines persistence operations for users.
type UserRepository interface {
	GetByID(ctx context.Context, id string) (*models.User, error)
	GetByEmail(ctx context.Context, email string) (*models.User, error)
	GetByPrivyUserID(ctx context.Context, privyUserID string) (*models.User, error)
	FindByPrivyLinkedAccount(ctx context.Context, linkedAccountID string) (*models.User, error)
	Create(ctx context.Context, user *models.User) error
	Update(ctx context.Context, user *models.User) error
	Delete(ctx context.Context, id string) error
	DecrementContractsRemaining(ctx context.Context, userID uint) error
}

type userRepository struct {
	db  *gorm.DB
	log logging.Logger
}

// NewUserRepository creates a new UserRepository.
func NewUserRepository(db *gorm.DB, log logging.Logger) UserRepository {
	return &userRepository{db: db, log: log}
}

func (r *userRepository) GetByID(ctx context.Context, id string) (*models.User, error) {
	var user models.User
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

func (r *userRepository) GetByEmail(ctx context.Context, email string) (*models.User, error) {
	var user models.User
	if err := r.db.WithContext(ctx).Where("email = ?", email).First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

func (r *userRepository) GetByPrivyUserID(ctx context.Context, privyUserID string) (*models.User, error) {
	var user models.User
	if err := r.db.WithContext(ctx).Where("privy_user_id = ?", privyUserID).First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

func (r *userRepository) FindByPrivyLinkedAccount(ctx context.Context, linkedAccountID string) (*models.User, error) {
	var user models.User
	if err := r.db.WithContext(ctx).Where("privy_linked_account_id = ?", linkedAccountID).First(&user).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

func (r *userRepository) Create(ctx context.Context, user *models.User) error {
	return r.db.WithContext(ctx).Create(user).Error
}

func (r *userRepository) Update(ctx context.Context, user *models.User) error {
	return r.db.WithContext(ctx).Save(user).Error
}

func (r *userRepository) Delete(ctx context.Context, id string) error {
	return r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.User{}).Error
}

func (r *userRepository) DecrementContractsRemaining(ctx context.Context, userID uint) error {
	return r.db.WithContext(ctx).
		Model(&models.User{}).
		Where("id = ? AND contracts_remaining > 0", userID).
		UpdateColumn("contracts_remaining", gorm.Expr("contracts_remaining - 1")).Error
}
