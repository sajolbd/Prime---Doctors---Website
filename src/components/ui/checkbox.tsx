import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  description?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, description, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const checkboxId = id ?? autoId;

  return (
    <div className="flex items-start gap-2.5">
      <span className="relative mt-0.5 inline-flex size-5 shrink-0">
        <input
          ref={ref}
          id={checkboxId}
          type="checkbox"
          className={cn(
            'peer size-5 appearance-none rounded-md border border-border bg-surface transition-colors',
            'checked:border-primary checked:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
          {...rest}
        />
        <Check
          aria-hidden
          className="pointer-events-none absolute left-0.5 top-0.5 size-4 text-primary-foreground opacity-0 transition-opacity peer-checked:opacity-100"
        />
      </span>
      <label htmlFor={checkboxId} className="cursor-pointer text-sm text-foreground">
        {label}
        {description ? <span className="block text-xs text-muted">{description}</span> : null}
      </label>
    </div>
  );
});
