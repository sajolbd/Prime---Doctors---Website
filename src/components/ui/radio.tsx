import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  description?: string;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { label, description, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const radioId = id ?? autoId;

  return (
    <div className="flex items-start gap-2.5">
      <span className="relative mt-0.5 inline-flex size-5 shrink-0">
        <input
          ref={ref}
          id={radioId}
          type="radio"
          className={cn(
            'peer size-5 appearance-none rounded-full border border-border bg-surface transition-colors',
            'checked:border-primary checked:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
          {...rest}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 m-auto size-2 rounded-full bg-primary-foreground opacity-0 transition-opacity peer-checked:opacity-100"
        />
      </span>
      <label htmlFor={radioId} className="cursor-pointer text-sm text-foreground">
        {label}
        {description ? <span className="block text-xs text-muted">{description}</span> : null}
      </label>
    </div>
  );
});
