package services

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"sort"
	"sync"
	"time"

	"github.com/gagliardetto/solana-go"
	"github.com/gagliardetto/solana-go/rpc"
	"golang.org/x/sync/errgroup"
)

// ── Analysis response types ─────────────────────────────────────────────────

// WalletAnalysis is the full analysis report returned to the frontend.
type WalletAnalysis struct {
	Address         string                  `json:"address"`
	Network         string                  `json:"network"`
	AnalyzedAt      string                  `json:"analyzed_at"`
	Balance         WalletBalance           `json:"balance"`
	TransactionKPIs TransactionKPIs         `json:"transaction_kpis"`
	CashFlow        CashFlowSummary         `json:"cash_flow"`
	MonthlyActivity []MonthlyActivityBucket `json:"monthly_activity"`
	Counterparties  TopCounterparties       `json:"top_counterparties"`
	TokenActivity   []TokenActivityEntry    `json:"token_activity"`
	ProgramsUsed    []ProgramUsage          `json:"programs_used"`
	LargestTxs      LargestTransactions     `json:"largest_transactions"`
	AISuggestions   *AISuggestions          `json:"ai_suggestions,omitempty"`
	SampleCoverage  SampleCoverage          `json:"sample_coverage"`
}

type TransactionKPIs struct {
	TotalTransactions int     `json:"total_transactions"`
	SuccessCount      int     `json:"success_count"`
	FailedCount       int     `json:"failed_count"`
	SuccessRate       float64 `json:"success_rate"`
	AvgPerDay         float64 `json:"avg_per_day"`
	TotalFees         float64 `json:"total_fees"`
	FirstTxTimestamp  int64   `json:"first_tx_timestamp"`
	LastTxTimestamp   int64   `json:"last_tx_timestamp"`
	ActiveDays        int     `json:"active_days"`
}

type CashFlowSummary struct {
	TotalInflow  float64 `json:"total_inflow"`
	TotalOutflow float64 `json:"total_outflow"`
	NetFlow      float64 `json:"net_flow"`
	InflowCount  int     `json:"inflow_count"`
	OutflowCount int     `json:"outflow_count"`
}

type MonthlyActivityBucket struct {
	Month   string  `json:"month"`
	Inflow  float64 `json:"inflow"`
	Outflow float64 `json:"outflow"`
	TxCount int     `json:"tx_count"`
	Fees    float64 `json:"fees"`
}

type CounterpartyEntry struct {
	Address    string  `json:"address"`
	Label      string  `json:"label,omitempty"`
	TotalValue float64 `json:"total_value"`
	TxCount    int     `json:"tx_count"`
	LastSeen   int64   `json:"last_seen"`
}

type TopCounterparties struct {
	Inbound  []CounterpartyEntry `json:"inbound"`
	Outbound []CounterpartyEntry `json:"outbound"`
}

type LargestTransactions struct {
	Inbound  []TransferRecord `json:"inbound"`
	Outbound []TransferRecord `json:"outbound"`
}

type TransferRecord struct {
	Address   string  `json:"address"`
	Amount    float64 `json:"amount"`
	Timestamp int64   `json:"timestamp"`
}

type TokenActivityEntry struct {
	Mint        string  `json:"mint"`
	Symbol      string  `json:"symbol"`
	TotalVolume float64 `json:"total_volume"`
	TxCount     int     `json:"tx_count"`
	Balance     float64 `json:"balance"`
}

type ProgramUsage struct {
	ProgramID string `json:"program_id"`
	Label     string `json:"label,omitempty"`
	TxCount   int    `json:"tx_count"`
}

type AISuggestions struct {
	PayrollPatterns      []string `json:"payroll_patterns"`
	AutomationOpps       []string `json:"automation_opportunities"`
	RiskFlags            []string `json:"risk_flags"`
	CounterpartyInsights []string `json:"counterparty_insights"`
}

