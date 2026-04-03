import { StatCard } from '@/types';
import { Card } from '@/components/ui/card';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatsCardProps extends StatCard {}

export function StatsCard({ label, value, subValue, change, trend }: StatsCardProps) {
  return (
    <Card className="p-6">
      <div className="text-sm text-[var(--text-secondary)] mb-2">{label}</div>
      <div className="text-3xl font-bold text-[var(--text-primary)] mb-1">{value}</div>
      {subValue && <div className="text-xs text-[var(--text-tertiary)]">{subValue}</div>}
      {change !== undefined && (
        <div className={cn(
          'flex items-center gap-1 text-xs mt-2',
          trend === 'up' ? 'text-accent-green' : trend === 'down' ? 'text-accent-red' : 'text-[var(--text-secondary)]'
        )}>
          {trend === 'up' && <TrendingUp className="w-3 h-3" />}
          {trend === 'down' && <TrendingDown className="w-3 h-3" />}
          <span>{change > 0 ? '+' : ''}{change}%</span>
          <span className="text-[var(--text-tertiary)]">vs last month</span>
        </div>
      )}
    </Card>
  );
}
