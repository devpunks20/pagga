'use client';

import { REPORT_COLORS } from './tokens';

type BadgeStatus = 'good' | 'warn' | 'bad';

const CONFIG: Record<BadgeStatus, { bg: string; color: string; label: string }> = {
  good: { bg: REPORT_COLORS.greenLight, color: REPORT_COLORS.green, label: 'On Track' },
  warn: { bg: REPORT_COLORS.orangeLight, color: REPORT_COLORS.orange, label: 'Watch' },
  bad: { bg: REPORT_COLORS.redLight, color: REPORT_COLORS.red, label: 'Action Needed' },
};

interface StatusBadgeProps {
  status: BadgeStatus;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const c = CONFIG[status];
  return (
    <span
      style={{
        background: c.bg,
        color: c.color,
        padding: '2px 10px',
        borderRadius: 12,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {c.label}
    </span>
  );
}