type SampleCoverage struct {
	TotalSignatures int `json:"total_signatures"`
	SampledTxs      int `json:"sampled_txs"`
	ParsedTxs       int `json:"parsed_txs"`
}

// ── Known program labels ────────────────────────────────────────────────────

var knownPrograms = map[string]string{
	"11111111111111111111111111111111":                       "System Program",
	"TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA":          "SPL Token",
	"ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL":         "Associated Token Account",
	"ComputeBudget111111111111111111111111111111":            "Compute Budget",
	"JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4":          "Jupiter v6",
	"JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB":          "Jupiter v4",
	"whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc":          "Orca Whirlpool",
	"675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8":         "Raydium AMM",
	"CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK":         "Raydium CLMM",
	"PhoeNiXZ8ByJGLkxNfZRnkUfjvmuYqLR89jjFHGqdXY":          "Phoenix",
	"LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo":          "Meteora DLMM",
	"Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB":         "Meteora Pools",
	"MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr":          "SPL Memo",
	"9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin":         "Serum DEX v3",
	"srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX":          "Serum DEX",
	"DjVE6JNiYqPL2QXyCUUh8rNjHrbz9hXHNYt99MQ59qw1":         "Orca Token Swap",
	"MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD":           "Marinade Finance",
}

// ── parsedTransfer holds a parsed SOL or token transfer from a transaction ──

type parsedTransfer struct {
	from      string
	to        string
	amount    float64  // SOL amount for SOL transfers
	fee       float64
	timestamp int64
	programs  []string
	isInflow  bool
	isOutflow bool
}

// ── AnalyzeWallet performs comprehensive on-chain analysis ───────────────────

func (s *SolanaService) AnalyzeWallet(ctx context.Context, address string) (*WalletAnalysis, error) {
	s.log.Info("Starting wallet analysis", map[string]interface{}{
		"address": address,
		"network": s.network,
	})

	// 1. Validate address
	pubKey, err := solana.PublicKeyFromBase58(address)
	if err != nil {
		return nil, fmt.Errorf("invalid Solana address: %w", err)
	}

	// 2. Fetch balance
	balance, err := s.GetWalletBalance(ctx, address)
	if err != nil {
		return nil, fmt.Errorf("failed to get balance: %w", err)
	}

	// 3. Fetch ALL signatures (paginated)
	allSigs, err := s.fetchAllSignatures(ctx, pubKey)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch signatures: %w", err)
	}

	if len(allSigs) == 0 {
		return &WalletAnalysis{
			Address:    address,
			Network:    s.network,
			AnalyzedAt: time.Now().UTC().Format(time.RFC3339),
			Balance:    *balance,
			TransactionKPIs: TransactionKPIs{
				TotalTransactions: 0,
			},
			SampleCoverage: SampleCoverage{TotalSignatures: 0},
		}, nil
	}

	// 4. Compute KPIs from signatures (complete data)
	kpis := computeKPIsFromSignatures(allSigs)

	// 5. Monthly activity from signatures (complete data)
	monthlyTxCounts := map[string]int{}
	for _, sig := range allSigs {
		if sig.BlockTime != nil {
			t := sig.BlockTime.Time()
			month := fmt.Sprintf("%d-%02d", t.Year(), t.Month())
			monthlyTxCounts[month]++
		}
	}

	// 6. Sample signatures for detailed parsing (up to 200)
	sampleSigs := selectSample(allSigs, 200)

	// 7. Fetch and parse transactions concurrently
	transfers := s.fetchAndParseTransactions(ctx, sampleSigs, address)

	// 8. Compute aggregates from parsed transfers
	cashFlow := computeCashFlowFromTransfers(transfers)
	counterparties := computeCounterpartiesFromTransfers(transfers, address)
	largestTxs := computeLargestTransactions(transfers)
	programs := computeProgramUsageFromTransfers(transfers)

	// Build monthly activity with SOL flow data
	monthlyMap := map[string]*MonthlyActivityBucket{}
	for month, count := range monthlyTxCounts {
		monthlyMap[month] = &MonthlyActivityBucket{Month: month, TxCount: count}
	}
	for _, t := range transfers {
		if t.timestamp == 0 {
			continue
		}
		tm := time.Unix(t.timestamp, 0)
		month := fmt.Sprintf("%d-%02d", tm.Year(), tm.Month())
		bucket, ok := monthlyMap[month]
		if !ok {
			bucket = &MonthlyActivityBucket{Month: month}
			monthlyMap[month] = bucket
		}
		if t.isInflow {
			bucket.Inflow += t.amount
		}
		if t.isOutflow {
			bucket.Outflow += t.amount
		}
		bucket.Fees += t.fee
	}

	var monthly []MonthlyActivityBucket
	for _, b := range monthlyMap {
		monthly = append(monthly, *b)
	}
	sort.Slice(monthly, func(i, j int) bool {
		return monthly[i].Month < monthly[j].Month
	})

	// Token activity from balance
	var tokenActivity []TokenActivityEntry
	for _, ta := range balance.TokenAccounts {
		tokenActivity = append(tokenActivity, TokenActivityEntry{
			Mint:    ta.Mint,
			Symbol:  ta.TokenSymbol,
			Balance: ta.Balance,
		})
	}

	analysis := &WalletAnalysis{
		Address:         address,
		Network:         s.network,
		AnalyzedAt:      time.Now().UTC().Format(time.RFC3339),
		Balance:         *balance,
		TransactionKPIs: kpis,
		CashFlow:        cashFlow,
		MonthlyActivity: monthly,
		Counterparties:  counterparties,
		TokenActivity:   tokenActivity,
		ProgramsUsed:    programs,
		LargestTxs:      largestTxs,
		SampleCoverage: SampleCoverage{
			TotalSignatures: len(allSigs),
			SampledTxs:      len(sampleSigs),
			ParsedTxs:       len(transfers),
		},
	}

	// Generate AI suggestions
	analysis.AISuggestions = generateSuggestions(analysis)

	s.log.Info("Wallet analysis complete", map[string]interface{}{
		"address":      address,
		"total_sigs":   len(allSigs),
		"sampled_txs":  len(sampleSigs),
		"parsed_txs":   len(transfers),
	})

	return analysis, nil
}

