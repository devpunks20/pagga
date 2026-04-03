import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'status-badge',
  {
    variants: {
      variant: {
        success: 'success',
        warning: 'warning',
        error: 'error',
        info: 'info',
        default: 'bg-white/10 text-[var(--text-secondary)] border border-[var(--border-default)]',
        outline: 'bg-transparent text-[var(--text-secondary)] border border-white/20',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

function Badge({ className, variant, dot = false, children, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />}
      {children}
    </div>
  );
}

export { Badge, badgeVariants };
