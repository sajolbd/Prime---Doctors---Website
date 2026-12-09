'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

/** "EN | বাং" toggle. Switching keeps the current path and lets next-intl persist the choice. */
export function LanguageToggle() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations('common');

  function switchTo(next: string) {
    if (next === locale) return;
    const segments = pathname.split('/');
    // Path shape: /{locale}/... — replace the locale segment.
    if (segments[1] === locale) {
      segments[1] = next;
      router.replace(segments.join('/') || `/${next}`);
    } else {
      router.replace(`/${next}`);
    }
  }

  return (
    <div
      role="group"
      aria-label={t('language')}
      className="flex items-center rounded-xl border border-border bg-surface p-0.5 text-sm font-medium"
    >
      {(['en', 'bn'] as const).map((lng, i) => (
        <span key={lng} className="flex items-center">
          {i > 0 ? <span className="px-0.5 text-muted" aria-hidden>|</span> : null}
          <button
            type="button"
            onClick={() => switchTo(lng)}
            aria-pressed={locale === lng}
            lang={lng === 'bn' ? 'bn' : 'en'}
            className={cn(
              'rounded-lg px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              locale === lng ? 'bg-primary-soft text-primary-strong dark:text-primary' : 'text-muted hover:text-foreground',
            )}
          >
            {lng === 'en' ? 'EN' : 'বাং'}
          </button>
        </span>
      ))}
    </div>
  );
}
