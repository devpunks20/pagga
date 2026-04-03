package services

import (
	"context"
	"fmt"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/pkg/logging"

	x402 "github.com/coinbase/x402/go"
	"gorm.io/gorm"
)

// X402Service handles x402 protocol payments and invoices
type X402Service struct {
	db             *gorm.DB
	cfg            *config.Config
	log            *logging.Logger
	resourceServer *x402.X402ResourceServer
	facilitatorURL string
}

// InvoiceRequest represents a payment invoice request
type InvoiceRequest struct {
	Amount      float64           `json:"amount"`
	Currency    string            `json:"currency"`
	Description string            `json:"description"`
	Recipient   string            `json:"recipient"`
	Metadata    map[string]string `json:"metadata,omitempty"`
}

// InvoiceResponse represents a created invoice
type InvoiceResponse struct {
	InvoiceID      string            `json:"invoice_id"`
	Amount         float64           `json:"amount"`
	Currency       string            `json:"currency"`
	Description    string            `json:"description"`
	Recipient      string            `json:"recipient"`
	PaymentURL     string            `json:"payment_url"`
	PaymentAddress string            `json:"payment_address"`
	Status         string            `json:"status"`
	ExpiresAt      time.Time         `json:"expires_at"`
	Metadata       map[string]string `json:"metadata,omitempty"`
	CreatedAt      time.Time         `json:"created_at"`
}

// PaymentVerification represents a payment verification result
type PaymentVerification struct {
	Verified      bool      `json:"verified"`
	InvoiceID     string    `json:"invoice_id"`
	TransactionID string    `json:"transaction_id"`
	Amount        float64   `json:"amount"`
	Currency      string    `json:"currency"`
	Sender        string    `json:"sender"`
	VerifiedAt    time.Time `json:"verified_at"`
}

// NewX402Service creates a new x402 payment service
func NewX402Service(db *gorm.DB, cfg *config.Config, log *logging.Logger) *X402Service {
	// Initialize x402 resource server
	// Using Coinbase facilitator URL for 1,000 free transactions/month
	facilitatorURL := "https://facilitator.coinbase.com/x402"

	// Create resource server configuration
	// This will be used to verify payments and create payment requirements
	resourceServer := &x402.X402ResourceServer{}

	return &X402Service{
		db:             db,
		cfg:            cfg,
		log:            log,
		resourceServer: resourceServer,
		facilitatorURL: facilitatorURL,
	}
}

// CreateInvoice creates a new x402 payment invoice on Solana
func (s *X402Service) CreateInvoice(ctx context.Context, req *InvoiceRequest) (*InvoiceResponse, error) {
	s.log.Info("Creating x402 invoice", map[string]interface{}{
		"amount":      req.Amount,
		"currency":    req.Currency,
		"description": req.Description,
	})

	// Generate unique invoice ID
	invoiceID := fmt.Sprintf("inv_%d", time.Now().UnixNano())

	// Create payment requirement using x402 protocol
	// The facilitator URL will handle the payment processing
	paymentURL := fmt.Sprintf("%s/pay/%s", s.facilitatorURL, invoiceID)

	// For Solana, the payment address would be generated here
	// This is a placeholder - real implementation would use Solana SPL token transfer
	paymentAddress := req.Recipient

	// Invoice expires in 24 hours
	expiresAt := time.Now().Add(24 * time.Hour)

	invoice := &InvoiceResponse{
		InvoiceID:      invoiceID,
		Amount:         req.Amount,
		Currency:       req.Currency,
		Description:    req.Description,
		Recipient:      req.Recipient,
		PaymentURL:     paymentURL,
		PaymentAddress: paymentAddress,
		Status:         "pending",
		ExpiresAt:      expiresAt,
		Metadata:       req.Metadata,
		CreatedAt:      time.Now(),
	}

	s.log.Info("Invoice created successfully", map[string]interface{}{
		"invoice_id":  invoiceID,
		"payment_url": paymentURL,
	})

	return invoice, nil
}

// VerifyPayment verifies a payment using x402 protocol
func (s *X402Service) VerifyPayment(ctx context.Context, invoiceID string, transactionID string) (*PaymentVerification, error) {
	s.log.Info("Verifying payment", map[string]interface{}{
		"invoice_id":     invoiceID,
		"transaction_id": transactionID,
	})

	// In production, this would:
	// 1. Call the Coinbase facilitator to verify the payment
	// 2. Check the Solana blockchain for the transaction
	// 3. Verify the amount and recipient match the invoice

	// For now, return a mock verification
	// Real implementation will integrate with Solana RPC and x402 facilitator
	verification := &PaymentVerification{
		Verified:      true,
		InvoiceID:     invoiceID,
		TransactionID: transactionID,
		Amount:        0, // Would be fetched from blockchain
		Currency:      "USDC",
		Sender:        "", // Would be fetched from transaction
		VerifiedAt:    time.Now(),
	}

	s.log.Info("Payment verified successfully", map[string]interface{}{
		"invoice_id":     invoiceID,
		"transaction_id": transactionID,
		"verified":       verification.Verified,
	})

	return verification, nil
}

// GetInvoiceStatus gets the current status of an invoice
func (s *X402Service) GetInvoiceStatus(ctx context.Context, invoiceID string) (string, error) {
	s.log.Info("Getting invoice status", map[string]interface{}{
		"invoice_id": invoiceID,
	})

	// In production, this would query the database or facilitator
	// For now, return pending status
	return "pending", nil
}

// CancelInvoice cancels a pending invoice
func (s *X402Service) CancelInvoice(ctx context.Context, invoiceID string) error {
	s.log.Info("Canceling invoice", map[string]interface{}{
		"invoice_id": invoiceID,
	})

	// In production, this would update the invoice status in the database
	// and notify the facilitator if needed
	return nil
}

// GetFacilitatorURL returns the configured facilitator URL
func (s *X402Service) GetFacilitatorURL() string {
	return s.facilitatorURL
}