// ── fetchAllSignatures paginates through all transaction signatures ──────────

func (s *SolanaService) fetchAllSignatures(ctx context.Context, pubKey solana.PublicKey) ([]*rpc.TransactionSignature, error) {
	var allSigs []*rpc.TransactionSignature
	var before *solana.Signature

	for i := 0; i < 20; i++ { // Safety limit: max 20 pages = 20,000 txs
		opts := &rpc.GetSignaturesForAddressOpts{
			Limit: ptrInt(1000),
		}
		if before != nil {
			opts.Before = *before
		}

		sigs, err := s.rpcClient.GetSignaturesForAddressWithOpts(ctx, pubKey, opts)
		if err != nil {
			if len(allSigs) > 0 {
				// Return what we have so far on error
				break
			}
			return nil, err
		}
		if len(sigs) == 0 {
			break
		}

		allSigs = append(allSigs, sigs...)
		lastSig := sigs[len(sigs)-1].Signature
		before = &lastSig

		s.log.Info("Fetched signatures page", map[string]interface{}{
			"count": len(allSigs),
		})

		// Be respectful with rate limits
		time.Sleep(500 * time.Millisecond)
	}

	return allSigs, nil
}

// ── selectSample picks signatures for detailed parsing ──────────────────────

func selectSample(sigs []*rpc.TransactionSignature, maxSample int) []*rpc.TransactionSignature {
	if len(sigs) <= maxSample {
		return sigs
	}

	selected := make(map[int]bool)

	// Most recent 80
	for i := 0; i < 80 && i < len(sigs); i++ {
		selected[i] = true
	}

	// Oldest 20
	for i := max(0, len(sigs)-20); i < len(sigs); i++ {
		selected[i] = true
	}

	// Evenly spaced from the middle
	remaining := maxSample - len(selected)
	if remaining > 0 {
		step := max(1, (len(sigs)-100)/remaining)
		for i := 80; i < len(sigs)-20 && len(selected) < maxSample; i += step {
			selected[i] = true
		}
	}

	var result []*rpc.TransactionSignature
	for i := 0; i < len(sigs); i++ {
		if selected[i] {
			result = append(result, sigs[i])
		}
	}
	return result
}

