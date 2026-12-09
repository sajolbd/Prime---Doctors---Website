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

/**
 * 12-hour clock time ("17:00" -> "5:00 PM" / "৫:০০ PM").
 * Pinned to UTC so SSR and client agree.
 */
export function formatTime12(time: string, locale: Locale): string {
  const [hour = '0', minute = '0'] = time.split(':');
  const d = new Date(Date.UTC(2000, 0, 1, Number(hour), Number(minute)));
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  })
    .format(d)
    .toUpperCase();
}

/** 12-hour range, single suffix when both ends share the day period ("5:00–9:00 PM"). */
export function formatTimeRange12(start: string, end: string, locale: Locale): string {
  const a = formatTime12(start, locale);
  const b = formatTime12(end, locale);
  const suffix = a.slice(-2);
  if ((suffix === 'AM' || suffix === 'PM') && b.slice(-2) === suffix) {
    return `${a.slice(0, -2).trimEnd()}–${b}`;
  }
  return `${a}–${b}`;
}

/** Appointment slot id "17:00-21:00" -> 12-hour range label. */
export function formatSlotLabel(slot: string, locale: Locale): string {
  const [start, end] = slot.split('-');
  if (!start || !end) return slot;
  return formatTimeRange12(start, end, locale);
}
