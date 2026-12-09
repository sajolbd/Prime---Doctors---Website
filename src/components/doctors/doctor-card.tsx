import { BadgeCheck, Clock, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { nextAvailableDate } from '@/lib/api';
import { formatDate, todayISO } from '@/lib/date';
import { formatBdt, formatDigits } from '@/lib/digits';
import { cn, pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Doctor, Speciality } from '@/types';

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

export interface DoctorCardProps {
  doctor: Doctor;
  locale: Locale;
  speciality?: Speciality;
  className?: string;
}

/**
 * Doctor summary card used on the home "Active Doctors" section and the
 * /doctors listing. Server-safe: no state, only links.
 */
export function DoctorCard({ doctor, locale, speciality, className }: DoctorCardProps) {
  const t = useTranslations('doctorCard');
  const tCommon = useTranslations('common');

  const nextDate = nextAvailableDate(doctor);
  const availableToday = nextDate === todayISO();

  return (
    <Card className={cn('flex h-full flex-col', className)}>
      <CardContent className="flex flex-1 flex-col p-5">
        <div className="flex items-start gap-4">
          <span
            aria-hidden
            className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-bold text-primary-strong dark:text-primary"
          >
            {initialsOf(pickName(doctor, locale))}
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-navy dark:text-foreground">
              {pickName(doctor, locale)}
            </h3>
            <p className="mt-0.5 truncate text-xs text-muted">{doctor.degrees.join(' · ')}</p>
            <Badge variant="primary" className="mt-1.5">
              <BadgeCheck aria-hidden className="size-3.5" />
              {t('verified')} {doctor.bmdcNo}
            </Badge>
          </div>
        </div>

        <dl className="mt-4 space-y-1.5 text-sm">
          {speciality ? (
            <div className="flex items-center gap-2">
              <dt className="sr-only">{t('verified')}</dt>
              <dd className="truncate font-medium text-foreground">{pickName(speciality, locale)}</dd>
            </div>
          ) : null}
          <div className="flex items-center gap-2 text-muted">
            <Clock aria-hidden className="size-4 shrink-0" />
            <dd>{t('experience', { years: formatDigits(doctor.experienceYears, locale) })}</dd>
          </div>
          <div className="flex items-center gap-2 text-muted">
            <MapPin aria-hidden className="size-4 shrink-0" />
            <dd className="truncate">
              {doctor.area}, {doctor.district}
            </dd>
          </div>
        </dl>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {doctor.mode !== 'online' ? (
            <Badge variant="outline">{t('modePhysical')}</Badge>
          ) : null}
          {doctor.mode !== 'physical' ? (
            <Badge variant="outline">{t('modeOnline')}</Badge>
          ) : null}
        </div>

        <p className="mt-3 text-sm">
          {availableToday ? (
            <span className="font-medium text-primary-strong dark:text-primary">{t('availableToday')}</span>
          ) : (
            <span className="text-muted">{t('nextAvailable', { date: formatDate(nextDate, locale) })}</span>
          )}
        </p>

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div>
            <p className="text-xs text-muted">{t('fee')}</p>
            <p className="text-lg font-bold text-navy dark:text-foreground">
              {formatBdt(doctor.fee, locale)}
            </p>
          </div>
          <Button href={`/doctors/${doctor.id}`} variant="cta" size="sm">
            {tCommon('bookAppointment')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
