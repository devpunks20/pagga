# x402 & Solana Integration Guide

## Overview

This document describes the integration of the x402 payment protocol and Solana blockchain into the Pagga backend platform. This integration enables:

- **Instant Crypto Payments**: Accept USDC and other stablecoins via x402 protocol
- **Solana Wallet Integration**: Connect and manage Solana wallets
- **Real-time Balance Tracking**: View SOL and SPL token balances
- **Invoice Generation**: Create payment invoices with blockchain settlement
- **Transaction History**: Track all Solana transactions

## Architecture

### Backend Components

#### 1. x402 Service (`app/internal/services/x402_service.go`)

Handles x402 protocol operations:

**Key Features:**
- Invoice creation with unique IDs
- Payment verification using transaction signatures
- Integration with Coinbase facilitator (1,000 free transactions/month)
- Support for USDC and other stablecoins on Solana

**Main Methods:**
```go
CreateInvoice(ctx context.Context, req *InvoiceRequest) (*InvoiceResponse, error)
VerifyPayment(ctx context.Context, invoiceID string, transactionID string) (*PaymentVerification, error)
GetInvoiceStatus(ctx context.Context, invoiceID string) (string, error)
```

**Invoice Structure:**
- `invoice_id`: Unique identifier
- `amount`: Payment amount
- `currency`: USDC, USDT, etc.
- `payment_url`: URL for payment processing
- `payment_address`: Solana wallet address
- `status`: pending, paid, expired, cancelled
- `expires_at`: 24-hour expiration by default

#### 2. Solana Service (`app/internal/services/solana_service.go`)

Manages Solana blockchain interactions:

**Key Features:**
- Wallet balance fetching (SOL + SPL tokens)
- Transaction history retrieval
- Address validation
- Multi-token support (USDC, USDT, etc.)
- Network selection (mainnet, devnet, testnet)

**Main Methods:**
```go
GetWalletBalance(ctx context.Context, address string) (*WalletBalance, error)
GetTransactionHistory(ctx context.Context, address string, limit int) ([]TransactionHistory, error)
ValidateAddress(address string) bool
```

**Wallet Balance Structure:**
- `address`: Solana wallet public key
- `sol_balance`: Native SOL balance
- `usdc_balance`: USDC token balance
- `total_usd`: Total USD value
- `token_accounts`: Array of all SPL token holdings

#### 3. API Endpoints (`app/internal/controller/x402_solana.go`)

REST API for x402 and Solana operations:

**x402 Endpoints:**
- `POST /api/v1/x402/invoices` - Create new invoice
- `POST /api/v1/x402/invoices/:invoice_id/verify` - Verify payment
- `GET /api/v1/x402/invoices/:invoice_id/status` - Get invoice status

**Solana Endpoints:**
- `GET /api/v1/solana/wallets/:address/balance` - Get wallet balance
- `GET /api/v1/solana/wallets/:address/transactions` - Get transaction history
- `GET /api/v1/solana/wallets/mock` - Get mock data for testing

## Dependencies

Added to `go.mod`:

```go
github.com/coinbase/x402/go v0.0.0-20251224101106-d47c691b651f
github.com/gagliardetto/solana-go v1.11.0
```

### x402 Go SDK

The official Coinbase x402 SDK provides three core components:

1. **X402Client**: Creates payment payloads for clients making paid requests
2. **X402ResourceServer**: Verifies payments and builds payment requirements
3. **X402Facilitator**: Verifies and settles payments via facilitator service

### Solana Go SDK

The `gagliardetto/solana-go` library provides:

- RPC client for Solana blockchain interaction
- Wallet address parsing and validation
- Transaction signature retrieval
- SPL token account queries
- Support for mainnet, devnet, and testnet

## Configuration

### Coinbase Facilitator

The x402 service uses Coinbase's hosted facilitator:

- **URL**: `https://facilitator.coinbase.com/x402`
- **Free Tier**: 1,000 transactions/month
- **Paid Tier**: $0.001/transaction after free tier
- **Networks**: Base and Solana
- **Tokens**: USDC, USDT, and other stablecoins

### Solana Network

Default configuration:

- **Network**: Mainnet Beta
- **RPC Endpoint**: `https://api.mainnet-beta.solana.com`
- **Alternative Networks**: DevNet, TestNet available
- **Transaction Cost**: ~$0.00025 per transaction
- **Finality**: 400ms average

## Usage Examples

### Creating an Invoice

```bash
curl -X POST http://localhost:8006/api/v1/x402/invoices \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 100.00,
    "currency": "USDC",
    "description": "Payment for service",
    "recipient": "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
    "metadata": {
      "order_id": "12345",
      "customer_email": "user@example.com"
    }
  }'
```

