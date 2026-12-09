import type { Locale } from '@/i18n/config';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

/** Convert western digits in any string to Bangla digits. */
export function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

/** Digits per locale: Bangla numerals in bn, western in en. */
export function formatDigits(value: string | number, locale: Locale): string {
  return locale === 'bn' ? toBnDigits(value) : String(value);
}

/** Thousands-grouped number, locale-aware digits. */
export function formatNumber(value: number, locale: Locale): string {
  const grouped = value.toLocaleString('en-US');
  return formatDigits(grouped, locale);
}

/** Currency as ৳800 / ৳৮০০ (amounts are BDT integers in this product). */
export function formatBdt(amount: number, locale: Locale): string {
  return `৳${formatNumber(amount, locale)}`;
}
