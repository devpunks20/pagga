package middleware

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"sync"
	"time"

	"pagga_backend/app/internal/services"

	"github.com/gagliardetto/solana-go"
	"github.com/gagliardetto/solana-go/rpc"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// X402Gateway implements the HTTP 402 payment-required protocol for public API endpoints.
// It supports two payment methods:
//  1. X-Payment header: Solana transaction signature (pay-per-request via x402)
//  2. X-API-Key header: Prepaid API key with USDC balance
type X402Gateway struct {
	pricing       *services.PricingConfig
	rpcClient     *rpc.Client
	verifiedCache sync.Map // map[txSignature]time.Time — prevents replay
	db            *gorm.DB
}

// NewX402Gateway creates a new x402 payment gateway middleware
func NewX402Gateway(pricing *services.PricingConfig, network string, db *gorm.DB) *X402Gateway {
	var rpcEndpoint string
	switch network {
	case "mainnet":
		rpcEndpoint = rpc.MainNetBeta_RPC
	default:
		rpcEndpoint = rpc.DevNet_RPC
	}

	gw := &X402Gateway{
		pricing:   pricing,
		rpcClient: rpc.New(rpcEndpoint),
		db:        db,
	}

	// Clean up verified cache every 10 minutes (keep entries for 1 hour)
	go gw.cleanupCache()

	return gw
}

// Middleware returns the Gin middleware handler for x402 payment gating
func (gw *X402Gateway) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// 1. Look up price for this endpoint
		price, found := gw.pricing.GetPrice(c.Request.URL.Path)
		if !found {
			c.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": "endpoint not found in pricing"})
			return
		}

		// 2. Check for API key first (prepaid balance — faster, no on-chain verification)
		apiKey := c.GetHeader("X-API-Key")
		if apiKey != "" {
			if gw.validateAndDeductAPIKey(c, apiKey, price.PriceUSDC, c.Request.URL.Path) {
				c.Set("payment_method", "api_key")
				c.Set("payment_cost", price.PriceUSDC)
				c.Next()
				return
			}
			// Invalid key or insufficient balance — fall through to x402
		}

		// 3. Check for X-Payment header (Solana transaction signature)
		paymentHeader := c.GetHeader("X-Payment")
		if paymentHeader == "" {
			// Return HTTP 402 Payment Required with payment details
			c.AbortWithStatusJSON(http.StatusPaymentRequired, gin.H{
				"x402_version": 2,
				"error":        "Payment required. Send USDC to the recipient address and include the Solana transaction signature in the X-Payment header.",
				"accepts": []gin.H{{
					"scheme":          "exact",
					"network":         gw.pricing.Network,
					"amount":          fmt.Sprintf("%.6f", price.PriceUSDC),
					"currency":        "USDC",
					"asset":           gw.pricing.GetUSDCMint(),
					"recipient":       gw.pricing.PlatformWallet,
					"description":     price.Description,
					"max_timeout_sec": 300,
				}},
			})
			return
		}

		// 4. Check if this tx signature was already used (replay protection)
		if _, cached := gw.verifiedCache.Load(paymentHeader); cached {
			c.AbortWithStatusJSON(http.StatusConflict, gin.H{
				"error":   "payment_already_used",
				"message": "This transaction signature has already been used. Submit a new payment.",
			})
			return
		}

		// 5. Verify Solana transaction on-chain
		verified, err := gw.verifySolanaPayment(c.Request.Context(), paymentHeader)
		if err != nil || !verified {
			errMsg := "verification failed"
			if err != nil {
				errMsg = err.Error()
			}
			c.AbortWithStatusJSON(http.StatusPaymentRequired, gin.H{
				"error":   "payment_verification_failed",
				"message": fmt.Sprintf("Transaction verification failed: %s", errMsg),
			})
			return
		}

		// 6. Cache the verified payment signature (prevent replay)
		gw.verifiedCache.Store(paymentHeader, time.Now())

		// 7. Log usage
		gw.logUsage("x402", c.Request.URL.Path, price.PriceUSDC, paymentHeader, c.ClientIP())

		// 8. Set context values for downstream handlers
		c.Set("payment_method", "x402")
		c.Set("payment_cost", price.PriceUSDC)
		c.Set("payment_tx", paymentHeader)
		c.Next()
	}
}

