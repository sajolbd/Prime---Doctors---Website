'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Lock,
  MoonStar,
  Sun,
  Sunrise,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Select,
  Textarea,
} from '@/components/ui';
import { BookingCalendar } from '@/components/doctors/booking-calendar';
import { createAppointment, getCurrentUser, getSlots } from '@/lib/api';
import { addDaysISO, formatDate, formatSlotLabel, formatTimeRange12, todayISO, weekdayOf } from '@/lib/date';
import { formatBdt, formatDigits } from '@/lib/digits';
import { cn } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Appointment, Doctor, Slot } from '@/types';

const PHONE_RE = /^01\d{9}$/;
const DAYS_AHEAD = 60;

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

type SlotPeriod = 'morning' | 'afternoon' | 'evening';

const PERIOD_ICON: Record<SlotPeriod, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: MoonStar,
};

function periodOf(slot: Slot): SlotPeriod {
  const hour = Number(slot.start.slice(0, 2));
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

const PERIOD_ORDER: SlotPeriod[] = ['morning', 'afternoon', 'evening'];

export function BookingPanel({ doctor }: { doctor: Doctor }) {
  const t = useTranslations('booking');
  const locale = useLocale() as Locale;

  const [user, setUser] = useState<{ phone: string } | null | undefined>(undefined);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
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

  const scheduleDays = useMemo(
    () => new Set(doctor.schedule.map((row) => row.day)),
    [doctor.schedule],
  );

  // First bookable day for this doctor, scanning forward from today.
  const firstAvailable = useMemo(() => {
    const start = todayISO();
    for (let i = 0; i < DAYS_AHEAD; i += 1) {
      const iso = addDaysISO(start, i);
      if (scheduleDays.has(weekdayOf(iso))) return iso;
    }
    return null;
  }, [scheduleDays]);

  // Default the date to the doctor's first available day.
  useEffect(() => {
    if (selectedDate === null && firstAvailable) setSelectedDate(firstAvailable);
  }, [firstAvailable, selectedDate]);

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
    try {
      const appointment = await createAppointment({
        doctorId: doctor.id,
        date: selectedDate,
        slot: selectedSlot,
        patientName: values.patientName,
        phone: values.phone,
        age: values.age,
        gender: values.gender,
        problem: values.problem,
        mode: 'physical',
      });
      setCreated(appointment);
    } catch {
      toast.error(t('bookingFailed'));
    } finally {
      setSubmitting(false);
    }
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

        {/* Calendar + time slots */}
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">{t('chooseDate')}</legend>
            <div className="mt-2">
              <BookingCalendar
                selectedDate={selectedDate}
                onSelect={setSelectedDate}
                availableWeekdays={scheduleDays}
                horizonDays={DAYS_AHEAD}
              />
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-foreground">{t('chooseSlot')}</legend>
            {slots === null ? (
              <div className="mt-2 h-40 animate-pulse rounded-2xl bg-primary-soft/60" aria-hidden />
            ) : slots.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{t('noSlots')}</p>
            ) : (
              <div className="mt-2 space-y-4">
                {PERIOD_ORDER.map((period) => {
                  const group = slots.filter((slot) => periodOf(slot) === period);
                  if (group.length === 0) return null;
                  const Icon = PERIOD_ICON[period];
                  return (
                    <div key={period}>
                      <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted">
                        <Icon aria-hidden className="size-3.5 text-primary" />
                        {t(`period${period.charAt(0).toUpperCase()}${period.slice(1)}` as 'periodMorning')}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {group.map((slot) => {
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
                              <span>{formatTimeRange12(slot.start, slot.end, locale)}</span>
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
                    </div>
                  );
                })}
              </div>
            )}

            {/* Selected visit summary */}
            {selectedDate && selectedSlot ? (
              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-primary-soft px-3 py-2 text-sm font-medium text-primary-strong dark:text-primary">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarCheck aria-hidden className="size-4" />
                  {formatDate(selectedDate, locale)}
                </span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock aria-hidden className="size-4" />
                  {formatSlotLabel(selectedSlot, locale)}
                </span>
              </p>
            ) : null}
          </fieldset>
        </div>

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
