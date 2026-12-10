import { Link } from '@/i18n/navigation';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'outline' | 'cta' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const baseClasses =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background ' +
  'disabled:pointer-events-none disabled:opacity-50';

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-strong',
  outline: 'border border-border bg-surface text-foreground hover:border-primary hover:text-primary',
  // Orange is reserved for Book Appointment actions only.
  cta: 'bg-cta text-cta-foreground shadow-sm hover:bg-cta-strong',
  ghost: 'text-foreground hover:bg-primary-soft hover:text-primary',
  danger: 'bg-danger text-white hover:opacity-90',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
};

function classesFor(variant: ButtonVariant, size: ButtonSize, fullWidth?: boolean): string {
  return cn(baseClasses, variantClasses[variant], sizeClasses[size], fullWidth && 'w-full');
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  href?: string;
  children: ReactNode;
}

/**
 * Button (primary / outline / cta). Pass `href` to render a styled Link;
 * `variant="cta"` must stay reserved for Book Appointment actions.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', fullWidth, loading, href, className, children, disabled, ...rest },
  ref,
) {
  const cls = classesFor(variant, size, fullWidth);

  if (href && !loading) {
    return (
      <Link href={href} className={cn(cls, className)}>
        {children}
      </Link>
    );
  }

  return (
    <button ref={ref} className={cn(cls, className)} disabled={disabled || loading} {...rest}>
      {loading ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
      {children}
    </button>
  );
});