// ── fetchAndParseTransactions fetches full tx data concurrently ──────────────

func (s *SolanaService) fetchAndParseTransactions(ctx context.Context, sigs []*rpc.TransactionSignature, targetAddress string) []parsedTransfer {
	var mu sync.Mutex
	var transfers []parsedTransfer

	g, gCtx := errgroup.WithContext(ctx)
	g.SetLimit(5) // Max 5 concurrent RPC calls

	for _, sig := range sigs {
		sig := sig
		g.Go(func() error {
			// Rate limiting
			time.Sleep(300 * time.Millisecond)

			tx, err := s.rpcClient.GetTransaction(gCtx, sig.Signature, &rpc.GetTransactionOpts{
				MaxSupportedTransactionVersion: ptrUint64(0),
			})
			if err != nil || tx == nil || tx.Meta == nil {
				return nil // Skip failed fetches
			}

			transfer := parseTransaction(tx, sig, targetAddress)
			if transfer != nil {
				mu.Lock()
				transfers = append(transfers, *transfer)
				mu.Unlock()
			}
			return nil
		})
	}

	_ = g.Wait()
	return transfers
}

// ── parseTransaction extracts transfer info from a raw transaction ──────────

func parseTransaction(tx *rpc.GetTransactionResult, sig *rpc.TransactionSignature, targetAddress string) *parsedTransfer {
	if tx.Meta == nil {
		return nil
	}

	transfer := &parsedTransfer{
		fee: float64(tx.Meta.Fee) / 1e9,
	}

	if sig.BlockTime != nil {
		transfer.timestamp = sig.BlockTime.Time().Unix()
	}

	// Decode binary transaction for account keys + balance diff
	binTx, err := tx.Transaction.GetTransaction()
	if err != nil || binTx == nil {
		return nil
	}

	keys := binTx.Message.AccountKeys
	pre := tx.Meta.PreBalances
	post := tx.Meta.PostBalances

	var myIdx int = -1
	for i, k := range keys {
		if k.String() == targetAddress {
			myIdx = i
			break
		}
	}

	if myIdx >= 0 && myIdx < len(pre) && myIdx < len(post) {
		diff := float64(post[myIdx]-pre[myIdx]) / 1e9
		if diff > 0.0001 {
			transfer.amount = diff
			transfer.isInflow = true
		} else if diff < -0.0001 {
			transfer.amount = math.Abs(diff)
			transfer.isOutflow = true
		}
	}

	// Extract program IDs from instructions
	for _, ix := range binTx.Message.Instructions {
		if int(ix.ProgramIDIndex) < len(keys) {
			transfer.programs = append(transfer.programs, keys[ix.ProgramIDIndex].String())
		}
	}

	// Find counterparty from balance diffs
	for i, k := range keys {
		if k.String() != targetAddress && i < len(pre) && i < len(post) {
			diff := float64(post[i]-pre[i]) / 1e9
			if transfer.isInflow && diff < -0.0001 {
				transfer.from = k.String()
				transfer.to = targetAddress
				break
			}
			if transfer.isOutflow && diff > 0.0001 {
				transfer.from = targetAddress
				transfer.to = k.String()
				break
			}
		}
	}

	return transfer
}

// ── Compute helpers ─────────────────────────────────────────────────────────

