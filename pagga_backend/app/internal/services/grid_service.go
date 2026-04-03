package services

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// GridService wraps the Squads Grid API for stablecoin-native treasury operations.
// Grid provides programmable non-custodial accounts on Solana with USDC support.
type GridService struct {
	db     *gorm.DB
	cfg    *config.Config
	log    *logging.Logger
	client *http.Client
}

// NewGridService creates a new Grid service instance.
func NewGridService(db *gorm.DB, cfg *config.Config, log *logging.Logger) *GridService {
	return &GridService{
		db:  db,
		cfg: cfg,
		log: log,
		client: &http.Client{
			Timeout: 30 * time.Second,
		},
	}
}

// ---------------------------------------------------------------------------
// Request / Response types
// ---------------------------------------------------------------------------

// GridAccount represents a Grid smart account.
type GridAccount struct {
	Address   string `json:"address"`
	Memo      string `json:"memo,omitempty"`
	Type      string `json:"type,omitempty"`
	Status    string `json:"status,omitempty"`
	CreatedAt string `json:"createdAt,omitempty"`
}

// GridBalance represents a token balance inside a Grid account.
type GridBalance struct {
	Mint     string `json:"mint"`
	Amount   string `json:"amount"`
	Decimals int    `json:"decimals"`
	Symbol   string `json:"symbol"`
}

// GridBalancesResponse is the response from the balances endpoint.
type GridBalancesResponse struct {
	Balances []GridBalance `json:"balances"`
}

// GridTransfer represents a single transfer record.
type GridTransfer struct {
	Signature string  `json:"signature"`
	Amount    string  `json:"amount"`
	Token     string  `json:"token,omitempty"`
	From      string  `json:"from"`
	To        string  `json:"to"`
	Timestamp string  `json:"timestamp,omitempty"`
	Status    string  `json:"status,omitempty"`
}

// GridTransfersResponse is the response from the transfers endpoint.
type GridTransfersResponse struct {
	Transfers []GridTransfer `json:"transfers"`
}

// GridCreateAccountRequest is the body for POST /accounts.
type GridCreateAccountRequest struct {
	Type      string   `json:"type"`                // "email" or "signers"
	Email     string   `json:"email,omitempty"`      // required if type == "email"
	Signers   []string `json:"signers,omitempty"`    // required if type == "signers"
	Threshold int      `json:"threshold,omitempty"`  // required if type == "signers"
	Memo      string   `json:"memo,omitempty"`
}

// GridPaymentIntentRequest is the body for POST /payment-intents.
type GridPaymentIntentRequest struct {
	Amount      string `json:"amount"`
	Currency    string `json:"currency"`
	Destination string `json:"destination"`
	TokenMint   string `json:"tokenMint,omitempty"`
	Memo        string `json:"memo,omitempty"`
}

// GridPaymentIntentResponse is the response from creating a payment intent.
type GridPaymentIntentResponse struct {
	ID              string `json:"id"`
	Amount          string `json:"amount"`
	Currency        string `json:"currency"`
	Status          string `json:"status"`
	Destination     string `json:"destination"`
	AuthorizationURL string `json:"authorizationUrl,omitempty"`
	CreatedAt       string `json:"createdAt,omitempty"`
}

// GridSpendingLimitRequest is the body for POST /spending-limits.
type GridSpendingLimitRequest struct {
	Amount       string   `json:"amount"`
	Period       string   `json:"period"` // "daily", "weekly", "monthly"
	Destinations []string `json:"destinations,omitempty"`
	TokenMint    string   `json:"tokenMint,omitempty"`
}

// GridSpendingLimit is the response for a spending limit.
type GridSpendingLimit struct {
	Address      string   `json:"spendingLimitAddress"`
	Amount       string   `json:"amount"`
	Period       string   `json:"period"`
	Remaining    string   `json:"remaining"`
	Destinations []string `json:"destinations,omitempty"`
	CreatedAt    string   `json:"createdAt,omitempty"`
}

