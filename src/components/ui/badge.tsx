import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant = 'primary' | 'success' | 'warning' | 'danger' | 'neutral' | 'outline';

const variantClasses: Record<BadgeVariant, string> = {
  primary: 'bg-primary-soft text-primary-strong dark:text-primary',
  success: 'bg-primary-soft text-primary-strong dark:text-primary',
  warning: 'bg-cta/15 text-cta-strong',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-border/60 text-foreground',
  outline: 'border border-border text-muted',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  children: ReactNode;
}

export function Badge({ variant = 'neutral', className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
        variantClasses[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}
