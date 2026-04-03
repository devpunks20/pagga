# Financial Report Templates

Reference templates for Pagga CFO Agent report generation. Each template follows the Output Standards from the CFO Reports skill.

---

## Template Index

1. [Income Statement (P&L)](#income-statement-pl)
2. [Cash Flow Statement](#cash-flow-statement)
3. [Runway Model](#runway-model)
4. [Investor Update](#investor-update)
5. [Unit Economics](#unit-economics)
6. [Treasury Dashboard](#treasury-dashboard)
7. [Burn Rate Report](#burn-rate-report)
8. [KPI Dashboard](#kpi-dashboard)

---

## Income Statement (P&L)

```jsx
// Income Statement — Monthly P&L
// Period: {start_date} to {end_date}
// Generated: {timestamp}

export default function IncomeStatement() {
  const data = {
    company: "Company Name",
    period: "January 2026",
    revenue: {
      subscriptions: 125000,
      services: 45000,
      other: 5000,
    },
    cogs: {
      hosting: 8000,
      payment_processing: 3500,
      third_party_services: 12000,
    },
    opex: {
      payroll: 85000,
      marketing: 22000,
      software: 8500,
      office: 3500,
      legal: 12000,
      other: 6000,
    },
  };

  const metrics = {
    totalRevenue: Object.values(data.revenue).reduce((a, b) => a + b, 0),
    totalCOGS: Object.values(data.cogs).reduce((a, b) => a + b, 0),
    totalOpEx: Object.values(data.opex).reduce((a, b) => a + b, 0),
  };

  metrics.grossProfit = metrics.totalRevenue - metrics.totalCOGS;
  metrics.grossMargin = (metrics.grossProfit / metrics.totalRevenue) * 100;
  metrics.ebitda = metrics.grossProfit - metrics.totalOpEx;
  metrics.ebitdaMargin = (metrics.ebitda / metrics.totalRevenue) * 100;

  return (
    <div className="max-w-4xl mx-auto p-8 bg-white">
      {/* Header */}
      <div className="mb-8 pb-6 border-b-2 border-gray-200">
        <h1 className="text-3xl font-bold text-[#1B2A4A] mb-2">{data.company}</h1>
        <h2 className="text-xl text-gray-600">Income Statement (P&L)</h2>
        <p className="text-sm text-gray-500 mt-2">Period: {data.period}</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white border-2 border-gray-100 rounded-lg p-4">
          <p className="text-sm text-gray-500 mb-1">Total Revenue</p>
          <p className="text-2xl font-bold text-[#2E7D32]">${(metrics.totalRevenue / 1000).toFixed(1)}K</p>
        </div>
        <div className="bg-white border-2 border-gray-100 rounded-lg p-4">
          <p className="text-sm text-gray-500 mb-1">Gross Margin</p>
          <p className="text-2xl font-bold text-[#1B2A4A]">{metrics.grossMargin.toFixed(1)}%</p>
        </div>
        <div className={`bg-white border-2 border-gray-100 rounded-lg p-4`}>
          <p className="text-sm text-gray-500 mb-1">EBITDA</p>
          <p className={`text-2xl font-bold ${metrics.ebitda >= 0 ? 'text-[#2E7D32]' : 'text-[#D32F2F]'}`}>
            {metrics.ebitda >= 0 ? '$' : '($'}{Math.abs(metrics.ebitda / 1000).toFixed(1)}K{metrics.ebitda < 0 ? ')' : ''}
          </p>
        </div>
      </div>

      {/* Data Table */}
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-[#1B2A4A] text-white">
            <th className="text-left p-3 font-semibold">Account</th>
            <th className="text-right p-3 font-semibold">Amount</th>
            <th className="text-right p-3 font-semibold">% of Revenue</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {/* Revenue Section */}
          <tr className="bg-gray-50"><td colSpan="3" className="p-3 font-bold text-[#1B2A4A]">Revenue</td></tr>
          <tr><td className="p-3 pl-6">Subscriptions</td><td className="text-right p-3">${data.revenue.subscriptions.toLocaleString()}</td><td className="text-right p-3">{((data.revenue.subscriptions/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="bg-[#F7F9FC]"><td className="p-3 pl-6">Services</td><td className="text-right p-3">${data.revenue.services.toLocaleString()}</td><td className="text-right p-3">{((data.revenue.services/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr><td className="p-3 pl-6">Other</td><td className="text-right p-3">${data.revenue.other.toLocaleString()}</td><td className="text-right p-3">{((data.revenue.other/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="font-bold border-t-2 border-gray-300"><td className="p-3">Total Revenue</td><td className="text-right p-3 text-[#2E7D32]">${metrics.totalRevenue.toLocaleString()}</td><td className="text-right p-3">100.0%</td></tr>

          {/* COGS Section */}
          <tr className="bg-gray-50"><td colSpan="3" className="p-3 font-bold text-[#1B2A4A] pt-6">Cost of Goods Sold</td></tr>
          <tr><td className="p-3 pl-6">Hosting & Infrastructure</td><td className="text-right p-3">${data.cogs.hosting.toLocaleString()}</td><td className="text-right p-3">{((data.cogs.hosting/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="bg-[#F7F9FC]"><td className="p-3 pl-6">Payment Processing</td><td className="text-right p-3">${data.cogs.payment_processing.toLocaleString()}</td><td className="text-right p-3">{((data.cogs.payment_processing/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr><td className="p-3 pl-6">Third-Party Services</td><td className="text-right p-3">${data.cogs.third_party_services.toLocaleString()}</td><td className="text-right p-3">{((data.cogs.third_party_services/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="font-bold border-t-2 border-gray-300"><td className="p-3">Total COGS</td><td className="text-right p-3 text-[#D32F2F]">${metrics.totalCOGS.toLocaleString()}</td><td className="text-right p-3">{((metrics.totalCOGS/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="font-bold bg-green-50"><td className="p-3">Gross Profit</td><td className="text-right p-3 text-[#2E7D32]">${metrics.grossProfit.toLocaleString()}</td><td className="text-right p-3 text-[#2E7D32]">{metrics.grossMargin.toFixed(1)}%</td></tr>

          {/* OpEx Section */}
          <tr className="bg-gray-50"><td colSpan="3" className="p-3 font-bold text-[#1B2A4A] pt-6">Operating Expenses</td></tr>
          <tr><td className="p-3 pl-6">Payroll & Benefits</td><td className="text-right p-3">${data.opex.payroll.toLocaleString()}</td><td className="text-right p-3">{((data.opex.payroll/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="bg-[#F7F9FC]"><td className="p-3 pl-6">Marketing & Sales</td><td className="text-right p-3">${data.opex.marketing.toLocaleString()}</td><td className="text-right p-3">{((data.opex.marketing/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr><td className="p-3 pl-6">Software & Tools</td><td className="text-right p-3">${data.opex.software.toLocaleString()}</td><td className="text-right p-3">{((data.opex.software/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="bg-[#F7F9FC]"><td className="p-3 pl-6">Office & Admin</td><td className="text-right p-3">${data.opex.office.toLocaleString()}</td><td className="text-right p-3">{((data.opex.office/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr><td className="p-3 pl-6">Legal & Compliance</td><td className="text-right p-3">${data.opex.legal.toLocaleString()}</td><td className="text-right p-3">{((data.opex.legal/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="bg-[#F7F9FC]"><td className="p-3 pl-6">Other</td><td className="text-right p-3">${data.opex.other.toLocaleString()}</td><td className="text-right p-3">{((data.opex.other/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>
          <tr className="font-bold border-t-2 border-gray-300"><td className="p-3">Total OpEx</td><td className="text-right p-3 text-[#D32F2F]">${metrics.totalOpEx.toLocaleString()}</td><td className="text-right p-3">{((metrics.totalOpEx/metrics.totalRevenue)*100).toFixed(1)}%</td></tr>

          {/* EBITDA */}
          <tr className={`font-bold border-t-4 border-gray-400 ${metrics.ebitda >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
            <td className="p-3 text-lg">EBITDA</td>
            <td className={`text-right p-3 text-lg ${metrics.ebitda >= 0 ? 'text-[#2E7D32]' : 'text-[#D32F2F]'}`}>
              {metrics.ebitda >= 0 ? '$' : '($'}{Math.abs(metrics.ebitda).toLocaleString()}{metrics.ebitda < 0 ? ')' : ''}
            </td>
            <td className={`text-right p-3 text-lg ${metrics.ebitda >= 0 ? 'text-[#2E7D32]' : 'text-[#D32F2F]'}`}>
              {metrics.ebitda >= 0 ? '' : '('}{metrics.ebitdaMargin.toFixed(1)}%{metrics.ebitda < 0 ? ')' : ''}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Notes */}
      <div className="mt-8 p-4 bg-gray-50 rounded-lg">
        <p className="text-sm font-semibold text-gray-700 mb-2">Notes:</p>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>• All figures are in USD</li>
          <li>• Revenue is recognized on an accrual basis</li>
          <li>• EBITDA excludes depreciation, amortization, interest, and taxes</li>
        </ul>
      </div>

      {/* Footer */}
      <div className="mt-8 pt-4 border-t border-gray-200 text-center text-xs text-gray-500">
        Generated by Pagga CFO Agent • {new Date().toLocaleString()}
      </div>
    </div>
  );
}
```

---

## Runway Model

```jsx
// Runway Model — Cash Balance Projection
// Generated: {timestamp}

export default function RunwayModel() {
  const data = {
    company: "Company Name",
    current_cash: 450000,
    monthly_revenue: 175000,
    monthly_burn: 185000,
    months_to_model: 12,
  };

  const metrics = {
    net_burn: data.monthly_burn - data.monthly_revenue,
    runway_months: data.current_cash / (data.monthly_burn - data.monthly_revenue),
  };

  // Generate monthly projections
  const projections = [];
  let balance = data.current_cash;
  for (let i = 0; i <= data.months_to_model; i++) {
    projections.push({
      month: i,
      revenue: data.monthly_revenue,
      burn: data.monthly_burn,
      net: data.monthly_revenue - data.monthly_burn,
      balance: balance,
    });
    balance += (data.monthly_revenue - data.monthly_burn);
  }

  const zeroCashDate = projections.find(p => p.balance <= 0);

  return (
    <div className="max-w-5xl mx-auto p-8 bg-white">
      {/* Header */}
      <div className="mb-8 pb-6 border-b-2 border-gray-200">
        <h1 className="text-3xl font-bold text-[#1B2A4A] mb-2">{data.company}</h1>
        <h2 className="text-xl text-gray-600">Runway Model</h2>
        <p className="text-sm text-gray-500 mt-2">12-Month Cash Projection</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="bg-white border-2 border-gray-100 rounded-lg p-4">
          <p className="text-sm text-gray-500 mb-1">Current Cash</p>
          <p className="text-2xl font-bold text-[#2E7D32]">${(data.current_cash / 1000).toFixed(0)}K</p>
        </div>
        <div className="bg-white border-2 border-gray-100 rounded-lg p-4">
          <p className="text-sm text-gray-500 mb-1">Monthly Burn</p>
          <p className="text-2xl font-bold text-[#D32F2F]">${(metrics.net_burn / 1000).toFixed(0)}K</p>
        </div>
        <div className="bg-white border-2 border-gray-100 rounded-lg p-4">
          <p className="text-sm text-gray-500 mb-1">Runway</p>
          <p className={`text-2xl font-bold ${metrics.runway_months > 6 ? 'text-[#2E7D32]' : metrics.runway_months > 3 ? 'text-[#E65100]' : 'text-[#D32F2F]'}`}>
            {metrics.runway_months.toFixed(1)} mo
          </p>
        </div>
        <div className="bg-white border-2 border-gray-100 rounded-lg p-4">
          <p className="text-sm text-gray-500 mb-1">Zero Cash Date</p>
          <p className="text-sm font-bold text-[#D32F2F]">
            {zeroCashDate ? new Date(Date.now() + zeroCashDate.month * 30 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', {month: 'short', year: 'numeric'}) : 'Not within 12mo'}
          </p>
        </div>
      </div>

      {/* Projection Table */}
      <table className="w-full border-collapse mb-8">
        <thead>
          <tr className="bg-[#1B2A4A] text-white">
            <th className="text-left p-3 font-semibold">Month</th>
            <th className="text-right p-3 font-semibold">Revenue</th>
            <th className="text-right p-3 font-semibold">Burn</th>
            <th className="text-right p-3 font-semibold">Net</th>
            <th className="text-right p-3 font-semibold">Balance</th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {projections.map((p, i) => (
            <tr key={i} className={`${i % 2 === 0 ? 'bg-[#F7F9FC]' : ''} ${p.balance <= 0 ? 'bg-red-50' : p.balance < 100000 ? 'bg-yellow-50' : ''}`}>
              <td className="p-3 font-medium">{i === 0 ? 'Current' : `+${i}mo`}</td>
              <td className="text-right p-3">${(p.revenue / 1000).toFixed(0)}K</td>
              <td className="text-right p-3 text-[#D32F2F]">${(p.burn / 1000).toFixed(0)}K</td>
              <td className={`text-right p-3 ${p.net >= 0 ? 'text-[#2E7D32]' : 'text-[#D32F2F]'}`}>
                {p.net >= 0 ? '+' : ''}{(p.net / 1000).toFixed(0)}K
              </td>
              <td className={`text-right p-3 font-bold ${p.balance <= 0 ? 'text-[#D32F2F]' : p.balance < 100000 ? 'text-[#E65100]' : 'text-[#2E7D32]'}`}>
                {p.balance >= 0 ? '$' : '($'}{Math.abs(p.balance / 1000).toFixed(0)}K{p.balance < 0 ? ')' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Warning Alert */}
      {metrics.runway_months < 6 && (
        <div className="mb-8 p-4 bg-red-50 border-l-4 border-[#D32F2F] rounded">
          <p className="text-sm font-bold text-[#D32F2F] mb-1">⚠️ Runway Alert</p>
          <p className="text-sm text-gray-700">Cash runway is below 6 months. Consider fundraising or cost reduction measures.</p>
        </div>
      )}

      {/* Assumptions */}
      <div className="mt-8 p-4 bg-gray-50 rounded-lg">
        <p className="text-sm font-semibold text-gray-700 mb-2">Assumptions:</p>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>• Flat monthly revenue of ${(data.monthly_revenue / 1000).toFixed(0)}K (no growth modeled)</li>
          <li>• Flat monthly burn of ${(data.monthly_burn / 1000).toFixed(0)}K (no efficiency improvements)</li>
          <li>• No additional fundraising or financing</li>
          <li>• Net burn calculation: Monthly Burn - Monthly Revenue</li>
        </ul>
      </div>

      {/* Footer */}
      <div className="mt-8 pt-4 border-t border-gray-200 text-center text-xs text-gray-500">
        Generated by Pagga CFO Agent • {new Date().toLocaleString()}
      </div>
    </div>
  );
}
```

---

## Treasury Dashboard

```jsx
// Treasury Dashboard — Multi-Chain Balances
// Generated: {timestamp}

export default function TreasuryDashboard() {
  const data = {
    company: "Company Name",
    wallets: [
      {
        label: "Operating Wallet",
        address: "7KfW...9gDV",
        network: "Solana",
        balances: [
          { token: "USDC", amount: 125000, usd_value: 125000 },
          { token: "SOL", amount: 450, usd_value: 67500 },
        ],
      },
      {
        label: "Treasury Vault",
        address: "3Hm2...4Rx8",
        network: "Solana",
        balances: [
          { token: "USDC", amount: 350000, usd_value: 350000 },
          { token: "USDT", amount: 50000, usd_value: 50000 },
        ],
      },
    ],
  };

  const metrics = {
    total_usd: data.wallets.reduce((sum, w) =>
      sum + w.balances.reduce((s, b) => s + b.usd_value, 0), 0),
    by_token: {},
  };

  // Aggregate by token
  data.wallets.forEach(w => {
    w.balances.forEach(b => {
      if (!metrics.by_token[b.token]) {
        metrics.by_token[b.token] = { amount: 0, usd_value: 0 };
      }
      metrics.by_token[b.token].amount += b.amount;
      metrics.by_token[b.token].usd_value += b.usd_value;
    });
  });

  return (
    <div className="max-w-5xl mx-auto p-8 bg-white">
      {/* Header */}
      <div className="mb-8 pb-6 border-b-2 border-gray-200">
        <h1 className="text-3xl font-bold text-[#1B2A4A] mb-2">{data.company}</h1>
        <h2 className="text-xl text-gray-600">Treasury Dashboard</h2>
        <p className="text-sm text-gray-500 mt-2">Real-time multi-chain balances</p>
      </div>

      {/* Total Value Card */}
      <div className="mb-8">
        <div className="bg-gradient-to-r from-[#1B2A4A] to-[#2E7D32] text-white rounded-xl p-6">
          <p className="text-sm opacity-80 mb-2">Total Treasury Value</p>
          <p className="text-4xl font-bold">${(metrics.total_usd / 1000).toFixed(1)}K</p>
          <p className="text-sm opacity-80 mt-2">Across {data.wallets.length} wallets</p>
        </div>
      </div>

      {/* Token Breakdown */}
      <div className="mb-8">
        <h3 className="text-lg font-bold text-[#1B2A4A] mb-4">Asset Allocation</h3>
        <div className="grid grid-cols-2 gap-4">
          {Object.entries(metrics.by_token).map(([token, data]) => (
            <div key={token} className="bg-white border-2 border-gray-100 rounded-lg p-4">
              <p className="text-sm text-gray-500 mb-1">{token}</p>
              <p className="text-2xl font-bold text-[#1B2A4A]">{data.amount.toLocaleString()}</p>
              <p className="text-sm text-gray-600 mt-1">${data.usd_value.toLocaleString()}</p>
              <p className="text-xs text-gray-500 mt-1">
                {((data.usd_value / metrics.total_usd) * 100).toFixed(1)}% of total
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Wallets Table */}
      <div>
        <h3 className="text-lg font-bold text-[#1B2A4A] mb-4">Wallet Details</h3>
        {data.wallets.map((wallet, i) => (
          <div key={i} className="mb-6 border border-gray-200 rounded-lg overflow-hidden">
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-semibold text-[#1B2A4A]">{wallet.label}</p>
                  <p className="text-xs text-gray-500 font-mono">{wallet.address}</p>
                </div>
                <span className="px-3 py-1 bg-[#1B2A4A] text-white text-xs rounded-full">
                  {wallet.network}
                </span>
              </div>
            </div>
            <table className="w-full">
              <thead>
                <tr className="bg-white text-sm text-gray-600">
                  <th className="text-left p-3 font-medium">Token</th>
                  <th className="text-right p-3 font-medium">Balance</th>
                  <th className="text-right p-3 font-medium">USD Value</th>
                  <th className="text-right p-3 font-medium">% of Wallet</th>
                </tr>
              </thead>
              <tbody>
                {wallet.balances.map((b, j) => {
                  const walletTotal = wallet.balances.reduce((s, bal) => s + bal.usd_value, 0);
                  return (
                    <tr key={j} className={j % 2 === 0 ? 'bg-[#F7F9FC]' : 'bg-white'}>
                      <td className="p-3 font-medium">{b.token}</td>
                      <td className="text-right p-3">{b.amount.toLocaleString()}</td>
                      <td className="text-right p-3 font-semibold">${b.usd_value.toLocaleString()}</td>
                      <td className="text-right p-3 text-gray-600">
                        {((b.usd_value / walletTotal) * 100).toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* Notes */}
      <div className="mt-8 p-4 bg-gray-50 rounded-lg">
        <p className="text-sm font-semibold text-gray-700 mb-2">Notes:</p>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>• Balances updated in real-time via blockchain RPC</li>
          <li>• USD values based on current market rates</li>
          <li>• All Solana wallets support USDC, SOL, and SPL tokens</li>
        </ul>
      </div>

      {/* Footer */}
      <div className="mt-8 pt-4 border-t border-gray-200 text-center text-xs text-gray-500">
        Generated by Pagga CFO Agent • {new Date().toLocaleString()}
      </div>
    </div>
  );
}
```

---

## Additional Template Notes

### Color Usage Guide

**Text Colors:**
- Headers: `text-[#1B2A4A]` (navy)
- Positive metrics: `text-[#2E7D32]` (green)
- Negative metrics: `text-[#D32F2F]` (red)
- Warnings: `text-[#E65100]` (orange)
- Body text: `text-gray-700`
- Muted text: `text-gray-500`

**Background Colors:**
- Primary card: `bg-white`
- Alternating rows: `bg-[#F7F9FC]`
- Section headers: `bg-gray-50`
- Alert (positive): `bg-green-50`
- Alert (warning): `bg-yellow-50`
- Alert (negative): `bg-red-50`

### Number Formatting Functions

```javascript
// Currency with K/M suffix
function formatCurrency(num, decimals = 1) {
  if (num >= 1000000) return `$${(num/1000000).toFixed(decimals)}M`;
  if (num >= 1000) return `$${(num/1000).toFixed(decimals)}K`;
  return `$${num.toLocaleString()}`;
}

// Percentage
function formatPercent(num, decimals = 1) {
  return `${num.toFixed(decimals)}%`;
}

// Negative numbers in parentheses
function formatNegative(num) {
  return num >= 0 ? `$${num.toLocaleString()}` : `($${Math.abs(num).toLocaleString()})`;
}
```

### Report Generation Best Practices

1. **Always include:**
   - Company name
   - Report title
   - Period/date range
   - Generation timestamp
   - Data source notes
   - Assumptions clearly stated

2. **Use conditional formatting:**
   - Green for positive/healthy metrics
   - Red for negative/concerning metrics
   - Yellow/orange for warning thresholds

3. **Make tables scannable:**
   - Alternating row colors
   - Bold headers
   - Right-align numbers
   - Left-align labels

4. **Add context:**
   - Executive summary (2-3 sentences)
   - Key metrics in cards at the top
   - Notes section explaining methodology
   - Clear labels for projected vs actual data

5. **Be honest about data quality:**
   - Mark estimated values
   - Show "[No data]" for missing fields
   - Never fabricate numbers

---

## Quick Reference: Report Types by Use Case

**Monthly board meeting:**
- Income Statement (P&L)
- Cash Flow Statement
- Runway Model
- KPI Dashboard

**Fundraising prep:**
- Cap Table
- Runway Model
- Unit Economics
- Investor Update

**Tax season:**
- P&L (annual)
- Balance Sheet
- 1099 Summary
- General Ledger Summary

**Treasury management:**
- Treasury Dashboard
- DeFi Yield Report
- Transaction Ledger

**Growth analysis:**
- Unit Economics
- Cohort Analysis
- Revenue Waterfall
- Churn Analysis
