# Report Component Patterns

> Reference patterns for rendering reports as visual code. Use these as starting skeletons.

## Base Report Layout (React)

Every report component should follow this structure:

```jsx
import { useState } from "react";

// ── Pagga Brand Tokens ──
const COLORS = {
  navy: "#1B2A4A",
  green: "#2E7D32",
  greenLight: "#E8F5E9",
  orange: "#E65100",
  orangeLight: "#FFF3E0",
  red: "#D32F2F",
  redLight: "#FCE4E4",
  bg: "#F7F9FC",
  card: "#FFFFFF",
  text: "#1A1A1A",
  muted: "#6B7280",
  border: "#E5E7EB",
};

// ── Number Formatting Utilities ──
const fmt = {
  currency: (n) => {
    if (n == null) return "—";
    const abs = Math.abs(n);
    if (abs >= 1e6) return `${n < 0 ? "(" : ""}$${(abs / 1e6).toFixed(1)}M${n < 0 ? ")" : ""}`;
    if (abs >= 1e3) return `${n < 0 ? "(" : ""}$${abs.toLocaleString()}${n < 0 ? ")" : ""}`;
    return `${n < 0 ? "(" : ""}$${abs.toLocaleString()}${n < 0 ? ")" : ""}`;
  },
  pct: (n) => n == null ? "—" : `${(n * 100).toFixed(1)}%`,
  num: (n) => n == null ? "—" : n.toLocaleString(),
  delta: (n) => {
    if (n == null) return "—";
    const prefix = n > 0 ? "+" : "";
    return `${prefix}${(n * 100).toFixed(1)}%`;
  },
};

// ── Reusable Components ──
// See the TypeScript implementations in this directory:
// - tokens.ts — Brand colors + formatting utilities
// - ReportHeader.tsx
// - KPICard.tsx
// - DataTable.tsx
// - SectionTitle.tsx
// - Note.tsx
// - Footer.tsx
// - StatusBadge.tsx
// - index.ts — Barrel export
```

## Usage Pattern

When generating a specific report, the agent should:

1. Start with the base layout components above
2. Create a `data` object with all values
3. Compose the report using the reusable components
4. Add report-specific charts or visualizations
5. Always include Header, KPI Cards (3-5), Data Tables, Notes, Footer

## Chart Patterns

For reports that need charts, use Recharts (available in artifacts):

```jsx
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, Area, AreaChart } from "recharts";

// Revenue trend (line chart)
<ResponsiveContainer width="100%" height={250}>
  <LineChart data={monthlyData}>
    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v/1000).toFixed(0)}K`} />
    <Tooltip formatter={(v) => fmt.currency(v)} />
    <Line type="monotone" dataKey="revenue" stroke={COLORS.navy} strokeWidth={2} />
    <Line type="monotone" dataKey="expenses" stroke={COLORS.red} strokeWidth={2} strokeDasharray="5 5" />
  </LineChart>
</ResponsiveContainer>
```

## Accessibility

- All charts should have data table alternatives
- Use color + shape/pattern for status indicators (not color alone)
- Minimum font size: 11px
- Contrast ratio: 4.5:1 minimum for text
