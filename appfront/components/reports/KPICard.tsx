'use client';

import { REPORT_COLORS, fmt } from './tokens';

export type KPIStatus = 'good' | 'warn' | 'bad';
export type KPIFormat = 'currency' | 'pct' | 'num' | 'raw';

interface KPICardProps {
  label: string;
  value: number | string;
  delta?: number | null;
  deltaLabel?: string;
  format?: KPIFormat;
  status?: KPIStatus;
}

export default function KPICard({
  label,
  value,
  delta,
  deltaLabel,
  format = 'currency',
  status,
}: KPICardProps) {
  const formatted =
    typeof value === 'string'
      ? value
      : format === 'currency'
        ? fmt.currency(value)
        : format === 'pct'
          ? fmt.pct(value)
          : format === 'num'
            ? fmt.num(value)
            : String(value);

  const deltaColor =
    delta != null && delta > 0
      ? REPORT_COLORS.green
      : delta != null && delta < 0
        ? REPORT_COLORS.red
        : REPORT_COLORS.muted;

  const statusBorder =
    status === 'good'
      ? REPORT_COLORS.green
      : status === 'warn'
        ? REPORT_COLORS.orange
        : status === 'bad'
          ? REPORT_COLORS.red
          : REPORT_COLORS.border;

  return (
    <div
      style={{
        background: REPORT_COLORS.card,
        borderRadius: 8,
        padding: '20px 24px',
        borderTop: `3px solid ${statusBorder}`,
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
        minWidth: 160,
        flex: 1,
      }}
    >
      <div
        style={{
          fontSize: 12,
          color: REPORT_COLORS.muted,
          textTransform: 'uppercase',
          letterSpacing: 0.5,
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, color: REPORT_COLORS.text, marginTop: 4 }}>
        {formatted}
      </div>
      {delta != null && (
        <div style={{ fontSize: 13, color: deltaColor, marginTop: 4 }}>
          {fmt.delta(delta)}{' '}
          {deltaLabel && <span style={{ color: REPORT_COLORS.muted }}>({deltaLabel})</span>}
        </div>
      )}
    </div>
  );
}
