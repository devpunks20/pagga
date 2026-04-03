'use client';

import { REPORT_COLORS } from './tokens';

interface NoteProps {
  children: React.ReactNode;
}

export default function Note({ children }: NoteProps) {
  return (
    <div
      style={{
        fontSize: 12,
        color: REPORT_COLORS.muted,
        fontStyle: 'italic',
        padding: '12px 16px',
        background: '#FFFDE7',
        borderRadius: 6,
        borderLeft: `3px solid ${REPORT_COLORS.orange}`,
        marginTop: 16,
      }}
    >
      {children}
    </div>
  );
}
