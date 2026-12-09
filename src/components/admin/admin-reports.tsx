'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, CardContent, Input, SkeletonCards } from '@/components/ui';
import { getAdmin, getAllAppointments, getDoctors } from '@/lib/api';
import { formatDate } from '@/lib/date';
import { formatBdt, formatDigits } from '@/lib/digits';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Appointment, Doctor } from '@/types';

function firstOfMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function AdminReports() {
  const t = useTranslations('admin.reports');
  const tc = useTranslations('admin.common');
  const tStatus = useTranslations('myAppointments');
  const locale = useLocale() as Locale;

  const [role, setRole] = useState<'admin' | 'staff'>('staff');
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(today());
  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  useEffect(() => {
    void getAdmin().then((admin) => setRole(admin?.role ?? 'staff'));
  }, []);

  const load = useCallback(async () => {
    const [appts, docs] = await Promise.all([getAllAppointments(), getDoctors({ pageSize: 100 })]);
    setAppointments(appts);
    setDoctors(docs.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    return (appointments ?? [])
      .filter((a) => a.date >= from && a.date <= to)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.serial - a.serial));
  }, [appointments, from, to]);

  const income = useMemo(
    () =>
      filtered
        .filter((a) => a.status === 'confirmed' || a.status === 'completed')
        .reduce((sum, a) => {
          const doctor = doctors.find((d) => d.id === a.doctorId);
          return sum + (doctor?.fee ?? 0);
        }, 0),
    [filtered, doctors],
  );

  const doctorName = useCallback(
    (id: string) => {
      const doctor = doctors.find((d) => d.id === id);
      return doctor ? pickName(doctor, locale) : id;
    },
    [doctors, locale],
  );

  const statusVariant = (status: Appointment['status']) =>
    status === 'confirmed' ? 'success' : status === 'pending' ? 'warning' : status === 'cancelled' ? 'danger' : 'neutral';

  const exportCsv = () => {
    const header = ['Date', 'Doctor', 'Patient', 'Phone', 'Serial', 'Mode', 'Status', 'Fee'];
    const rows = filtered.map((a) => {
      const doctor = doctors.find((d) => d.id === a.doctorId);
      return [
        a.date,
        doctorName(a.doctorId),
        a.patientName,
        a.phone,
        String(a.serial),
        a.mode,
        a.status,
        String(doctor?.fee ?? 0),
      ];
    });
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
        .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prime-doctors-report-${from}-to-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(tc('savedToast'));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy dark:text-foreground">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>
        </div>
        <Button type="button" variant="primary" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
          <Download aria-hidden className="size-4" />
          {t('export')}
        </Button>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <Input
          label={t('from')}
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="w-44"
        />
        <Input
          label={t('to')}
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="w-44"
        />
        {role === 'admin' ? (
          <Card className="min-w-40">
            <CardContent className="p-4">
              <p className="text-xs text-muted">{t('income')}</p>
              <p className="text-lg font-bold text-primary">{formatBdt(income, locale)}</p>
            </CardContent>
          </Card>
        ) : null}
        <p className="pb-4 text-sm text-muted">
          {t('total')}: {formatDigits(filtered.length, locale)}
        </p>
      </div>

      <Card className="mt-4 overflow-x-auto">
        <CardContent className="p-0">
          {appointments === null ? (
            <div className="p-4">
              <SkeletonCards count={4} />
            </div>
          ) : filtered.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">{t('empty')}</p>
          ) : (
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">{tc('date')}</th>
                  <th className="px-4 py-3 font-medium">{tc('doctor')}</th>
                  <th className="px-4 py-3 font-medium">{tc('patient')}</th>
                  <th className="px-4 py-3 font-medium">{tc('serial')}</th>
                  <th className="px-4 py-3 font-medium">{tc('mode')}</th>
                  <th className="px-4 py-3 font-medium">{tc('status')}</th>
                  {role === 'admin' ? <th className="px-4 py-3 font-medium">{tc('fee')}</th> : null}
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id} className="border-b border-border/60 last:border-0">
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(a.date, locale)}</td>
                    <td className="max-w-40 truncate px-4 py-3">{doctorName(a.doctorId)}</td>
                    <td className="px-4 py-3">{a.patientName}</td>
                    <td className="px-4 py-3">{formatDigits(a.serial, locale)}</td>
                    <td className="px-4 py-3">{a.mode === 'online' ? tc('online') : tc('physical')}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(a.status)}>
                        {tStatus(
                          `status${a.status.charAt(0).toUpperCase()}${a.status.slice(1)}` as 'statusPending',
                        )}
                      </Badge>
                    </td>
                    {role === 'admin' ? (
                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatBdt(doctors.find((d) => d.id === a.doctorId)?.fee ?? 0, locale)}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