// verifySolanaPayment checks a Solana transaction signature on-chain.
// For devnet MVP: verifies the tx exists, is confirmed, and succeeded.
func (gw *X402Gateway) verifySolanaPayment(ctx context.Context, txSignature string) (bool, error) {
	sig, err := solana.SignatureFromBase58(txSignature)
	if err != nil {
		return false, fmt.Errorf("invalid signature format: %w", err)
	}

	tx, err := gw.rpcClient.GetTransaction(ctx, sig, &rpc.GetTransactionOpts{
		Commitment: rpc.CommitmentConfirmed,
	})
	if err != nil {
		return false, fmt.Errorf("transaction not found: %w", err)
	}

	if tx == nil || tx.Meta == nil {
		return false, fmt.Errorf("transaction has no metadata")
	}

	// Verify transaction succeeded on-chain
	if tx.Meta.Err != nil {
		return false, fmt.Errorf("transaction failed on-chain")
	}

	return true, nil
}

// validateAndDeductAPIKey checks API key validity and atomically deducts balance
func (gw *X402Gateway) validateAndDeductAPIKey(c *gin.Context, key string, cost float64, endpoint string) bool {
	hash := sha256.Sum256([]byte(key))
	keyHash := hex.EncodeToString(hash[:])

	// Fetch API key ID and tier for discount calculation
	var keyInfo struct {
		ID   string
		Tier string
	}
	gw.db.Raw("SELECT id, COALESCE(tier, 'free') as tier FROM api_keys WHERE key_hash = ? AND revoked_at IS NULL", keyHash).Scan(&keyInfo)
	if keyInfo.ID == "" {
		return false
	}

	// Apply tier-based discount
	effectiveCost := cost * getTierMultiplier(keyInfo.Tier)

	// Atomic deduction: only succeeds if key exists, not revoked, and has sufficient balance
	result := gw.db.Exec(`
		UPDATE api_keys
		SET balance_usdc = balance_usdc - ?,
		    total_spent = total_spent + ?,
		    last_used_at = NOW()
		WHERE key_hash = ? AND revoked_at IS NULL AND balance_usdc >= ?
	`, effectiveCost, effectiveCost, keyHash, effectiveCost)

	if result.Error != nil || result.RowsAffected == 0 {
		return false
	}

	c.Set("api_key_id", keyInfo.ID)
	c.Set("api_key_tier", keyInfo.Tier)

	// Log usage for the API key
	gw.logUsage("api_key", endpoint, effectiveCost, keyHash[:16], c.ClientIP())
	return true
}

// getTierMultiplier returns the pricing discount multiplier for a subscription tier.
func getTierMultiplier(tier string) float64 {
	switch tier {
	case "pro":
		return 0.5 // 50% off
	case "enterprise":
		return 0.25 // 75% off
	default:
		return 1.0
	}
}

// logUsage records API usage for billing and analytics
func (gw *X402Gateway) logUsage(source, endpoint string, cost float64, txRef, ip string) {
	gw.db.Exec(`
		INSERT INTO api_usage_logs (id, source, endpoint, cost_usdc, tx_reference, ip_address, created_at)
		VALUES (gen_random_uuid(), ?, ?, ?, ?, ?, NOW())
	`, source, endpoint, cost, txRef, ip)
}

// cleanupCache removes verified tx entries older than 1 hour
func (gw *X402Gateway) cleanupCache() {
	ticker := time.NewTicker(10 * time.Minute)
	defer ticker.Stop()
	for range ticker.C {
		cutoff := time.Now().Add(-1 * time.Hour)
		gw.verifiedCache.Range(func(key, value interface{}) bool {
			if ts, ok := value.(time.Time); ok && ts.Before(cutoff) {
				gw.verifiedCache.Delete(key)
			}
			return true
		})
	}
}
