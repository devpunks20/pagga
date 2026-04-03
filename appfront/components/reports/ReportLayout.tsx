'use client';

import { REPORT_COLORS } from './tokens';

interface ReportLayoutProps {
  children: React.ReactNode;
  maxWidth?: number;
}

export default function ReportLayout({ children, maxWidth = 900 }: ReportLayoutProps) {
  return (
    <div
      style={{
        maxWidth,
        margin: '0 auto',
        fontFamily: 'Arial, sans-serif',
        background: REPORT_COLORS.bg,
        borderRadius: 8,
        overflow: 'hidden',
        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
      }}
    >
      {children}
    </div>
  );
}

export function ReportBody({ children }: { children: React.ReactNode }) {
  return <div style={{ padding: '24px 32px' }}>{children}</div>;
}

export function KPIRow({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'flex', gap: 16, marginBottom: 32, flexWrap: 'wrap' }}>{children}</div>;
}