// GridStandingOrderRequest is the body for POST /standing-orders.
type GridStandingOrderRequest struct {
	Recipient string `json:"recipient"`
	Amount    string `json:"amount"`
	Frequency string `json:"frequency"` // "daily", "weekly", "monthly"
	TokenMint string `json:"tokenMint,omitempty"`
	StartDate string `json:"startDate,omitempty"`
	EndDate   string `json:"endDate,omitempty"`
	Memo      string `json:"memo,omitempty"`
}

// GridStandingOrder is the response for a standing order.
type GridStandingOrder struct {
	ID            string `json:"standingOrderId"`
	Recipient     string `json:"recipient"`
	Amount        string `json:"amount"`
	Frequency     string `json:"frequency"`
	Status        string `json:"status"`
	NextExecution string `json:"nextExecution,omitempty"`
	CreatedAt     string `json:"createdAt,omitempty"`
}

// ---------------------------------------------------------------------------
// Account operations
// ---------------------------------------------------------------------------

// CreateAccount creates a new Grid smart account.
func (g *GridService) CreateAccount(ctx context.Context, req *GridCreateAccountRequest) (*GridAccount, error) {
	g.log.Info("Creating Grid account", map[string]interface{}{
		"type": req.Type,
		"memo": req.Memo,
	})

	var result GridAccount
	if err := g.post(ctx, "/api/v1/smart-accounts", req, &result); err != nil {
		return nil, fmt.Errorf("grid: create account: %w", err)
	}
	return &result, nil
}

// GetBalances returns token balances for a Grid account.
func (g *GridService) GetBalances(ctx context.Context, address string) (*GridBalancesResponse, error) {
	path := fmt.Sprintf("/api/v1/smart-accounts/%s/balances", address)

	var result GridBalancesResponse
	if err := g.get(ctx, path, &result); err != nil {
		return nil, fmt.Errorf("grid: get balances: %w", err)
	}
	return &result, nil
}

// GetTransfers returns transfer history for a Grid account.
func (g *GridService) GetTransfers(ctx context.Context, address string) (*GridTransfersResponse, error) {
	path := fmt.Sprintf("/api/v1/smart-accounts/%s/transfers", address)

	var result GridTransfersResponse
	if err := g.get(ctx, path, &result); err != nil {
		return nil, fmt.Errorf("grid: get transfers: %w", err)
	}
	return &result, nil
}

// ---------------------------------------------------------------------------
// Payment operations
// ---------------------------------------------------------------------------

// CreatePaymentIntent creates a payment intent to move funds.
func (g *GridService) CreatePaymentIntent(ctx context.Context, accountAddress string, req *GridPaymentIntentRequest) (*GridPaymentIntentResponse, error) {
	g.log.Info("Creating Grid payment intent", map[string]interface{}{
		"account":     accountAddress,
		"amount":      req.Amount,
		"destination": req.Destination,
	})

	path := fmt.Sprintf("/api/v1/smart-accounts/%s/payment-intent", accountAddress)

	var result GridPaymentIntentResponse
	if err := g.post(ctx, path, req, &result); err != nil {
		return nil, fmt.Errorf("grid: create payment intent: %w", err)
	}
	return &result, nil
}

// ---------------------------------------------------------------------------
// Spending limits
// ---------------------------------------------------------------------------

// CreateSpendingLimit sets a spending limit on a Grid account.
func (g *GridService) CreateSpendingLimit(ctx context.Context, address string, req *GridSpendingLimitRequest) (*GridSpendingLimit, error) {
	g.log.Info("Creating Grid spending limit", map[string]interface{}{
		"account": address,
		"amount":  req.Amount,
		"period":  req.Period,
	})

	path := fmt.Sprintf("/api/v1/smart-accounts/%s/spending-limits", address)

	var result GridSpendingLimit
	if err := g.post(ctx, path, req, &result); err != nil {
		return nil, fmt.Errorf("grid: create spending limit: %w", err)
	}
	return &result, nil
}

// GetSpendingLimits returns all spending limits for a Grid account.
func (g *GridService) GetSpendingLimits(ctx context.Context, address string) ([]GridSpendingLimit, error) {
	path := fmt.Sprintf("/api/v1/smart-accounts/%s/spending-limits", address)

	var result []GridSpendingLimit
	if err := g.get(ctx, path, &result); err != nil {
		return nil, fmt.Errorf("grid: get spending limits: %w", err)
	}
	return result, nil
}

