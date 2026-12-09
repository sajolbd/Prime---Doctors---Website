'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Badge, Button, Card, CardContent, Modal, SkeletonCards } from '@/components/ui';
import { adminConfirmAppointment, adminCancelAppointment, getAllAppointments, getDoctors } from '@/lib/api';
import { formatDate } from '@/lib/date';
import { formatBdt, formatDigits } from '@/lib/digits';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Appointment, Doctor } from '@/types';

const STATUS_VARIANT = {
  pending: 'warning',
  confirmed: 'success',
  completed: 'primary',
  cancelled: 'neutral',
} as const;

type DialogAction = { kind: 'confirm' | 'cancel'; appointment: Appointment } | null;

export function AdminAppointments() {
  const t = useTranslations('admin.appointments');
  const tc = useTranslations('admin.common');
  const tMy = useTranslations('myAppointments');
  const locale = useLocale() as Locale;

  const [items, setItems] = useState<Appointment[] | null>(null);
  const [doctors, setDoctors] = useState<Map<string, Doctor>>(new Map());
  const [dialog, setDialog] = useState<DialogAction>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [list, doctorPage] = await Promise.all([getAllAppointments(), getDoctors({ pageSize: 100 })]);
    setItems(list);
    setDoctors(new Map(doctorPage.items.map((d) => [d.id, d])));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async () => {
    if (!dialog) return;
    setBusy(true);
    const updated =
      dialog.kind === 'confirm'
        ? await adminConfirmAppointment(dialog.appointment.id)
        : await adminCancelAppointment(dialog.appointment.id);
    setBusy(false);
    setDialog(null);
    if (updated) {
      setItems((list) => list?.map((a) => (a.id === updated.id ? updated : a)) ?? null);
      toast.success(dialog.kind === 'confirm' ? tMy('confirmedToast') : tMy('cancelledToast'));
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy dark:text-foreground">{t('title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>

      <div className="mt-6 space-y-3">
        {items === null ? <SkeletonCards count={4} /> : null}

        {items !== null && items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">{tc('empty')}</p>
        ) : null}

        {(items ?? []).map((appointment) => {
          const doctor = doctors.get(appointment.doctorId);
          return (
            <Card key={appointment.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={STATUS_VARIANT[appointment.status]}>
                      {tMy(`status${appointment.status.charAt(0).toUpperCase()}${appointment.status.slice(1)}` as 'statusPending')}
                    </Badge>
                    <span className="text-sm text-foreground">
                      {formatDate(appointment.date, locale)} · {formatDigits(appointment.slot, locale)}
                    </span>
                    <span className="text-xs text-muted">
                      {tc('serial')} {formatDigits(appointment.serial, locale)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-semibold text-navy dark:text-foreground">
                    {doctor ? pickName(doctor, locale) : appointment.doctorId}
                    <span className="font-normal text-muted"> · {appointment.patientName} · {formatDigits(appointment.phone, locale)}</span>
                  </p>
                  <p className="truncate text-xs text-muted">
                    {tc('mode')}: {appointment.mode === 'online' ? tc('online') : tc('physical')}
                    {doctor ? ` · ${tc('fee')} ${formatBdt(doctor.fee, locale)}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {appointment.status === 'pending' ? (
                    <Button type="button" variant="primary" size="sm" onClick={() => setDialog({ kind: 'confirm', appointment })}>
                      {tc('confirm')}
                    </Button>
                  ) : null}
                  {appointment.status === 'pending' || appointment.status === 'confirmed' ? (
                    <Button type="button" variant="outline" size="sm" onClick={() => setDialog({ kind: 'cancel', appointment })}>
                      {tc('cancelAction')}
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog?.kind === 'confirm' ? tc('confirmTitle') : tc('cancelTitle')}
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setDialog(null)}>
              {tc('keep')}
            </Button>
            <Button
              type="button"
              variant={dialog?.kind === 'confirm' ? 'primary' : 'danger'}
              loading={busy}
              onClick={() => void runAction()}
            >
              {tc('yes')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">{dialog?.kind === 'confirm' ? tc('confirmDesc') : tc('cancelDesc')}</p>
      </Modal>
    </div>
  );
}
