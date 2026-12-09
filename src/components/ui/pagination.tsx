'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  className?: string;
}

/** Numbered pagination with edge-ellipsis window; disables out-of-range steps. */
export function Pagination({ page, totalPages, onChange, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: (number | 'ellipsis')[] = [];
  const windowStart = Math.max(2, page - 1);
  const windowEnd = Math.min(totalPages - 1, page + 1);

  pages.push(1);
  if (windowStart > 2) pages.push('ellipsis');
  for (let p = windowStart; p <= windowEnd; p += 1) pages.push(p);
  if (windowEnd < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);

  const base =
    'inline-flex size-10 items-center justify-center rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40';

  return (
    <nav aria-label="Pagination" className={cn('flex flex-wrap items-center justify-center gap-2', className)}>
      <button
        type="button"
        className={cn(base, 'border border-border bg-surface hover:border-primary hover:text-primary')}
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
      >
        <ChevronLeft aria-hidden className="size-4" />
        <span className="sr-only">Previous page</span>
      </button>

      {pages.map((p, i) =>
        p === 'ellipsis' ? (
          <span key={`ellipsis-${i}`} className="px-1 text-muted" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === page ? 'page' : undefined}
            aria-label={`Page ${p}`}
            className={cn(
              base,
              p === page
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-surface hover:border-primary hover:text-primary',
            )}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ),
      )}

      <button
        type="button"
        className={cn(base, 'border border-border bg-surface hover:border-primary hover:text-primary')}
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
      >
        <ChevronRight aria-hidden className="size-4" />
        <span className="sr-only">Next page</span>
      </button>
    </nav>
  );
}
