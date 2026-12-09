'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Info, ListFilter, RotateCcw, SearchX } from 'lucide-react';
import { Button, Drawer, EmptyState, Pagination, Select, SkeletonCards } from '@/components/ui';
import { DoctorCard } from '@/components/doctors/doctor-card';
import { FiltersPanel } from '@/components/doctors/filters-panel';
import { getDoctors, getFeeBounds, getLocations, getSpecialities } from '@/lib/api';
import { formatNumber } from '@/lib/digits';
import type { Locale } from '@/i18n/config';
import type { DoctorFilters, FeeBounds, LocationNode, PagedDoctors, Speciality } from '@/types';

const PAGE_SIZE = 6;

function buildFilters(sp: URLSearchParams): DoctorFilters {
  const num = (key: string): number | undefined => {
    const raw = sp.get(key);
    if (raw === null || raw === '') return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  };
  return {
    specialityId: sp.get('speciality') || undefined,
    mode: (sp.get('mode') as DoctorFilters['mode']) || undefined,
    division: sp.get('division') || undefined,
    district: sp.get('district') || undefined,
    area: sp.get('area') || undefined,
    maxFee: num('maxFee'),
    gender: (sp.get('gender') as DoctorFilters['gender']) || undefined,
    language: sp.get('language') || undefined,
    availability: (sp.get('availability') as DoctorFilters['availability']) || undefined,
    minExperience: num('experience'),
    sort: (sp.get('sort') as DoctorFilters['sort']) || 'best_match',
    page: num('page') || 1,
    pageSize: PAGE_SIZE,
  };
}

/**
 * Doctors listing with URL-driven filters. The query string is the single
 * source of truth: every filter change rewrites the URL, and every URL
 * change re-queries the (mock) API.
 */
export function DoctorsExplorer() {
  const t = useTranslations('doctors');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = useLocale() as Locale;

  const [results, setResults] = useState<PagedDoctors | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [specialities, setSpecialities] = useState<Speciality[]>([]);
  const [locations, setLocations] = useState<LocationNode[]>([]);
  const [feeBounds, setFeeBounds] = useState<FeeBounds>({ min: 0, max: 5000 });
  const [specSearch, setSpecSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const requestSeq = useRef(0);
  const [reloadTick, setReloadTick] = useState(0);
  const serialized = searchParams.toString();

  useEffect(() => {
    let active = true;
    void getSpecialities().then((list) => active && setSpecialities(list));
    void getLocations().then((list) => active && setLocations(list));
    void getFeeBounds().then((bounds) => active && setFeeBounds(bounds));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    setLoading(true);
    setFailed(false);
    getDoctors(buildFilters(new URLSearchParams(serialized)))
      .then((page) => {
        if (requestSeq.current === seq) setResults(page);
      })
      .catch(() => {
        if (requestSeq.current === seq) setFailed(true);
      })
      .finally(() => {
        if (requestSeq.current === seq) setLoading(false);
      });
  }, [serialized, reloadTick]);

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(searchParams.toString());
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
      if (key !== 'page' && key !== 'sort') next.delete('page');
      if (next.toString() === searchParams.toString()) return;
      router.replace(`/doctors?${next.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const clearAll = useCallback(() => {
    router.replace('/doctors', { scroll: false });
  }, [router]);

  const changePage = useCallback(
    (page: number) => {
      const next = new URLSearchParams(searchParams.toString());
      if (page <= 1) next.delete('page');
      else next.set('page', String(page));
      router.replace(`/doctors?${next.toString()}`, { scroll: false });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [router, searchParams],
  );

  const fromCounselling = searchParams.get('from') === 'counselling';
  const bannerSpecialityId = searchParams.get('speciality');
  const bannerProblem = searchParams.get('q');
  const bannerSpeciality = bannerSpecialityId
    ? (specialities.find((s) => s.id === bannerSpecialityId) ?? null)
    : null;
  const sort = searchParams.get('sort') || 'best_match';

  const panel = (
    <FiltersPanel
      params={searchParams}
      onChange={setParam}
      onClearAll={clearAll}
      specialities={specialities}
      locations={locations}
      feeBounds={feeBounds}
      specSearch={specSearch}
      onSpecSearch={setSpecSearch}
      locale={locale}
    />
  );

  return (
    <div>
      <div className="text-center lg:text-left">
        <h1 className="text-2xl font-bold text-navy dark:text-foreground sm:text-3xl">{t('title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('subtitle')}</p>
      </div>

      <div className="mt-8 flex flex-col gap-8 lg:flex-row">
        {/* Desktop sticky sidebar */}
        <aside className="hidden w-72 shrink-0 lg:block" aria-label={t('filters')}>
          <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-5">
            {panel}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm font-medium text-foreground">
              {results ? t('resultsFound', { count: formatNumber(results.total, locale) }) : ''}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="lg:hidden"
                onClick={() => setDrawerOpen(true)}
              >
                <ListFilter aria-hidden className="size-4" />
                {t('filters')}
              </Button>
              <Select
                aria-label={t('sortLabel')}
                className="w-44"
                value={sort}
                onChange={(e) => setParam('sort', e.target.value === 'best_match' ? null : e.target.value)}
                options={[
                  { value: 'best_match', label: t('sortBestMatch') },
                  { value: 'lowest_fee', label: t('sortLowestFee') },
                  { value: 'earliest', label: t('sortEarliest') },
                ]}
              />
            </div>
          </div>

          {/* Counselling banner */}
          {fromCounselling && bannerSpeciality ? (
            <div className="mt-4 rounded-2xl border border-primary/30 bg-primary-soft p-4">
              <div className="flex items-start gap-3">
                <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-primary-strong dark:text-primary" />
                <div>
                  <p className="text-sm font-medium text-navy dark:text-foreground">
                    {t('banner', { speciality: locale === 'bn' ? bannerSpeciality.name_bn : bannerSpeciality.name_en })}
                  </p>
                  {bannerProblem ? (
                    <p className="mt-1 text-xs text-muted">
                      {t('bannerProblem', { text: bannerProblem })}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* Results */}
          <div className="mt-5">
            {loading ? (
              <SkeletonCards count={PAGE_SIZE} />
            ) : failed ? (
              <EmptyState
                icon={<SearchX className="size-7" />}
                title={tCommon('error')}
                description={tCommon('backHome')}
                action={
                  <Button type="button" variant="outline" onClick={() => setReloadTick((tick) => tick + 1)}>
                    <RotateCcw aria-hidden className="size-4" />
                    {tCommon('retry')}
                  </Button>
                }
              />
            ) : results && results.items.length === 0 ? (
              <EmptyState
                icon={<SearchX className="size-7" />}
                title={t('emptyTitle')}
                description={t('emptyDesc')}
                action={
                  <Button type="button" variant="outline" onClick={clearAll}>
                    {t('clearAll')}
                  </Button>
                }
              />
            ) : results ? (
              <>
                <div className="grid gap-5 md:grid-cols-2">
                  {results.items.map((doctor) => (
                    <DoctorCard
                      key={doctor.id}
                      doctor={doctor}
                      locale={locale}
                      speciality={specialities.find((s) => s.id === doctor.specialityId)}
                    />
                  ))}
                </div>
                <Pagination
                  className="mt-8"
                  page={results.page}
                  totalPages={results.totalPages}
                  onChange={changePage}
                />
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Mobile filters drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={t('filters')}
        footer={
          <Button type="button" variant="primary" fullWidth onClick={() => setDrawerOpen(false)}>
            {t('showResults')}
          </Button>
        }
      >
        {panel}
      </Drawer>
    </div>
  );
}
