import type { Locale } from '@/i18n/config';

type ClassValue = string | number | bigint | boolean | null | undefined;

/** Minimal class-name joiner (keeps the dependency list small). */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}

/** Pick the bilingual display name for the active locale. */
export function pickName<T extends { name_en: string; name_bn: string }>(
  item: T,
  locale: Locale,
): string {
  return locale === 'bn' ? item.name_bn : item.name_en;
}
