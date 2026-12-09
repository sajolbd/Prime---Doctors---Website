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

/**
 * Portrait source for a doctor. Uses the photo field when the data (or a
 * future real API) provides one, otherwise a deterministic local placeholder
 * so each doctor consistently gets the same variant.
 */
export function doctorPhoto(doctor: { photo?: string; id: string; gender: 'male' | 'female' }): string {
  if (doctor.photo) return doctor.photo;
  const hash = [...doctor.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return `/doctors/${doctor.gender}-${(hash % 2) + 1}.svg`;
}
