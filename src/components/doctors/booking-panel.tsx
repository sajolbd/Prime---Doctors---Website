'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarCheck, CheckCircle2, Clock, Lock } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Radio,
  Select,
  Textarea,
} from '@/components/ui';
import { createAppointment, getCurrentUser, getSlots } from '@/lib/api';
import { addDaysISO, todayISO, weekdayOf } from '@/lib/date';
import { formatBdt, formatDigits } from '@/lib/digits';
import { cn } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Appointment, Doctor, Slot } from '@/types';

const PHONE_RE = /^01\d{9}$/;
const DAYS_AHEAD = 14;

const schema = z.object({
  patientName: z.string().trim().min(2),
  phone: z.string().regex(PHONE_RE),
  age: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.string().regex(/^\d{1,3}$/).transform(Number).refine((n) => n <= 120).optional(),
  ),
  gender: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['male', 'female', 'other']).optional()),
  problem: z.string().trim().min(5),
});

type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

type VisitMode = 'physical' | 'online';

interface DateChip {
  iso: string;
  weekday: ReturnType<typeof weekdayOf>;
  available: boolean;
}

export function BookingPanel({ doctor }: { doctor: Doctor }) {
  const t = useTranslations('booking');
  const locale = useLocale() as Locale;

  const [user, setUser] = useState<{ phone: string } | null | undefined>(undefined);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [visitMode, setVisitMode] = useState<VisitMode>(
    doctor.mode === 'online' ? 'online' : 'physical',
  );
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Appointment | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { phone: '', age: '', gender: '' },
  });

  // Auth gate: undefined = still checking, null = logged out.
  useEffect(() => {
    let active = true;
    void getCurrentUser().then((u) => active && setUser(u));
    return () => {
      active = false;
    };
  }, []);

  const dateChips: DateChip[] = useMemo(() => {
    const start = todayISO();
    const days = new Set(doctor.schedule.map((row) => row.day));
    return Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const iso = addDaysISO(start, i);
      return { iso, weekday: weekdayOf(iso), available: days.has(weekdayOf(iso)) };
    });
  }, [doctor.schedule]);

  // Default the date to the doctor's first available day.
  useEffect(() => {
    if (selectedDate === null) {
      const first = dateChips.find((chip) => chip.available);
      if (first) setSelectedDate(first.iso);
    }
  }, [dateChips, selectedDate]);

  useEffect(() => {
    if (!selectedDate) return;
    let active = true;
    setSelectedSlot(null);
    setSlots(null);
    void getSlots(doctor.id, selectedDate).then((list) => active && setSlots(list));
    return () => {
      active = false;
    };
  }, [doctor.id, selectedDate]);

  const onSubmit = async (values: FormValues) => {
    if (!selectedDate || !selectedSlot) return;
    setSubmitting(true);
    const appointment = await createAppointment({
      doctorId: doctor.id,
      date: selectedDate,
      slot: selectedSlot,
      patientName: values.patientName,
      phone: values.phone,
      age: values.age,
      gender: values.gender,
      problem: values.problem,
      mode: visitMode,
    });
    setSubmitting(false);
    setCreated(appointment);
  };

  const resetBooking = () => {
    setCreated(null);
    setSelectedSlot(null);
    reset({ phone: '', age: '', gender: '' });
  };
  // --- Success state -------------------------------------------------------
  if (created) {
    return (
      <Card className="border-primary/40">
        <CardContent className="p-6 text-center sm:p-8">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
            <CheckCircle2 aria-hidden className="size-8" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-navy dark:text-foreground">{t('successTitle')}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t('successDesc')}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button type="button" variant="primary" href="/my-appointments">
              {t('viewAppointments')}
            </Button>
            <Button type="button" variant="outline" onClick={resetBooking}>
              {t('bookAnother')}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // --- Login gate ----------------------------------------------------------
  if (user === null) {
    return (
      <Card>
        <CardContent className="p-6 text-center sm:p-8">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Lock aria-hidden className="size-7" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-navy dark:text-foreground">{t('loginRequiredTitle')}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t('loginRequiredDesc')}</p>
          <Button
            type="button"
            variant="primary"
            className="mt-6"
            href={`/login?next=${encodeURIComponent(`/doctors/${doctor.id}`)}`}
          >
            {t('loginCta')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  // --- Booking form --------------------------------------------------------
  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <CalendarCheck aria-hidden className="size-5 text-primary" />
          <h2 className="text-lg font-bold text-navy dark:text-foreground">{t('title')}</h2>
        </div>

        {/* Date picker */}
        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-foreground">{t('chooseDate')}</legend>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-2" role="listbox" aria-label={t('chooseDate')}>
            {dateChips.map((chip) => {
              const selected = chip.iso === selectedDate;
              return (
                <button
                  key={chip.iso}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  disabled={!chip.available}
                  onClick={() => setSelectedDate(chip.iso)}
                  className={cn(
                    'min-w-16 shrink-0 rounded-xl border px-3 py-2 text-center text-sm transition-colors',
                    selected
                      ? 'border-primary bg-primary-soft font-semibold text-primary-strong dark:text-primary'
                      : 'border-border bg-surface text-foreground hover:border-primary',
                    !chip.available && 'cursor-not-allowed opacity-40',
                  )}
                >
                  <span className="block text-xs text-muted">
                    {new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short' }).format(
                      new Date(`${chip.iso}T00:00:00Z`),
                    )}
                  </span>
                  <span className="block font-medium">
                    {formatDigits(new Date(`${chip.iso}T00:00:00Z`).getUTCDate(), locale)}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Slots */}
        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-foreground">{t('chooseSlot')}</legend>
          {slots === null ? (
            <div className="mt-2 h-10 animate-pulse rounded-xl bg-primary-soft/60" aria-hidden />
          ) : slots.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t('noSlots')}</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {slots.map((slot) => {
                const full = slot.booked >= slot.capacity;
                const selected = slot.id === selectedSlot;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={full}
                    aria-pressed={selected}
                    onClick={() => setSelectedSlot(slot.id)}
                    className={cn(
                      'flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors',
                      selected
                        ? 'border-primary bg-primary-soft font-semibold text-primary-strong dark:text-primary'
                        : 'border-border bg-surface text-foreground hover:border-primary',
                      full && 'cursor-not-allowed opacity-40',
                    )}
                  >
                    <Clock aria-hidden className="size-4 text-muted" />
                    <span>
                      {formatDigits(slot.start, locale)}–{formatDigits(slot.end, locale)}
                    </span>
                    {full ? (
                      <Badge variant="neutral">{t('slotFull')}</Badge>
                    ) : (
                      <span className="text-xs text-muted">
                        {t('slotsLeft', { count: formatDigits(slot.capacity - slot.booked, locale) })}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </fieldset>

        {/* Details form */}
        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <p className="text-sm font-medium text-foreground">{t('yourDetails')}</p>

          <Input
            label={t('nameLabel')}
            error={errors.patientName ? t('nameInvalid') : undefined}
            autoComplete="name"
            {...register('patientName')}
          />
          <Input
            label={t('phoneLabel')}
            error={errors.phone ? t('phoneInvalid') : undefined}
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
            maxLength={11}
            {...register('phone')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t('ageLabel')}
              error={errors.age ? t('ageInvalid') : undefined}
              type="number"
              inputMode="numeric"
              min={0}
              max={120}
              {...register('age')}
            />
            <Select
              label={t('genderLabel')}
              options={[
                { value: '', label: '—' },
                { value: 'male', label: t('genderMale') },
                { value: 'female', label: t('genderFemale') },
                { value: 'other', label: t('genderOther') },
              ]}
              {...register('gender')}
            />
          </div>

          <Textarea
            label={t('problemLabel')}
            placeholder={t('problemPlaceholder')}
            error={errors.problem ? t('problemInvalid') : undefined}
            rows={3}
            {...register('problem')}
          />

          {/* Visit mode */}
          <fieldset>
            <legend className="text-sm font-medium text-foreground">{t('modeLabel')}</legend>
            <div className="mt-2 flex flex-wrap gap-4">
              {doctor.mode !== 'online' ? (
                <Radio
                  name="visitMode"
                  label={t('modePhysical')}
                  checked={visitMode === 'physical'}
                  onChange={() => setVisitMode('physical')}
                />
              ) : null}
              {doctor.mode !== 'physical' ? (
                <Radio
                  name="visitMode"
                  label={t('modeOnline')}
                  checked={visitMode === 'online'}
                  onChange={() => setVisitMode('online')}
                />
              ) : null}
            </div>
          </fieldset>

          <p className="text-center text-sm text-muted">
            {t('feeNote', { fee: formatBdt(doctor.fee, locale) })}
          </p>

          <Button
            type="submit"
            variant="cta"
            fullWidth
            loading={submitting}
            disabled={!selectedDate || !selectedSlot || submitting}
          >
            {submitting ? t('submitting') : t('submit')}
          </Button>

          <p className="text-center text-xs text-muted">{t('disclaimer')}</p>
        </form>
      </CardContent>
    </Card>
  );
}
