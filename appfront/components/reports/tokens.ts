// ── Pagga Brand Tokens ──
// Shared design tokens and formatting utilities for report components.

export const REPORT_COLORS = {
  navy: '#1B2A4A',
  green: '#2E7D32',
  greenLight: '#E8F5E9',
  orange: '#E65100',
  orangeLight: '#FFF3E0',
  red: '#D32F2F',
  redLight: '#FCE4E4',
  bg: '#F7F9FC',
  card: '#FFFFFF',
  text: '#1A1A1A',
  muted: '#6B7280',
  border: '#E5E7EB',
} as const;

export const fmt = {
  currency: (n: number | null | undefined): string => {
    if (n == null) return '\u2014';
    const abs = Math.abs(n);
    if (abs >= 1e6)
      return `${n < 0 ? '(' : ''}$${(abs / 1e6).toFixed(1)}M${n < 0 ? ')' : ''}`;
    return `${n < 0 ? '(' : ''}$${abs.toLocaleString()}${n < 0 ? ')' : ''}`;
  },

  pct: (n: number | null | undefined): string =>
    n == null ? '\u2014' : `${(n * 100).toFixed(1)}%`,

  num: (n: number | null | undefined): string =>
    n == null ? '\u2014' : n.toLocaleString(),

  delta: (n: number | null | undefined): string => {
    if (n == null) return '\u2014';
    const prefix = n > 0 ? '+' : '';
    return `${prefix}${(n * 100).toFixed(1)}%`;
  },
};