// ---------------------------------------------------------------------------
// Standing orders (recurring payments)
// ---------------------------------------------------------------------------

// CreateStandingOrder sets up a recurring payment from a Grid account.
func (g *GridService) CreateStandingOrder(ctx context.Context, address string, req *GridStandingOrderRequest) (*GridStandingOrder, error) {
	g.log.Info("Creating Grid standing order", map[string]interface{}{
		"account":   address,
		"recipient": req.Recipient,
		"amount":    req.Amount,
		"frequency": req.Frequency,
	})

	path := fmt.Sprintf("/api/v1/smart-accounts/%s/standing-orders", address)

	var result GridStandingOrder
	if err := g.post(ctx, path, req, &result); err != nil {
		return nil, fmt.Errorf("grid: create standing order: %w", err)
	}
	return &result, nil
}

// GetStandingOrders returns all standing orders for a Grid account.
func (g *GridService) GetStandingOrders(ctx context.Context, address string) ([]GridStandingOrder, error) {
	path := fmt.Sprintf("/api/v1/smart-accounts/%s/standing-orders", address)

	var result []GridStandingOrder
	if err := g.get(ctx, path, &result); err != nil {
		return nil, fmt.Errorf("grid: get standing orders: %w", err)
	}
	return result, nil
}

// CancelStandingOrder cancels a standing order.
func (g *GridService) CancelStandingOrder(ctx context.Context, address, orderID string) error {
	path := fmt.Sprintf("/api/v1/smart-accounts/%s/standing-orders/%s", address, orderID)

	if err := g.delete(ctx, path); err != nil {
		return fmt.Errorf("grid: cancel standing order: %w", err)
	}
	return nil
}

// ---------------------------------------------------------------------------
// Configured returns true when a Grid API key is present.
// ---------------------------------------------------------------------------

func (g *GridService) Configured() bool {
	return g.cfg.AppConfig.Grid.APIKey != ""
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

func (g *GridService) get(ctx context.Context, path string, out interface{}) error {
	url := g.cfg.AppConfig.Grid.BaseURL + path

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	g.setHeaders(req)

	return g.doRequest(req, out)
}

func (g *GridService) post(ctx context.Context, path string, body interface{}, out interface{}) error {
	url := g.cfg.AppConfig.Grid.BaseURL + path

	jsonData, err := json.Marshal(body)
	if err != nil {
		return fmt.Errorf("marshal request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewBuffer(jsonData))
	if err != nil {
		return err
	}
	g.setHeaders(req)

	return g.doRequest(req, out)
}

func (g *GridService) delete(ctx context.Context, path string) error {
	url := g.cfg.AppConfig.Grid.BaseURL + path

	req, err := http.NewRequestWithContext(ctx, http.MethodDelete, url, nil)
	if err != nil {
		return err
	}
	g.setHeaders(req)

	resp, err := g.client.Do(req)
	if err != nil {
		return fmt.Errorf("grid request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("grid API %d: %s", resp.StatusCode, string(body))
	}
	return nil
}

func (g *GridService) setHeaders(req *http.Request) {
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+g.cfg.AppConfig.Grid.APIKey)
	req.Header.Set("x-squads-network", g.cfg.AppConfig.Grid.Environment)
}

func (g *GridService) doRequest(req *http.Request, out interface{}) error {
	resp, err := g.client.Do(req)
	if err != nil {
		return fmt.Errorf("grid request failed: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return fmt.Errorf("read response: %w", err)
	}

	if resp.StatusCode >= 400 {
		g.log.Errorf("Grid API error %d: %s", resp.StatusCode, string(body))
		return fmt.Errorf("grid API %d: %s", resp.StatusCode, string(body))
	}

	if out != nil {
		if err := json.Unmarshal(body, out); err != nil {
			return fmt.Errorf("unmarshal response: %w", err)
		}
	}
	return nil
}
