'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { CalendarDays, ClipboardList, Stethoscope, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, Skeleton } from '@/components/ui';
import { getAdmin, getAllAppointments, getDoctors, getSpecialities } from '@/lib/api';
import { todayISO } from '@/lib/date';
import { formatBdt, formatDigits, formatNumber } from '@/lib/digits';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Appointment, Speciality } from '@/types';

interface MonthPoint {
  month: string; // "2026-07"
  label: string;
  income: number;
}

interface SpecialityCount {
  id: string;
  name: string;
  count: number;
}

export function AdminDashboard() {
  const t = useTranslations('admin.dashboard');
  const locale = useLocale() as Locale;
  const { resolvedTheme } = useTheme();

  const [role, setRole] = useState<'admin' | 'staff'>('staff');
  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [specialities, setSpecialities] = useState<Speciality[]>([]);
  const [doctorNames, setDoctorNames] = useState<Map<string, { name: string; specialityId: string; fee: number }>>(new Map());

  useEffect(() => {
    void getAdmin().then((admin) => setRole(admin?.role ?? 'staff'));
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([getAllAppointments(), getDoctors({ pageSize: 100 }), getSpecialities()]).then(
      ([list, doctors, specs]) => {
        if (!active) return;
        setAppointments(list);
        setSpecialities(specs);
        setDoctorNames(
          new Map(doctors.items.map((d) => [d.id, { name: pickName(d, locale), specialityId: d.specialityId, fee: d.fee }])),
        );
      },
    );
    return () => {
      active = false;
    };
  }, [role, locale]);

  const today = todayISO();

  const kpis = useMemo(() => {
    if (!appointments) return null;
    const active = appointments.filter((a) => a.status !== 'cancelled');
    return {
      today: active.filter((a) => a.date === today).length,
      pending: appointments.filter((a) => a.status === 'pending').length,
      confirmed: appointments.filter((a) => a.status === 'confirmed' || a.status === 'completed').length,
      doctors: doctorNames.size,
    };
  }, [appointments, doctorNames, today]);

  const monthly: MonthPoint[] = useMemo(() => {
    if (!appointments || role !== 'admin') return [];
    // Last 6 calendar months, oldest first.
    const now = new Date(`${today}T00:00:00`);
    const months: { key: string; label: string }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setMonth(d.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { month: 'short' }).format(d),
      });
    }
    return months.map(({ key, label }) => {
      const income = appointments
        .filter((a) => (a.status === 'confirmed' || a.status === 'completed') && a.date.startsWith(key))
        .reduce((sum, a) => sum + (doctorNames.get(a.doctorId)?.fee ?? 0), 0);
      return { month: key, label, income };
    });
  }, [appointments, doctorNames, locale, role, today]);

  const topSpecialities: SpecialityCount[] = useMemo(() => {
    if (!appointments) return [];
    const counts = new Map<string, number>();
    for (const a of appointments) {
      if (a.status === 'cancelled') continue;
      const info = doctorNames.get(a.doctorId);
      if (!info) continue;
      counts.set(info.specialityId, (counts.get(info.specialityId) ?? 0) + 1);
    }
    const specName = (id: string) => {
      const spec = specialities.find((s) => s.id === id);
      return spec ? pickName(spec, locale) : id;
    };
    return [...counts.entries()]
      .map(([id, count]) => ({ id, count, name: specName(id) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [appointments, doctorNames, specialities, locale]);

  const barColor = resolvedTheme === 'dark' ? '#2DD4BF' : '#0E9F8E';

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy dark:text-foreground">{t('title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis === null ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          [
            { icon: CalendarDays, label: t('today'), value: kpis.today },
            { icon: ClipboardList, label: t('pending'), value: kpis.pending },
            { icon: Users, label: t('confirmedTotal'), value: kpis.confirmed },
            { icon: Stethoscope, label: t('doctors'), value: kpis.doctors },
          ].map(({ icon: Icon, label, value }) => (
            <Card key={label}>
              <CardContent className="p-4">
                <Icon aria-hidden className="size-5 text-primary" />
                <p className="mt-2 text-2xl font-bold text-navy dark:text-foreground">
                  {formatNumber(value, locale)}
                </p>
                <p className="text-xs text-muted">{label}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardContent className="p-5">
            <h2 className="text-base font-bold text-navy dark:text-foreground">{t('monthlyIncome')}</h2>
            {role !== 'admin' ? (
              <p className="mt-8 text-sm text-muted">{t('incomeOnlyAdmin')}</p>
            ) : monthly.length === 0 ? (
              <Skeleton className="mt-4 h-56" />
            ) : (
              <div className="mt-4 h-64" role="img" aria-label={t('monthlyIncome')}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthly} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#8884" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#888" />
                    <YAxis tick={{ fontSize: 12 }} stroke="#888" width={56} />
                    <Tooltip
                      formatter={(value) => formatBdt(Number(value ?? 0), locale)}
                      cursor={{ fill: '#0e9f8e14' }}
                    />
                    <Bar dataKey="income" fill={barColor} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <h2 className="text-base font-bold text-navy dark:text-foreground">{t('topSpecialities')}</h2>
            {topSpecialities.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{t('noData')}</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {topSpecialities.map((row, index) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-strong dark:text-primary">
                        {formatDigits(index + 1, locale)}
                      </span>
                      <span className="truncate font-medium text-foreground">{row.name}</span>
                    </span>
                    <span className="shrink-0 text-muted">{t('bookings', { count: formatDigits(row.count, locale) })}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
