export const locales = ['en', 'bn'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'bn';

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