func computeKPIsFromSignatures(sigs []*rpc.TransactionSignature) TransactionKPIs {
	kpis := TransactionKPIs{
		TotalTransactions: len(sigs),
	}

	for _, sig := range sigs {
		if sig.Err == nil {
			kpis.SuccessCount++
		} else {
			kpis.FailedCount++
		}
	}

	if len(sigs) > 0 {
		kpis.SuccessRate = float64(kpis.SuccessCount) / float64(len(sigs)) * 100

		// First tx = last in array (oldest), Last tx = first in array (newest)
		if sigs[len(sigs)-1].BlockTime != nil {
			kpis.FirstTxTimestamp = sigs[len(sigs)-1].BlockTime.Time().Unix()
		}
		if sigs[0].BlockTime != nil {
			kpis.LastTxTimestamp = sigs[0].BlockTime.Time().Unix()
		}

		if kpis.FirstTxTimestamp > 0 && kpis.LastTxTimestamp > 0 {
			days := (kpis.LastTxTimestamp - kpis.FirstTxTimestamp) / 86400
			if days < 1 {
				days = 1
			}
			kpis.ActiveDays = int(days)
			kpis.AvgPerDay = float64(len(sigs)) / float64(days)
		}
	}

	return kpis
}

func computeCashFlowFromTransfers(transfers []parsedTransfer) CashFlowSummary {
	var cf CashFlowSummary
	for _, t := range transfers {
		if t.isInflow {
			cf.TotalInflow += t.amount
			cf.InflowCount++
		}
		if t.isOutflow {
			cf.TotalOutflow += t.amount
			cf.OutflowCount++
		}
	}
	// Round only once at the end, not in the loop
	cf.TotalInflow = math.Round(cf.TotalInflow*1e6) / 1e6
	cf.TotalOutflow = math.Round(cf.TotalOutflow*1e6) / 1e6
	cf.NetFlow = math.Round((cf.TotalInflow-cf.TotalOutflow)*1e6) / 1e6
	return cf
}

func computeCounterpartiesFromTransfers(transfers []parsedTransfer, targetAddress string) TopCounterparties {
	inbound := map[string]*CounterpartyEntry{}
	outbound := map[string]*CounterpartyEntry{}

	for _, t := range transfers {
		if t.isInflow && t.from != "" && t.from != targetAddress {
			e, ok := inbound[t.from]
			if !ok {
				e = &CounterpartyEntry{Address: t.from}
				inbound[t.from] = e
			}
			e.TotalValue += t.amount
			e.TxCount++
			if t.timestamp > e.LastSeen {
				e.LastSeen = t.timestamp
			}
		}
		if t.isOutflow && t.to != "" && t.to != targetAddress {
			e, ok := outbound[t.to]
			if !ok {
				e = &CounterpartyEntry{Address: t.to}
				outbound[t.to] = e
			}
			e.TotalValue += t.amount
			e.TxCount++
			if t.timestamp > e.LastSeen {
				e.LastSeen = t.timestamp
			}
		}
	}

	result := TopCounterparties{}
	for _, e := range inbound {
		result.Inbound = append(result.Inbound, *e)
	}
	for _, e := range outbound {
		result.Outbound = append(result.Outbound, *e)
	}

	sort.Slice(result.Inbound, func(i, j int) bool {
		return result.Inbound[i].TotalValue > result.Inbound[j].TotalValue
	})
	sort.Slice(result.Outbound, func(i, j int) bool {
		return result.Outbound[i].TotalValue > result.Outbound[j].TotalValue
	})

	if len(result.Inbound) > 15 {
		result.Inbound = result.Inbound[:15]
	}
	if len(result.Outbound) > 15 {
		result.Outbound = result.Outbound[:15]
	}

	return result
}

