import type { Metadata } from 'next';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { getTranslations } from 'next-intl/server';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  GraduationCap,
  Languages,
  MapPin,
  Stethoscope,
  Wallet,
} from 'lucide-react';
import { Badge, Card, CardContent } from '@/components/ui';
import { BookingPanel } from '@/components/doctors/booking-panel';
import { getDoctor, getSpecialities, nextAvailableDate } from '@/lib/api';
import { formatDate, formatTimeRange12, todayISO } from '@/lib/date';
import { formatBdt, formatDigits } from '@/lib/digits';
import { doctorPhoto, pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { WeekDay } from '@/types';

const DAY_ORDER: WeekDay[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  const [doctor, specialities] = await Promise.all([getDoctor(id), getSpecialities()]);
  if (!doctor) return { title: 'PrimeDoctors' };
  const speciality = specialities.find((s) => s.id === doctor.specialityId);
  const name = pickName(doctor, locale);
  return {
    title: `${name} — ${speciality ? pickName(speciality, locale) : ''}`.trim(),
    description: doctor.bio_en,
  };
}

export default async function DoctorDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: localeParam, id } = await params;
  const locale = localeParam as Locale;
  setRequestLocale(locale);

  const [doctor, specialities] = await Promise.all([getDoctor(id), getSpecialities()]);
  if (!doctor) notFound();

  const t = await getTranslations({ locale, namespace: 'profile' });
  const tCard = await getTranslations({ locale, namespace: 'doctorCard' });
  const speciality = specialities.find((s) => s.id === doctor.specialityId);
  const nextDate = nextAvailableDate(doctor);
  const availableToday = nextDate === todayISO();
  const scheduleRows = DAY_ORDER.map((day) => ({
    day,
    rows: doctor.schedule.filter((row) => row.day === day),
  }));

  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 pb-8 lg:pt-16 lg:pb-10">
      <Link
        href="/doctors"
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-primary"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('backToList')}
      </Link>

      {/* Header card */}
      <Card className="mt-4 overflow-hidden">
        <div className="h-20 bg-primary-soft sm:h-24" aria-hidden />
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:-mt-16 sm:flex-row sm:items-end">
            <Image
              src={doctorPhoto(doctor)}
              alt={pickName(doctor, locale)}
              width={128}
              height={128}
              priority
              className="size-28 shrink-0 rounded-2xl object-cover ring-4 ring-surface sm:size-32 dark:ring-surface"
            />
            <div className="min-w-0 flex-1 sm:pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-navy dark:text-foreground">{pickName(doctor, locale)}</h1>
                <Badge variant="primary">
                  <BadgeCheck aria-hidden className="size-3.5" />
                  {t('verified')}
                </Badge>
              </div>

              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted">
                <Stethoscope aria-hidden className="size-4 text-primary" />
                <span className="font-medium text-foreground">{speciality ? pickName(speciality, locale) : ''}</span>
                {speciality ? <span aria-hidden>·</span> : null}
                <span>{t('experience', { years: formatDigits(doctor.experienceYears, locale) })}</span>
              </p>

              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                <MapPin aria-hidden className="size-4" />
                {doctor.area}, {doctor.district}, {doctor.division}
              </p>

              <p
                className={
                  availableToday
                    ? 'mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary-soft px-3 py-1.5 text-sm font-medium text-primary-strong dark:text-primary'
                    : 'mt-3 inline-flex items-center gap-1.5 rounded-lg bg-surface px-3 py-1.5 text-sm text-muted ring-1 ring-border'
                }
              >
                <CalendarClock aria-hidden className="size-4" />
                {availableToday
                  ? tCard('availableToday')
                  : tCard('nextAvailable', { date: formatDate(nextDate, locale) })}
              </p>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-border pt-6 text-sm sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <Wallet aria-hidden className="size-4" />
                {t('fee')}
              </dt>
              <dd className="font-semibold text-foreground">{formatBdt(doctor.fee, locale)}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <BadgeCheck aria-hidden className="size-4" />
                {t('bmdc')}
              </dt>
              <dd className="font-semibold text-foreground">{formatDigits(doctor.bmdcNo, locale)}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <Languages aria-hidden className="size-4" />
                {t('languages')}
              </dt>
              <dd className="font-medium text-foreground">{doctor.languages.join(', ')}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <MapPin aria-hidden className="size-4" />
                {t('chamber')}
              </dt>
              <dd className="font-medium text-foreground">
                {doctor.area}, {doctor.district}, {doctor.division}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* About + schedule */}
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardContent className="p-6">
            <h2 className="text-base font-bold text-navy dark:text-foreground">{t('about')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {locale === 'bn' ? doctor.bio_bn : doctor.bio_en}
            </p>
            <h3 className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <GraduationCap aria-hidden className="size-4 text-primary" />
              {t('degrees')}
            </h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {doctor.degrees.map((degree) => (
                <li key={degree}>
                  <Badge variant="outline">{degree}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-6">
            <h2 className="text-base font-bold text-navy dark:text-foreground">{t('schedule')}</h2>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {scheduleRows.map(({ day, rows }) => (
                  <tr key={day} className="border-b border-border last:border-0">
                    <th scope="row" className="py-2 text-left font-medium text-foreground">
                      {t(`days${day.charAt(0).toUpperCase()}${day.slice(1)}` as 'daysSat')}
                    </th>
                    <td className="py-2 text-right text-muted">
                      {rows.length === 0
                        ? '—'
                        : rows
                            .map((row) => formatTimeRange12(row.start, row.end, locale))
                            .join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      {/* Booking */}
      <div className="mt-6">
        <BookingPanel doctor={doctor} />
      </div>
    </div>
  );
}
