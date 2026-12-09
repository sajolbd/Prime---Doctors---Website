'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarDays, CircleAlert, MapPin, SearchX, Video } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Modal,
  SkeletonCards,
} from '@/components/ui';
import { cancelAppointment, confirmAppointment, getDoctors, getCurrentUser, getMyAppointments } from '@/lib/api';
import { formatDate } from '@/lib/date';
import { formatDigits } from '@/lib/digits';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Appointment, AppointmentStatus, Doctor } from '@/types';

const STATUS_VARIANT: Record<AppointmentStatus, 'warning' | 'success' | 'primary' | 'neutral'> = {
  pending: 'warning',
  confirmed: 'success',
  completed: 'primary',
  cancelled: 'neutral',
};

const STATUS_ORDER: AppointmentStatus[] = ['pending', 'confirmed', 'completed', 'cancelled'];

/** "17:00-21:00" -> locale digits ("১৭:০০-২১:০০" in bn). */
function slotLabel(slot: string, locale: Locale): string {
  return formatDigits(slot, locale);
}

export function MyAppointmentsView() {
  const t = useTranslations('myAppointments');
  const tCommon = useTranslations('common');
  const locale = useLocale() as Locale;
  const router = useRouter();

  const [authChecked, setAuthChecked] = useState(false);
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [doctors, setDoctors] = useState<Map<string, Doctor>>(new Map());
  const [failed, setFailed] = useState(false);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [list, doctorPage] = await Promise.all([getMyAppointments(), getDoctors({ pageSize: 100 })]);
      setItems(list);
      setDoctors(new Map(doctorPage.items.map((d) => [d.id, d])));
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // Login gate: logged-out visitors are sent to login and come back after.
    let active = true;
    void getCurrentUser().then((user) => {
      if (!active) return;
      if (!user) {
        router.replace('/login?next=/my-appointments');
        return;
      }
      setAuthChecked(true);
      void load();
    });
    return () => {
      active = false;
    };
  }, [router, load]);

  const sorted = useMemo(() => {
    if (!items) return [];
    return [...items].sort((a, b) => {
      const rank = STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
      if (rank !== 0) return rank;
      return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
    });
  }, [items]);

  const onCancel = async () => {
    if (!cancelling) return;
    setBusyId(cancelling.id);
    const updated = await cancelAppointment(cancelling.id);
    setBusyId(null);
    setCancelling(null);
    if (updated) {
      setItems((list) => list?.map((a) => (a.id === updated.id ? updated : a)) ?? null);
      toast.success(t('cancelledToast'));
    }
  };

  const onDemoConfirm = async (appointment: Appointment) => {
    setBusyId(appointment.id);
    const updated = await confirmAppointment(appointment.id);
    setBusyId(null);
    if (updated) {
      setItems((list) => list?.map((a) => (a.id === updated.id ? updated : a)) ?? null);
      toast.success(t('confirmedToast'));
    }
  };

  if (!authChecked) {
    // Brief skeleton while the login check (or redirect) runs.
    return (
      <div className="mx-auto max-w-3xl px-4 pt-12 pb-8 lg:pt-16 lg:pb-10">
        <SkeletonCards count={3} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 pb-8 lg:pt-16 lg:pb-10">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-navy dark:text-foreground sm:text-3xl">{t('title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('subtitle')}</p>
      </div>

      <div className="mt-8 space-y-4">
        {items === null && !failed ? <SkeletonCards count={3} /> : null}

        {failed ? (
          <EmptyState
            icon={<CircleAlert className="size-7" />}
            title={tCommon('error')}
            action={
              <Button type="button" variant="outline" onClick={() => void load()}>
                {tCommon('retry')}
              </Button>
            }
          />
        ) : null}

        {items !== null && sorted.length === 0 ? (
          <EmptyState
            icon={<SearchX className="size-7" />}
            title={t('emptyTitle')}
            description={t('emptyDesc')}
            action={
              <Button type="button" variant="primary" href="/doctors">
                {t('browseDoctors')}
              </Button>
            }
          />
        ) : null}

        {sorted.map((appointment) => {
          const doctor = doctors.get(appointment.doctorId);
          return (
            <Card key={appointment.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={STATUS_VARIANT[appointment.status]}>
                      {t(`status${appointment.status.charAt(0).toUpperCase()}${appointment.status.slice(1)}` as 'statusPending')}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-sm text-foreground">
                      <CalendarDays aria-hidden className="size-4 text-muted" />
                      {formatDate(appointment.date, locale)} · {slotLabel(appointment.slot, locale)}
                    </span>
                  </div>

                  <p className="mt-2 font-semibold text-navy dark:text-foreground">
                    {doctor ? pickName(doctor, locale) : appointment.doctorId}
                  </p>

                  <p className="mt-1 flex items-start gap-1 text-sm text-muted">
                    {appointment.mode === 'online' ? (
                      <>
                        <Video aria-hidden className="mt-0.5 size-4 shrink-0" />
                        {t('onlineVisit')}
                      </>
                    ) : (
                      <>
                        <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
                        {doctor ? `${doctor.area}, ${doctor.district}, ${doctor.division}` : ''}
                      </>
                    )}
                  </p>

                  {appointment.status === 'pending' ? (
                    <p className="mt-2 text-sm text-muted">{t('pendingNote')}</p>
                  ) : null}
                </div>

                <div className="flex flex-row items-center justify-between gap-3 border-t border-border pt-4 sm:flex-col sm:items-end sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                  {appointment.status === 'confirmed' || appointment.status === 'completed' ? (
                    <div className="text-right">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted">{t('serialLabel')}</p>
                      <p
                        aria-label={t('serialLabel')}
                        className="text-4xl font-extrabold leading-none text-primary-strong dark:text-primary"
                      >
                        {formatDigits(appointment.serial, locale)}
                      </p>
                    </div>
                  ) : appointment.status === 'pending' ? (
                    <p className="max-w-44 text-right text-xs text-muted">{t('serialNote')}</p>
                  ) : null}

                  {appointment.status === 'pending' ? (
                    <div className="flex flex-col items-stretch gap-1 sm:items-end">
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        loading={busyId === appointment.id}
                        onClick={() => setCancelling(appointment)}
                      >
                        {t('cancel')}
                      </Button>
                      <button
                        type="button"
                        disabled={busyId === appointment.id}
                        className="text-xs text-muted underline decoration-dotted underline-offset-2 transition-colors hover:text-foreground disabled:opacity-50"
                        onClick={() => void onDemoConfirm(appointment)}
                      >
                        {t('demoConfirm')}
                      </button>
                    </div>
                  ) : appointment.status === 'confirmed' ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={busyId === appointment.id}
                      onClick={() => setCancelling(appointment)}
                    >
                      {t('cancel')}
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {sorted.length > 0 ? (
          <p className="pb-2 text-center text-xs text-muted">{t('demoHint')}</p>
        ) : null}
      </div>

      <Modal
        open={cancelling !== null}
        onClose={() => setCancelling(null)}
        title={t('cancelTitle')}
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setCancelling(null)}>
              {t('keep')}
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={busyId !== null}
              onClick={() => void onCancel()}
            >
              {t('confirmCancel')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">{t('cancelDesc')}</p>
      </Modal>
    </div>
  );
}