func computeLargestTransactions(transfers []parsedTransfer) LargestTransactions {
	var inbound, outbound []TransferRecord
	for _, t := range transfers {
		if t.isInflow && t.from != "" {
			inbound = append(inbound, TransferRecord{Address: t.from, Amount: t.amount, Timestamp: t.timestamp})
		}
		if t.isOutflow && t.to != "" {
			outbound = append(outbound, TransferRecord{Address: t.to, Amount: t.amount, Timestamp: t.timestamp})
		}
	}
	sort.Slice(inbound, func(i, j int) bool { return inbound[i].Amount > inbound[j].Amount })
	sort.Slice(outbound, func(i, j int) bool { return outbound[i].Amount > outbound[j].Amount })

	if len(inbound) > 5 {
		inbound = inbound[:5]
	}
	if len(outbound) > 5 {
		outbound = outbound[:5]
	}

	return LargestTransactions{Inbound: inbound, Outbound: outbound}
}

func computeProgramUsageFromTransfers(transfers []parsedTransfer) []ProgramUsage {
	counts := map[string]int{}
	for _, t := range transfers {
		seen := map[string]bool{}
		for _, p := range t.programs {
			if !seen[p] {
				counts[p]++
				seen[p] = true
			}
		}
	}

	var result []ProgramUsage
	for pid, count := range counts {
		label := knownPrograms[pid]
		result = append(result, ProgramUsage{ProgramID: pid, Label: label, TxCount: count})
	}

	sort.Slice(result, func(i, j int) bool {
		return result[i].TxCount > result[j].TxCount
	})

	if len(result) > 15 {
		result = result[:15]
	}

	return result
}

// ── AI Suggestions (rule-based + optional Claude) ───────────────────────────

func generateSuggestions(analysis *WalletAnalysis) *AISuggestions {
	suggestions := &AISuggestions{}

	// Payroll pattern detection: look for repeated outbound to same address
	for _, cp := range analysis.Counterparties.Outbound {
		if cp.TxCount >= 3 {
			suggestions.PayrollPatterns = append(suggestions.PayrollPatterns,
				fmt.Sprintf("Address %s...%s receives regular payments (%d transfers, %.4f SOL total) — potential payroll or recurring payment",
					cp.Address[:8], cp.Address[len(cp.Address)-6:], cp.TxCount, cp.TotalValue))
		}
	}

	// Automation opportunities
	if analysis.TransactionKPIs.TotalTransactions > 50 {
		suggestions.AutomationOpps = append(suggestions.AutomationOpps,
			"High transaction volume detected. Consider setting up standing orders for recurring payments via Pagga Treasury.")
	}
	if len(analysis.Counterparties.Outbound) > 5 {
		suggestions.AutomationOpps = append(suggestions.AutomationOpps,
			"Multiple outbound counterparties found. Batch payments could reduce fees and simplify reconciliation.")
	}
	if analysis.CashFlow.OutflowCount > 0 && analysis.TransactionKPIs.TotalFees > 0.01 {
		suggestions.AutomationOpps = append(suggestions.AutomationOpps,
			fmt.Sprintf("Total fees paid: ~%.4f SOL. Consider using priority fee optimization to reduce costs.", analysis.TransactionKPIs.TotalFees))
	}

	// Risk flags
	if analysis.TransactionKPIs.FailedCount > 0 {
		failRate := 100 - analysis.TransactionKPIs.SuccessRate
		if failRate > 5 {
			suggestions.RiskFlags = append(suggestions.RiskFlags,
				fmt.Sprintf("%.1f%% transaction failure rate detected (%d failed). Investigate failed transactions for issues.", failRate, analysis.TransactionKPIs.FailedCount))
		}
	}

	if len(analysis.Counterparties.Outbound) > 0 {
		topOut := analysis.Counterparties.Outbound[0]
		if analysis.CashFlow.TotalOutflow > 0 {
			concentration := topOut.TotalValue / analysis.CashFlow.TotalOutflow * 100
			if concentration > 70 {
				suggestions.RiskFlags = append(suggestions.RiskFlags,
					fmt.Sprintf("High concentration: %.0f%% of outflows go to a single address (%s...%s). Consider diversifying counterparties.",
						concentration, topOut.Address[:8], topOut.Address[len(topOut.Address)-6:]))
			}
		}
	}

	if analysis.Balance.SOLBalance < 0.01 {
		suggestions.RiskFlags = append(suggestions.RiskFlags,
			"SOL balance is very low. Ensure enough SOL is available for transaction fees.")
	}

	// Counterparty insights
	if len(analysis.Counterparties.Inbound) > 0 {
		top := analysis.Counterparties.Inbound[0]
		suggestions.CounterpartyInsights = append(suggestions.CounterpartyInsights,
			fmt.Sprintf("Largest inflow source: %s...%s (%.4f SOL across %d transfers)",
				top.Address[:8], top.Address[len(top.Address)-6:], top.TotalValue, top.TxCount))
	}
	if len(analysis.Counterparties.Outbound) > 0 {
		top := analysis.Counterparties.Outbound[0]
		suggestions.CounterpartyInsights = append(suggestions.CounterpartyInsights,
			fmt.Sprintf("Largest outflow destination: %s...%s (%.4f SOL across %d transfers)",
				top.Address[:8], top.Address[len(top.Address)-6:], top.TotalValue, top.TxCount))
	}

	uniqueIn := len(analysis.Counterparties.Inbound)
	uniqueOut := len(analysis.Counterparties.Outbound)
	if uniqueIn > 0 || uniqueOut > 0 {
		suggestions.CounterpartyInsights = append(suggestions.CounterpartyInsights,
			fmt.Sprintf("Wallet interacts with %d unique inbound and %d unique outbound addresses.", uniqueIn, uniqueOut))
	}

	return suggestions
}

