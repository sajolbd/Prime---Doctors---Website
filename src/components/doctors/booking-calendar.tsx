'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDaysISO, todayISO, weekdayOf } from '@/lib/date';
import { formatDigits } from '@/lib/digits';
import { cn } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { WeekDay } from '@/types';

/** Weeks in Bangladesh start on Saturday. */
const WEEK_ORDER: WeekDay[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];

interface BookingCalendarProps {
  selectedDate: string | null;
  onSelect: (iso: string) => void;
  availableWeekdays: Set<WeekDay>;
  /** How many days ahead of today can be booked. */
  horizonDays: number;
}

/**
 * Month-grid calendar for the booking flow. Days outside the booking horizon,
 * in the past, or on weekdays the doctor does not attend are disabled.
 * Weekday/month names and digits follow the active locale.
 */
export function BookingCalendar({ selectedDate, onSelect, availableWeekdays, horizonDays }: BookingCalendarProps) {
  const t = useTranslations('booking');
  const locale = useLocale() as Locale;
  const intlLocale = locale === 'bn' ? 'bn-BD' : 'en-GB';

  const today = todayISO();
  const lastBookable = addDaysISO(today, horizonDays);

  const [cursor, setCursor] = useState(() => {
    const base = selectedDate ?? today;
    return { y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) };
  });

  const monthFirstISO = `${cursor.y}-${String(cursor.m).padStart(2, '0')}-01`;
  const cursorMonthKey = monthFirstISO.slice(0, 7);
  const todayMonthKey = today.slice(0, 7);
  const lastMonthKey = lastBookable.slice(0, 7);

  const canGoPrev = cursorMonthKey > todayMonthKey;
  const canGoNext = cursorMonthKey < lastMonthKey;

  const moveMonth = (delta: number) => {
    setCursor(({ y, m }) => {
      const total = y * 12 + (m - 1) + delta;
      return { y: Math.floor(total / 12), m: (total % 12) + 1 };
    });
  };

  const leadingBlanks = useMemo(() => {
    const idx = WEEK_ORDER.indexOf(weekdayOf(monthFirstISO));
    return idx < 0 ? 0 : idx;
  }, [monthFirstISO]);

  const daysInMonth = useMemo(() => new Date(Date.UTC(cursor.y, cursor.m, 0)).getUTCDate(), [cursor]);

  const weekdayLabels = useMemo(() => {
    // 2024-01-06 is a Saturday; a stable reference for the header row.
    const saturday = new Date('2024-01-06T00:00:00Z');
    return WEEK_ORDER.map((_, i) =>
      new Intl.DateTimeFormat(intlLocale, { weekday: 'short', timeZone: 'UTC' }).format(
        new Date(saturday.getTime() + i * 86_400_000),
      ),
    );
  }, [intlLocale]);

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${monthFirstISO}T00:00:00Z`),
      ),
    [intlLocale, monthFirstISO],
  );

  const dayNumberLocale = (day: number) => formatDigits(String(day).padStart(2, '0'), locale);

  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      {/* Month header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => moveMonth(-1)}
          disabled={!canGoPrev}
          aria-label={t('monthPrev')}
          className="flex size-9 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft aria-hidden className="size-4" />
        </button>
        <p aria-live="polite" className="text-sm font-semibold text-navy dark:text-foreground">
          {monthLabel}
        </p>
        <button
          type="button"
          onClick={() => moveMonth(1)}
          disabled={!canGoNext}
          aria-label={t('monthNext')}
          className="flex size-9 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronRight aria-hidden className="size-4" />
        </button>
      </div>

      {/* Weekday header */}
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {weekdayLabels.map((label) => (
          <span key={label} className="pb-1 text-xs font-medium text-muted">
            {label}
          </span>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-1" role="grid" aria-label={t('chooseDate')}>
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <span key={`blank-${i}`} aria-hidden />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const iso = `${cursorMonthKey}-${String(day).padStart(2, '0')}`;
          const inHorizon = iso >= today && iso <= lastBookable;
          const hasSchedule = availableWeekdays.has(weekdayOf(iso));
          const selectable = inHorizon && hasSchedule;
          const selected = iso === selectedDate;
          const isToday = iso === today;

          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              aria-selected={selected}
              aria-disabled={!selectable}
              disabled={!selectable}
              onClick={() => onSelect(iso)}
              className={cn(
                'relative flex aspect-square items-center justify-center rounded-xl text-sm transition-colors',
                selected
                  ? 'bg-primary font-semibold text-primary-foreground'
                  : selectable
                    ? 'text-foreground hover:bg-primary-soft'
                    : 'cursor-not-allowed text-muted opacity-35',
                isToday && !selected && 'font-semibold ring-1 ring-inset ring-primary/60',
              )}
            >
              {dayNumberLocale(day)}
              {selectable && !selected ? (
                <span aria-hidden className="absolute bottom-1 size-1 rounded-full bg-primary" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
