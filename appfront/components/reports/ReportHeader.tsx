'use client';

import { REPORT_COLORS } from './tokens';

interface ReportHeaderProps {
  company: string;
  title: string;
  period: string;
  subtitle?: string;
}

export default function ReportHeader({ company, title, period, subtitle }: ReportHeaderProps) {
  return (
    <div
      style={{
        background: REPORT_COLORS.navy,
        color: 'white',
        padding: '24px 32px',
        borderRadius: '8px 8px 0 0',
      }}
    >
      <div style={{ fontSize: 12, opacity: 0.7, textTransform: 'uppercase', letterSpacing: 1 }}>
        {company}
      </div>
      <h1 style={{ margin: '4px 0', fontSize: 24, fontWeight: 700 }}>{title}</h1>
      <div style={{ fontSize: 14, opacity: 0.8 }}>{period}</div>
      {subtitle && <div style={{ fontSize: 12, opacity: 0.6, marginTop: 4 }}>{subtitle}</div>}
    </div>
  );
}
