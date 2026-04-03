package controller

import (
	"fmt"
	"net/http"

	"pagga_backend/app/internal/services"

	"github.com/gin-gonic/gin"
)

// X402SolanaController handles x402 and Solana-related endpoints
type X402SolanaController struct {
	x402Service   *services.X402Service
	solanaService *services.SolanaService
}

// NewX402SolanaController creates a new controller
func NewX402SolanaController(x402Service *services.X402Service, solanaService *services.SolanaService) *X402SolanaController {
	return &X402SolanaController{
		x402Service:   x402Service,
		solanaService: solanaService,
	}
}

// CreateInvoice creates a new x402 invoice
// @Summary Create payment invoice
// @Description Create a new payment invoice using x402 protocol on Solana
// @Tags x402
// @Accept json
// @Produce json
// @Param request body services.InvoiceRequest true "Invoice request"
// @Success 201 {object} services.InvoiceResponse
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /x402/invoices [post]
func (c *X402SolanaController) CreateInvoice(ctx *gin.Context) {
	var req services.InvoiceRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Invalid request body: " + err.Error(),
		})
		return
	}

	// Validate request
	if req.Amount <= 0 {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Amount must be greater than 0",
		})
		return
	}

	if req.Currency == "" {
		req.Currency = "USDC" // Default to USDC
	}

	if req.Recipient == "" {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Recipient address is required",
		})
		return
	}

	// Validate Solana address
	if !c.solanaService.ValidateAddress(req.Recipient) {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Invalid Solana address",
		})
		return
	}

	// Create invoice
	invoice, err := c.x402Service.CreateInvoice(ctx.Request.Context(), &req)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{
			Error: "Failed to create invoice: " + err.Error(),
		})
		return
	}

	ctx.JSON(http.StatusCreated, invoice)
}

// VerifyPayment verifies a payment for an invoice
// @Summary Verify payment
// @Description Verify a payment for an invoice using transaction ID
// @Tags x402
// @Accept json
// @Produce json
// @Param invoice_id path string true "Invoice ID"
// @Param transaction_id query string true "Transaction ID"
// @Success 200 {object} services.PaymentVerification
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /x402/invoices/{invoice_id}/verify [post]
func (c *X402SolanaController) VerifyPayment(ctx *gin.Context) {
	invoiceID := ctx.Param("invoice_id")
	transactionID := ctx.Query("transaction_id")

	if invoiceID == "" {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Invoice ID is required",
		})
		return
	}

	if transactionID == "" {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Transaction ID is required",
		})
		return
	}

	// Verify payment
	verification, err := c.x402Service.VerifyPayment(ctx.Request.Context(), invoiceID, transactionID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{
			Error: "Failed to verify payment: " + err.Error(),
		})
		return
	}

	ctx.JSON(http.StatusOK, verification)
}

// GetInvoiceStatus gets the status of an invoice
// @Summary Get invoice status
// @Description Get the current status of an invoice
// @Tags x402
// @Produce json
// @Param invoice_id path string true "Invoice ID"
// @Success 200 {object} map[string]string
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /x402/invoices/{invoice_id}/status [get]
func (c *X402SolanaController) GetInvoiceStatus(ctx *gin.Context) {
	invoiceID := ctx.Param("invoice_id")

	if invoiceID == "" {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Invoice ID is required",
		})
		return
	}

	// Get invoice status
	status, err := c.x402Service.GetInvoiceStatus(ctx.Request.Context(), invoiceID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{
			Error: "Failed to get invoice status: " + err.Error(),
		})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"invoice_id": invoiceID,
		"status":     status,
	})
}

// GetWalletBalance gets the balance for a Solana wallet
// @Summary Get wallet balance
// @Description Get SOL and token balances for a Solana wallet address
// @Tags solana
// @Produce json
// @Param address path string true "Solana wallet address"
// @Success 200 {object} services.WalletBalance
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /solana/wallets/{address}/balance [get]
func (c *X402SolanaController) GetWalletBalance(ctx *gin.Context) {
	address := ctx.Param("address")

	if address == "" {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Wallet address is required",
		})
		return
	}

	// Validate address
	if !c.solanaService.ValidateAddress(address) {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Invalid Solana address",
		})
		return
	}

	// Get wallet balance
	balance, err := c.solanaService.GetWalletBalance(ctx.Request.Context(), address)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{
			Error: "Failed to get wallet balance: " + err.Error(),
		})
		return
	}

	ctx.JSON(http.StatusOK, balance)
}

// GetTransactionHistory gets transaction history for a wallet
// @Summary Get transaction history
// @Description Get transaction history for a Solana wallet address
// @Tags solana
// @Produce json
// @Param address path string true "Solana wallet address"
// @Param limit query int false "Number of transactions to return (default: 10)"
// @Success 200 {object} []services.TransactionHistory
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /solana/wallets/{address}/transactions [get]
func (c *X402SolanaController) GetTransactionHistory(ctx *gin.Context) {
	address := ctx.Param("address")

	if address == "" {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Wallet address is required",
		})
		return
	}

	// Validate address
	if !c.solanaService.ValidateAddress(address) {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Invalid Solana address",
		})
		return
	}

	// Get limit from query params (default: 10)
	limit := 10
	if limitParam := ctx.Query("limit"); limitParam != "" {
		if parsedLimit, err := parseInt(limitParam); err == nil && parsedLimit > 0 {
			limit = parsedLimit
		}
	}

	// Get transaction history
	transactions, err := c.solanaService.GetTransactionHistory(ctx.Request.Context(), address, limit)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{
			Error: "Failed to get transaction history: " + err.Error(),
		})
		return
	}

	ctx.JSON(http.StatusOK, transactions)
}

// GetMockWalletData returns mock wallet data for testing
// @Summary Get mock wallet data
// @Description Get mock wallet data for testing purposes
// @Tags solana
// @Produce json
// @Success 200 {object} services.WalletBalance
// @Router /solana/wallets/mock [get]
func (c *X402SolanaController) GetMockWalletData(ctx *gin.Context) {
	mockData := c.solanaService.GenerateMockWalletData(ctx.Request.Context())
	ctx.JSON(http.StatusOK, mockData)
}

// AnalyzeWallet performs comprehensive on-chain analysis of a Solana wallet
// @Summary Analyze wallet
// @Description Perform comprehensive on-chain analysis of a Solana wallet address
// @Tags solana
// @Produce json
// @Param address path string true "Solana wallet address"
// @Success 200 {object} services.WalletAnalysis
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /solana/wallets/{address}/analyze [post]
func (c *X402SolanaController) AnalyzeWallet(ctx *gin.Context) {
	address := ctx.Param("address")

	if address == "" {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Wallet address is required",
		})
		return
	}

	if !c.solanaService.ValidateAddress(address) {
		ctx.JSON(http.StatusBadRequest, ErrorResponse{
			Error: "Invalid Solana address",
		})
		return
	}

	analysis, err := c.solanaService.AnalyzeWallet(ctx.Request.Context(), address)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse{
			Error: "Failed to analyze wallet: " + err.Error(),
		})
		return
	}

	ctx.JSON(http.StatusOK, analysis)
}

// Helper function to parse int from string
func parseInt(s string) (int, error) {
	var result int
	_, err := fmt.Sscanf(s, "%d", &result)
	return result, err
}
