import { BadgeCheck, Clock, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { nextAvailableDate } from '@/lib/api';
import { formatDate, todayISO } from '@/lib/date';
import { formatBdt, formatDigits } from '@/lib/digits';
import { cn, doctorPhoto, pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Doctor, Speciality } from '@/types';

export interface DoctorCardProps {
  doctor: Doctor;
  locale: Locale;
  speciality?: Speciality;
  className?: string;
}

/**
 * Doctor summary card used on the home "Active Doctors" section and the
 * /doctors listing. The whole card links to the doctor profile; server-safe.
 */
export function DoctorCard({ doctor, locale, speciality, className }: DoctorCardProps) {
  const t = useTranslations('doctorCard');
  const tCommon = useTranslations('common');

  const name = pickName(doctor, locale);
  const nextDate = nextAvailableDate(doctor);
  const availableToday = nextDate === todayISO();

  return (
    <Card
      className={cn(
        'group relative flex h-full flex-col transition duration-200 hover:-translate-y-0.5 hover:shadow-md',
        className,
      )}
    >
      <CardContent className="flex flex-1 flex-col p-5">
        <Link
          href={`/doctors/${doctor.id}`}
          aria-label={name}
          className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />

        <div className="flex items-start gap-4">
          <Image
            src={doctorPhoto(doctor)}
            alt=""
            width={56}
            height={56}
            className="size-14 shrink-0 rounded-full object-cover ring-1 ring-border"
          />
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-navy transition-colors group-hover:text-primary-strong dark:text-foreground dark:group-hover:text-primary">
              {name}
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

        <div className="relative z-10 mt-auto flex items-end justify-between gap-3 pt-4">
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
