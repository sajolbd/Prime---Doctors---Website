import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import {
  Award,
  Clock,
  Headphones,
  Info,
  Lock,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { getDoctors, getCmsContent, getSpecialities, popularSymptoms } from '@/lib/api';
import { specialityIcon } from '@/lib/icons';
import { formatNumber } from '@/lib/digits';
import { pickName } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui';
import { DoctorCard } from '@/components/doctors/doctor-card';
import { HeroSearch, type SymptomChip } from '@/components/home/hero-search';
import type { Locale } from '@/i18n/config';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('home.title'), description: t('home.description') };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('home');
  const activeLocale = (await getLocale()) as Locale;

  const [specialities, symptoms, doctorsPage, cms] = await Promise.all([
    getSpecialities(),
    popularSymptoms(),
    getDoctors({ pageSize: 6 }),
    getCmsContent(),
  ]);
  const specialityById = new Map(specialities.map((s) => [s.id, s]));

  // CMS overrides — empty values fall back to translation defaults.
  const heroTitle = cms.hero?.[activeLocale === 'bn' ? 'title_bn' : 'title_en']?.trim() || t('hero.title');
  const heroSubtitle =
    cms.hero?.[activeLocale === 'bn' ? 'subtitle_bn' : 'subtitle_en']?.trim() || t('hero.subtitle');
  const bannerText = cms.banner?.[activeLocale === 'bn' ? 'text_bn' : 'text_en']?.trim() ?? '';

  const chips: SymptomChip[] = symptoms.map((s) => ({
    id: s.id,
    label:
      activeLocale === 'bn'
        ? (s.keywords_bn[0] ?? s.keywords_en[0] ?? s.id)
        : (s.keywords_en[0] ?? s.id),
    emergency: s.emergency,
  }));

  const stats = [
    { value: formatNumber(doctorsPage.total, activeLocale), label: t('stats.doctors') },
    { value: formatNumber(specialities.length, activeLocale), label: t('stats.specialities') },
    { value: t('stats.waitingValue'), label: t('stats.waiting') },
    { value: t('stats.ratingValue'), label: t('stats.rating') },
  ];

  return (
    <div>
      {/* Announcement banner (CMS) */}
      {bannerText ? (
        <div className="bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground">
          {bannerText}
        </div>
      ) : null}

      {/* Hero */}
      <section className="border-b border-border bg-primary-soft/50">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
          <h1 className="text-center text-3xl font-bold text-navy dark:text-foreground sm:text-4xl">
            {heroTitle}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-center text-muted">{heroSubtitle}</p>
          <div className="mt-8">
            <HeroSearch chips={chips} />
          </div>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
            <Info aria-hidden className="size-3.5 shrink-0" />
            {t('disclaimer')}
          </p>
        </div>
      </section>

      {/* Stats band */}
      <section className="border-b border-border bg-navy dark:bg-sidebar">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-6 px-4 py-8 sm:py-10 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="text-2xl font-bold text-white dark:text-primary sm:text-3xl">{stat.value}</p>
              <p className="mt-1 text-xs text-white/75 dark:text-muted sm:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Top specialisations */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-center text-2xl font-bold text-navy dark:text-foreground sm:text-3xl">
          {t('specialities.title')}
        </h2>
        <p className="mt-2 text-center text-muted">{t('specialities.subtitle')}</p>
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {specialities.map((speciality) => {
            const Icon = specialityIcon(speciality.icon);
            return (
              <Link
                key={speciality.id}
                href={`/doctors?speciality=${speciality.id}`}
                className="group rounded-2xl border border-border bg-surface p-4 transition-all hover:border-primary hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon aria-hidden className="size-6" />
                </span>
                <h3 className="mt-3 text-sm font-semibold text-navy dark:text-foreground">
                  {pickName(speciality, activeLocale)}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-muted">
                  {activeLocale === 'bn' ? speciality.description_bn : speciality.description_en}
                </p>
              </Link>
            );
          })}
        </div>
        <div className="mt-8 text-center">
          <Link
            href="/doctors"
            className="inline-flex h-11 items-center rounded-xl border border-primary px-5 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t('specialities.viewAll')}
          </Link>
        </div>
      </section>

      {/* Active doctors */}
      <section className="border-y border-border bg-sidebar/60">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-center text-2xl font-bold text-navy dark:text-foreground sm:text-3xl">
            {t('doctors.title')}
          </h2>
          <p className="mt-2 text-center text-muted">{t('doctors.subtitle')}</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {doctorsPage.items.map((doctor) => (
              <DoctorCard
                key={doctor.id}
                doctor={doctor}
                locale={activeLocale}
                speciality={specialityById.get(doctor.specialityId)}
              />
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link
              href="/doctors"
              className="inline-flex h-11 items-center rounded-xl border border-primary px-5 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('doctors.viewAll')}
            </Link>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-center text-2xl font-bold text-navy dark:text-foreground sm:text-3xl">
          {t('how.title')}
        </h2>
        <p className="mt-2 text-center text-muted">{t('how.subtitle')}</p>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {([1, 2, 3] as const).map((step) => (
            <li key={step}>
              <Card className="h-full">
                <CardContent className="p-6">
                  <span
                    aria-hidden
                    className="flex size-10 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground"
                  >
                    {activeLocale === 'bn' ? ['০', '১', '২', '৩'][step] : step}
                  </span>
                  <h3 className="mt-4 font-semibold text-navy dark:text-foreground">
                    {t(`how.step${step}Title`)}
                  </h3>
                  <p className="mt-2 text-sm text-muted">{t(`how.step${step}Desc`)}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Why choose us */}
      <section className="border-t border-border bg-sidebar/60">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-center text-2xl font-bold text-navy dark:text-foreground sm:text-3xl">
            {t('trust.title')}
          </h2>
          <p className="mt-2 text-center text-muted">{t('trust.subtitle')}</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {TRUST_ICONS.map((item, i) => (
              <div key={i} className="flex gap-4 rounded-2xl border border-border bg-surface p-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <item.icon aria-hidden className="size-6" />
                </span>
                <div>
                  <h3 className="font-semibold text-navy dark:text-foreground">
                    {t(`trust.item${i + 1}Title`)}
                  </h3>
                  <p className="mt-1.5 text-sm text-muted">{t(`trust.item${i + 1}Desc`)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

const TRUST_ICONS: { icon: LucideIcon }[] = [
  { icon: ShieldCheck },
  { icon: Clock },
  { icon: Award },
  { icon: Headphones },
  { icon: Lock },
  { icon: Users },
];
