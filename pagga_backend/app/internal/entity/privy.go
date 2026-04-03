package entity

import "pagga_backend/app/internal/models"

// PrivyAuthRequest for /privy/authenticate.
type PrivyAuthRequest struct {
	LinkedAccountType  string `json:"linked_account_type" binding:"required"`
	LinkedAccountID    string `json:"linked_account_id" binding:"required"`
	PrivyUserID        string `json:"privy_user_id"`
	PrivyWalletAddress string `json:"privy_wallet_address"`
}

// PrivyAuthResponse is returned after successful Privy authentication.
type PrivyAuthResponse struct {
	User         *models.User `json:"user"`
	AccessToken  string       `json:"access_token"`
	RefreshToken string       `json:"refresh_token"`
	PrivyUserID  string       `json:"privy_user_id"`
}