Response:
```json
{
  "invoice_id": "inv_1234567890",
  "amount": 100.00,
  "currency": "USDC",
  "description": "Payment for service",
  "recipient": "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
  "payment_url": "https://facilitator.coinbase.com/x402/pay/inv_1234567890",
  "payment_address": "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
  "status": "pending",
  "expires_at": "2026-02-16T12:00:00Z",
  "created_at": "2026-02-15T12:00:00Z"
}
```

### Getting Wallet Balance

```bash
curl -X GET http://localhost:8006/api/v1/solana/wallets/7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs/balance \
  -H "Authorization: Bearer $TOKEN"
```

Response:
```json
{
  "address": "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
  "sol_balance": 125.5,
  "usdc_balance": 89500,
  "total_usd": 214500,
  "network": "mainnet",
  "token_accounts": [
    {
      "mint": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      "token_symbol": "USDC",
      "balance": 89500,
      "decimals": 6,
      "usd_value": 89500
    }
  ]
}
```

### Verifying a Payment

```bash
curl -X POST "http://localhost:8006/api/v1/x402/invoices/inv_1234567890/verify?transaction_id=5XYZ..." \
  -H "Authorization: Bearer $TOKEN"
```

Response:
```json
{
  "verified": true,
  "invoice_id": "inv_1234567890",
  "transaction_id": "5XYZ...",
  "amount": 100.00,
  "currency": "USDC",
  "sender": "9ABCdef...",
  "verified_at": "2026-02-15T12:05:00Z"
}
```

## Integration Roadmap

### ✅ Phase 1: Backend Foundation (COMPLETED)

- [x] Add x402 Go SDK dependency
- [x] Add Solana Go SDK dependency
- [x] Create x402 service layer
- [x] Create Solana service layer
- [x] Integrate services into dependency container
- [x] Create API endpoints and routes
- [x] Update Dockerfile for dependency management

### 🚧 Phase 2: Invoice Agent Integration (IN PROGRESS)

- [ ] Update Invoice Agent to use x402 for payments
- [ ] Add invoice generation with blockchain settlement
- [ ] Implement payment verification workflow
- [ ] Add webhook support for payment notifications

### 📋 Phase 3: Frontend Integration (PENDING)

- [ ] Update dashboard to fetch real Solana balances
- [ ] Add Solana wallet connection (Phantom, Solflare)
- [ ] Display wallet balances from blockchain
- [ ] Show transaction history
- [ ] Add invoice payment UI
- [ ] Implement QR code generation for invoices

### 📋 Phase 4: Production Features (PENDING)

- [ ] Configure Coinbase facilitator API keys
- [ ] Set up production Solana RPC endpoints
- [ ] Implement proper error handling and retries
- [ ] Add comprehensive logging and monitoring
- [ ] Set up webhook endpoints for x402 events
- [ ] Implement invoice expiration and cleanup
- [ ] Add support for multiple currencies
- [ ] Implement refund functionality

## Security Considerations

1. **API Authentication**: All endpoints require JWT authentication
2. **Address Validation**: Solana addresses are validated before use
3. **Amount Verification**: Payment amounts are verified against invoices
4. **Signature Verification**: Transaction signatures are checked on-chain
5. **Rate Limiting**: Implement rate limiting for invoice creation
6. **Webhook Verification**: Verify webhook signatures from facilitator

## Testing

### Mock Data

The Solana service includes a mock data generator for testing:

```bash
curl -X GET http://localhost:8006/api/v1/solana/wallets/mock \
  -H "Authorization: Bearer $TOKEN"
```

Returns realistic mock wallet data with SOL and USDC balances.

### DevNet Testing

For integration testing, use Solana DevNet:

```go
solanaService := NewSolanaService(db, cfg, log, "devnet")
```

DevNet provides free test SOL and test tokens for development.

## Monitoring

Key metrics to track:

- **Invoice Creation Rate**: Invoices created per hour
- **Payment Success Rate**: % of invoices paid successfully
- **Payment Verification Time**: Time to verify payments
- **Failed Transactions**: Track and investigate failures
- **Balance Query Performance**: RPC response times
- **Facilitator Uptime**: Monitor Coinbase facilitator availability

## Support & Resources

- **x402 Documentation**: https://docs.cdp.coinbase.com/x402/welcome
- **x402 GitHub**: https://github.com/coinbase/x402
- **Solana Documentation**: https://solana.com/docs
- **Solana RPC Docs**: https://docs.solana.com/api
- **Coinbase Support**: https://support.coinbase.com

## Next Steps

1. **Test Backend Endpoints**: Verify all API endpoints work correctly
2. **Implement Invoice Agent**: Update the Invoice Agent to use x402
3. **Frontend Integration**: Connect frontend dashboard to new endpoints
4. **Wallet Connection**: Add Phantom/Solflare wallet support
5. **Production Setup**: Configure production RPC and facilitator
6. **Security Audit**: Review and test security measures
7. **Launch**: Deploy to production and monitor

---

**Last Updated**: February 15, 2026
**Status**: Phase 1 Complete, Phase 2 In Progress
