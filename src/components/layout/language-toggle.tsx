'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

/** "EN | বাং" toggle. Keeps the current path and search params. */
export function LanguageToggle() {
  const locale = useLocale();
  const router = useRouter();
  // next-intl's usePathname is already locale-stripped (/bn/doctors -> /doctors).
  const pathname = usePathname();
  const t = useTranslations('common');

  function switchTo(next: string) {
    if (next === locale) return;
    // next-intl middleware only syncs NEXT_LOCALE on full document loads, so a
    // client-side switch would otherwise leave a stale cookie and future
    // middleware redirects (e.g. bare /doctors) would bounce back to English.
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; samesite=lax`;
    // Read at click time (not via useSearchParams) so static prerendering
    // of pages that render this toggle needs no suspense boundary.
    const query = typeof window === 'undefined' ? '' : window.location.search;
    router.replace(query ? `${pathname}${query}` : pathname, { locale: next });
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