// ── Optional: Claude-powered AI suggestions ─────────────────────────────────

func (s *SolanaService) GenerateAISuggestions(ctx context.Context, analysis *WalletAnalysis, apiKey string) *AISuggestions {
	if apiKey == "" {
		return nil
	}

	prompt := fmt.Sprintf(`Analyze this Solana wallet data and provide CFO-level suggestions. Return JSON only.

Wallet: %s
SOL Balance: %.6f, USDC Balance: %.2f
Total Transactions: %d (%.1f%% success rate)
Active Days: %d
Total SOL Inflow: %.6f, Total SOL Outflow: %.6f
Top outbound addresses: %d unique
Top inbound addresses: %d unique

Respond with this exact JSON structure:
{
  "payroll_patterns": ["..."],
  "automation_opportunities": ["..."],
  "risk_flags": ["..."],
  "counterparty_insights": ["..."]
}`,
		analysis.Address,
		analysis.Balance.SOLBalance, analysis.Balance.USDCBalance,
		analysis.TransactionKPIs.TotalTransactions, analysis.TransactionKPIs.SuccessRate,
		analysis.TransactionKPIs.ActiveDays,
		analysis.CashFlow.TotalInflow, analysis.CashFlow.TotalOutflow,
		len(analysis.Counterparties.Outbound),
		len(analysis.Counterparties.Inbound),
	)

	body, _ := json.Marshal(map[string]interface{}{
		"model":      "claude-haiku-4-5-20251001",
		"max_tokens": 1024,
		"messages": []map[string]string{
			{"role": "user", "content": prompt},
		},
	})

	req, _ := http.NewRequestWithContext(ctx, "POST", "https://api.anthropic.com/v1/messages", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", apiKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		s.log.Warn("Claude API call failed", map[string]interface{}{"error": err.Error()})
		return nil
	}
	defer resp.Body.Close()

	var claudeResp struct {
		Content []struct {
			Text string `json:"text"`
		} `json:"content"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&claudeResp); err != nil || len(claudeResp.Content) == 0 {
		return nil
	}

	var suggestions AISuggestions
	if err := json.Unmarshal([]byte(claudeResp.Content[0].Text), &suggestions); err != nil {
		return nil
	}
	return &suggestions
}

// ── Utility helpers ─────────────────────────────────────────────────────────

func ptrInt(i int) *int {
	return &i
}

func ptrUint64(i uint64) *uint64 {
	return &i
}
