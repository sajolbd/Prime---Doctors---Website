import { defineRouting } from 'next-intl/routing';
import { defaultLocale, locales } from './config';

export const routing = defineRouting({
  locales,
  defaultLocale,
  // /en/... and /bn/... URLs keep both languages SEO-indexable.
  localePrefix: 'always',
});
