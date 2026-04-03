'use client';

import { REPORT_COLORS } from './tokens';

interface SectionTitleProps {
  children: React.ReactNode;
}

export default function SectionTitle({ children }: SectionTitleProps) {
  return (
    <h2
      style={{
        fontSize: 16,
        fontWeight: 700,
        color: REPORT_COLORS.navy,
        borderBottom: `2px solid ${REPORT_COLORS.navy}`,
        paddingBottom: 8,
        marginTop: 32,
        marginBottom: 16,
      }}
    >
      {children}
    </h2>
  );
}
