package services

import (
	"context"
	"fmt"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/pkg/logging"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// InvoiceAgent handles invoice generation with blockchain payment support via x402
type InvoiceAgent struct {
	db            *gorm.DB
	cfg           *config.Config
	log           *logging.Logger
	x402Service   *X402Service
	solanaService *SolanaService
}

// InvoiceGenerationRequest represents a request to generate an invoice
type InvoiceGenerationRequest struct {
	ClientName        string  `json:"client_name"`
	ClientEmail       string  `json:"client_email"`
	ClientAddress     string  `json:"client_address,omitempty"`
	Amount            float64 `json:"amount"`
	Currency          string  `json:"currency"` // USDC, USDT, SOL, etc.
	Description       string  `json:"description"`
	DueDate           string  `json:"due_date,omitempty"`
	LineItems         []InvoiceLineItem `json:"line_items,omitempty"`
	PaymentMethod     string  `json:"payment_method"` // "crypto" or "traditional"
	WalletAddress     string  `json:"wallet_address,omitempty"` // Solana wallet for crypto payments
	Notes             string  `json:"notes,omitempty"`
}

// InvoiceLineItem represents a single line item in an invoice
type InvoiceLineItem struct {
	Description string  `json:"description"`
	Quantity    float64 `json:"quantity"`
	UnitPrice   float64 `json:"unit_price"`
	Amount      float64 `json:"amount"`
}

// InvoiceGenerationResponse represents the generated invoice with payment details
type InvoiceGenerationResponse struct {
	InvoiceID         string            `json:"invoice_id"`
	InvoiceNumber     string            `json:"invoice_number"`
	ClientName        string            `json:"client_name"`
	Amount            float64           `json:"amount"`
	Currency          string            `json:"currency"`
	Description       string            `json:"description"`
	Status            string            `json:"status"`
	PaymentMethod     string            `json:"payment_method"`

	// Crypto payment details (via x402)
	X402InvoiceID     string            `json:"x402_invoice_id,omitempty"`
	PaymentURL        string            `json:"payment_url,omitempty"`
	PaymentAddress    string            `json:"payment_address,omitempty"`
	PaymentQRCode     string            `json:"payment_qr_code,omitempty"`

	// Traditional payment details
	BankDetails       map[string]string `json:"bank_details,omitempty"`

	// Invoice metadata
	IssuedDate        time.Time         `json:"issued_date"`
	DueDate           time.Time         `json:"due_date,omitempty"`
	ExpiresAt         time.Time         `json:"expires_at,omitempty"`
	CreatedAt         time.Time         `json:"created_at"`
}

// NewInvoiceAgent creates a new invoice agent with x402 integration
func NewInvoiceAgent(db *gorm.DB, cfg *config.Config, log *logging.Logger, x402Service *X402Service, solanaService *SolanaService) *InvoiceAgent {
	return &InvoiceAgent{
		db:            db,
		cfg:           cfg,
		log:           log,
		x402Service:   x402Service,
		solanaService: solanaService,
	}
}

// GenerateInvoice creates a new invoice with optional blockchain payment support
func (ia *InvoiceAgent) GenerateInvoice(ctx context.Context, req *InvoiceGenerationRequest) (*InvoiceGenerationResponse, error) {
	ia.log.Info("Generating invoice", map[string]interface{}{
		"client_name":    req.ClientName,
		"amount":         req.Amount,
		"currency":       req.Currency,
		"payment_method": req.PaymentMethod,
	})

	// Validate request
	if err := ia.validateInvoiceRequest(req); err != nil {
		return nil, fmt.Errorf("invalid invoice request: %w", err)
	}

	// Generate invoice ID and number
	invoiceID := uuid.New().String()
	invoiceNumber := ia.generateInvoiceNumber()

	// Set default currency if not specified
	if req.Currency == "" {
		req.Currency = "USDC"
	}

	// Parse due date
	var dueDate time.Time
	if req.DueDate != "" {
		parsedDate, err := time.Parse("2006-01-02", req.DueDate)
		if err == nil {
			dueDate = parsedDate
		} else {
			// Default to 30 days from now
			dueDate = time.Now().AddDate(0, 0, 30)
		}
	} else {
		dueDate = time.Now().AddDate(0, 0, 30)
	}

	// Create base invoice response
	invoice := &InvoiceGenerationResponse{
		InvoiceID:      invoiceID,
		InvoiceNumber:  invoiceNumber,
		ClientName:     req.ClientName,
		Amount:         req.Amount,
		Currency:       req.Currency,
		Description:    req.Description,
		Status:         "pending",
		PaymentMethod:  req.PaymentMethod,
		IssuedDate:     time.Now(),
		DueDate:        dueDate,
		CreatedAt:      time.Now(),
	}

	// If payment method is crypto, integrate with x402
	if req.PaymentMethod == "crypto" && req.WalletAddress != "" {
		ia.log.Info("Creating x402 blockchain invoice", map[string]interface{}{
			"invoice_id":     invoiceID,
			"wallet_address": req.WalletAddress,
		})

		// Validate Solana address
		if !ia.solanaService.ValidateAddress(req.WalletAddress) {
			return nil, fmt.Errorf("invalid Solana wallet address: %s", req.WalletAddress)
		}

		// Create x402 invoice
		x402Req := &InvoiceRequest{
			Amount:      req.Amount,
			Currency:    req.Currency,
			Description: fmt.Sprintf("Invoice %s - %s", invoiceNumber, req.Description),
			Recipient:   req.WalletAddress,
			Metadata: map[string]string{
				"invoice_id":     invoiceID,
				"invoice_number": invoiceNumber,
				"client_name":    req.ClientName,
				"client_email":   req.ClientEmail,
			},
		}

		x402Invoice, err := ia.x402Service.CreateInvoice(ctx, x402Req)
		if err != nil {
			ia.log.Error("Failed to create x402 invoice", map[string]interface{}{
				"error": err.Error(),
			})
			return nil, fmt.Errorf("failed to create blockchain invoice: %w", err)
		}

		// Add x402 payment details to invoice
		invoice.X402InvoiceID = x402Invoice.InvoiceID
		invoice.PaymentURL = x402Invoice.PaymentURL
		invoice.PaymentAddress = x402Invoice.PaymentAddress
		invoice.ExpiresAt = x402Invoice.ExpiresAt

		// Generate QR code URL for easy payment
		invoice.PaymentQRCode = ia.generatePaymentQRCode(x402Invoice.PaymentURL)

		ia.log.Info("Blockchain invoice created successfully", map[string]interface{}{
			"invoice_id":      invoiceID,
			"x402_invoice_id": x402Invoice.InvoiceID,
			"payment_url":     x402Invoice.PaymentURL,
		})
	} else {
		// Traditional payment method - add bank details
		invoice.BankDetails = ia.getDefaultBankDetails()
	}

	// TODO: Store invoice in database
	// In production, you would save this to an invoices table

	ia.log.Info("Invoice generated successfully", map[string]interface{}{
		"invoice_id":     invoiceID,
		"invoice_number": invoiceNumber,
		"payment_method": req.PaymentMethod,
	})

	return invoice, nil
}

// VerifyInvoicePayment verifies that an invoice has been paid (blockchain verification)
func (ia *InvoiceAgent) VerifyInvoicePayment(ctx context.Context, invoiceID string, transactionID string) (bool, error) {
	ia.log.Info("Verifying invoice payment", map[string]interface{}{
		"invoice_id":     invoiceID,
		"transaction_id": transactionID,
	})

	// TODO: Retrieve invoice from database to get x402_invoice_id
	// For now, assume invoiceID is the x402_invoice_id

	verification, err := ia.x402Service.VerifyPayment(ctx, invoiceID, transactionID)
	if err != nil {
		return false, fmt.Errorf("failed to verify payment: %w", err)
	}

	if verification.Verified {
		ia.log.Info("Payment verified successfully", map[string]interface{}{
			"invoice_id":     invoiceID,
			"transaction_id": transactionID,
			"amount":         verification.Amount,
		})

		// TODO: Update invoice status to "paid" in database
	}

	return verification.Verified, nil
}

// GetInvoiceStatus retrieves the current status of an invoice
func (ia *InvoiceAgent) GetInvoiceStatus(ctx context.Context, invoiceID string) (string, error) {
	// TODO: Retrieve from database
	// For now, use x402 service
	status, err := ia.x402Service.GetInvoiceStatus(ctx, invoiceID)
	if err != nil {
		return "", fmt.Errorf("failed to get invoice status: %w", err)
	}

	return status, nil
}

// validateInvoiceRequest validates the invoice generation request
func (ia *InvoiceAgent) validateInvoiceRequest(req *InvoiceGenerationRequest) error {
	if req.ClientName == "" {
		return fmt.Errorf("client name is required")
	}

	if req.Amount <= 0 {
		return fmt.Errorf("amount must be greater than 0")
	}

	if req.Description == "" {
		return fmt.Errorf("description is required")
	}

	if req.PaymentMethod == "" {
		req.PaymentMethod = "traditional" // Default
	}

	if req.PaymentMethod != "crypto" && req.PaymentMethod != "traditional" {
		return fmt.Errorf("payment method must be 'crypto' or 'traditional'")
	}

	if req.PaymentMethod == "crypto" && req.WalletAddress == "" {
		return fmt.Errorf("wallet address is required for crypto payments")
	}

	return nil
}

// generateInvoiceNumber generates a unique invoice number
func (ia *InvoiceAgent) generateInvoiceNumber() string {
	// Format: INV-YYYYMMDD-XXXX
	now := time.Now()
	timestamp := now.Format("20060102")
	random := uuid.New().String()[:4]
	return fmt.Sprintf("INV-%s-%s", timestamp, random)
}

// generatePaymentQRCode generates a QR code URL for the payment
func (ia *InvoiceAgent) generatePaymentQRCode(paymentURL string) string {
	// Use a QR code generation service
	// Example: https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=URL
	return fmt.Sprintf("https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=%s", paymentURL)
}

// getDefaultBankDetails returns default bank account details for traditional payments
func (ia *InvoiceAgent) getDefaultBankDetails() map[string]string {
	// In production, retrieve from config or database
	return map[string]string{
		"bank_name":      "Example Bank",
		"account_name":   "Pagga Inc.",
		"account_number": "1234567890",
		"routing_number": "021000021",
		"swift_code":     "EXAMPLEUS33",
	}
}
