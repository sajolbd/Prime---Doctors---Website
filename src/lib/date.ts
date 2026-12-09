import type { Locale } from '@/i18n/config';
import type { WeekDay } from '@/types';

const WEEKDAYS: WeekDay[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function todayISO(): string {
  return toISO(new Date());
}

export function addDaysISO(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** ISO date string -> our WeekDay key. */
export function weekdayOf(date: string): WeekDay {
  const jsDay = new Date(`${date}T00:00:00`).getDay(); // 0 = Sunday
  return WEEKDAYS[jsDay] ?? 'sun';
}

/** Locale-aware short date ("19 Jan" / "১৯ জানু"). Pinned to UTC so SSR and client agree. */
export function formatDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}
