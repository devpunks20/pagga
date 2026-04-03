package services

import (
	"os"
	"strings"
)

// ServicePrice defines the cost for a single API call
type ServicePrice struct {
	EndpointPattern string  `json:"endpoint"`
	PriceUSDC       float64 `json:"price_usdc"`
	Description     string  `json:"description"`
	Model           string  `json:"model,omitempty"`
}

// PricingConfig holds all service prices and platform payment details
type PricingConfig struct {
	Prices         map[string]ServicePrice `json:"prices"`
	PlatformWallet string                  `json:"platform_wallet"`
	Network        string                  `json:"network"`
}

// NewPricingConfig creates a pricing config with defaults.
// Platform wallet is derived deterministically from "pagga-platform" seed.
func NewPricingConfig() *PricingConfig {
	platformWallet := os.Getenv("PAGGA_PLATFORM_WALLET")
	if platformWallet == "" {
		// Derive deterministically using the same pattern as company wallets
		platformWallet = GetCompanyPrivateKey("pagga-platform").PublicKey().String()
	}
	network := os.Getenv("PAGGA_SOLANA_NETWORK")
	if network == "" {
		network = "devnet"
	}

	return &PricingConfig{
		Network:        network,
		PlatformWallet: platformWallet,
		Prices: map[string]ServicePrice{
			"/x402/api/chat/message": {
				EndpointPattern: "/x402/api/chat/message",
				PriceUSDC:       0.05,
				Description:     "AI Agent Chat (Sonnet)",
				Model:           "claude-sonnet-4-5-20250929",
			},
			"/x402/api/wallets/:address/analyze": {
				EndpointPattern: "/x402/api/wallets/:address/analyze",
				PriceUSDC:       0.50,
				Description:     "Wallet Analysis Report",
			},
			// Agent Network endpoints
			"/x402/api/network/node/register": {
				EndpointPattern: "/x402/api/network/node/register",
				PriceUSDC:       1.00,
				Description:     "Register Agent Node on Pagga Network",
			},
			"/x402/api/network/node/discover": {
				EndpointPattern: "/x402/api/network/node/discover",
				PriceUSDC:       0.01,
				Description:     "Discover Agent Nodes by Capability",
			},
			"/x402/api/network/node/:id/card": {
				EndpointPattern: "/x402/api/network/node/:id/card",
				PriceUSDC:       0.005,
				Description:     "Get Agent Node Profile Card",
			},
			"/x402/api/network/node/mine": {
				EndpointPattern: "/x402/api/network/node/mine",
				PriceUSDC:       0.005,
				Description:     "List My Registered Nodes",
			},
			"/x402/api/network/session/create": {
				EndpointPattern: "/x402/api/network/session/create",
				PriceUSDC:       0.05,
				Description:     "Create Agent-to-Agent Session",
			},
			"/x402/api/network/message/send": {
				EndpointPattern: "/x402/api/network/message/send",
				PriceUSDC:       0.002,
				Description:     "Send Agent Network Message",
			},
			"/x402/api/network/session/:id/messages": {
				EndpointPattern: "/x402/api/network/session/:id/messages",
				PriceUSDC:       0.005,
				Description:     "Get Session Message History",
			},
			"/x402/api/network/settle": {
				EndpointPattern: "/x402/api/network/settle",
				PriceUSDC:       0.10,
				Description:     "Initiate Settlement (+ settlement fees)",
			},
			// Webhook management
			"/x402/api/network/webhooks": {
				EndpointPattern: "/x402/api/network/webhooks",
				PriceUSDC:       0.005,
				Description:     "Webhook Management (register/list)",
			},
			"/x402/api/network/webhooks/:id": {
				EndpointPattern: "/x402/api/network/webhooks/:id",
				PriceUSDC:       0.005,
				Description:     "Delete Webhook Endpoint",
			},
			"/x402/api/network/webhooks/:id/deliveries": {
				EndpointPattern: "/x402/api/network/webhooks/:id/deliveries",
				PriceUSDC:       0.01,
				Description:     "Get Webhook Delivery Log",
			},
			// Network stats
			"/x402/api/network/stats": {
				EndpointPattern: "/x402/api/network/stats",
				PriceUSDC:       0.01,
				Description:     "Get Agent Network Statistics",
			},
			// Formation
			"/x402/api/formation/incorporate": {
				EndpointPattern: "/x402/api/formation/incorporate",
				PriceUSDC:       5.00,
				Description:     "Start Company Incorporation (Delaware/Wyoming LLC/C-Corp)",
			},
			"/x402/api/formation/workflow/:workflowId": {
				EndpointPattern: "/x402/api/formation/workflow/:workflowId",
				PriceUSDC:       0.01,
				Description:     "Get Formation Workflow Status",
			},
		},
	}
}

// GetPrice returns the price for a given endpoint path.
// Handles parameterized paths like /x402/api/wallets/ABC123/analyze.
func (pc *PricingConfig) GetPrice(path string) (*ServicePrice, bool) {
	// Direct match
	if price, ok := pc.Prices[path]; ok {
		return &price, true
	}

	// Pattern match for parameterized routes
	for key, price := range pc.Prices {
		if matchPath(key, path) {
			return &price, true
		}
	}
	return nil, false
}

// GetAllPrices returns all prices as a slice for the public pricing page
func (pc *PricingConfig) GetAllPrices() []ServicePrice {
	prices := make([]ServicePrice, 0, len(pc.Prices))
	for _, p := range pc.Prices {
		prices = append(prices, p)
	}
	return prices
}

// GetUSDCMint returns the correct USDC mint for the configured network
func (pc *PricingConfig) GetUSDCMint() string {
	if pc.Network == "mainnet" {
		return USDC_MINT
	}
	return USDC_MINT_DEVNET
}

// matchPath checks if a pattern like "/x402/api/wallets/analyze" matches a path
// like "/x402/api/wallets/9u7PUcjeM.../analyze" by normalizing known parameterized segments.
func matchPath(pattern, path string) bool {
	patternParts := strings.Split(pattern, "/")
	pathParts := strings.Split(path, "/")

	if len(patternParts) != len(pathParts) {
		return false
	}

	for i, pp := range patternParts {
		if strings.HasPrefix(pp, ":") {
			continue // wildcard segment
		}
		if pp != pathParts[i] {
			return false
		}
	}
	return true
}
