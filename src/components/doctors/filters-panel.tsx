'use client';

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, Input, Radio, Select } from '@/components/ui';
import { formatBdt } from '@/lib/digits';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { LocationNode, Speciality } from '@/types';

export interface FiltersPanelProps {
  params: URLSearchParams;
  /** Set a filter param; null or '' removes it. */
  onChange: (key: string, value: string | null) => void;
  onClearAll: () => void;
  specialities: Speciality[];
  locations: LocationNode[];
  feeBounds: { min: number; max: number };
  specSearch: string;
  onSpecSearch: (value: string) => void;
  locale: Locale;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-border pb-5 last:border-none last:pb-0">
      <h3 className="text-sm font-semibold text-navy dark:text-foreground">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function RadioRow({
  name,
  value,
  currentValue,
  label,
  onChange,
}: {
  name: string;
  value: string;
  currentValue: string;
  label: string;
  onChange: (value: string | null) => void;
}) {
  return (
    <Radio
      name={name}
      value={value}
      checked={currentValue === value}
      onChange={() => onChange(value)}
      label={label}
    />
  );
}

/**
 * All doctor filters. URL is the source of truth — every control writes a
 * query param, so filters survive reloads and are shareable.
 */
export function FiltersPanel({
  params,
  onChange,
  onClearAll,
  specialities,
  locations,
  feeBounds,
  specSearch,
  onSpecSearch,
  locale,
}: FiltersPanelProps) {
  const t = useTranslations('doctors');

  const speciality = params.get('speciality') ?? '';
  const mode = params.get('mode') ?? '';
  const division = params.get('division') ?? '';
  const district = params.get('district') ?? '';
  const area = params.get('area') ?? '';
  const maxFeeParam = params.get('maxFee');
  const gender = params.get('gender') ?? '';
  const language = params.get('language') ?? '';
  const availability = params.get('availability') ?? '';
  const experience = params.get('experience') ?? '';

  const divisionNode = locations.find((l) => l.division === division);
  const districtNode = divisionNode?.districts.find((d) => d.district === district);
  const query = specSearch.trim().toLowerCase();
  const visibleSpecialities = query
    ? specialities.filter(
        (s) =>
          s.name_en.toLowerCase().includes(query) ||
          s.name_bn.toLowerCase().includes(query),
      )
    : specialities;

  const feeStep = 50;
  // Slider sits at the data maximum when "any fee" is active.
  const sliderValue = maxFeeParam ? Number(maxFeeParam) : feeBounds.max;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-navy dark:text-foreground">{t('filters')}</h2>
        <Button type="button" variant="ghost" size="sm" onClick={onClearAll}>
          {t('clearAll')}
        </Button>
      </div>

      <Section title={t('filterSpeciality')}>
        <Input
          type="search"
          value={specSearch}
          onChange={(e) => onSpecSearch(e.target.value)}
          placeholder={t('searchSpeciality')}
          leftIcon={<Search aria-hidden className="size-4" />}
        />
        <div className="mt-3 max-h-56 space-y-2.5 overflow-y-auto pr-1">
          <Radio
            name="speciality"
            value=""
            checked={speciality === ''}
            onChange={() => onChange('speciality', null)}
            label={t('specAny')}
          />
          {visibleSpecialities.map((s) => (
            <Radio
              key={s.id}
              name="speciality"
              value={s.id}
              checked={speciality === s.id}
              onChange={() => onChange('speciality', s.id)}
              label={pickName(s, locale)}
            />
          ))}
        </div>
      </Section>

      <Section title={t('filterMode')}>
        <div className="space-y-2.5">
          <RadioRow
            name="mode"
            value=""
            currentValue={mode}
            label={t('modeAny')}
            onChange={(v) => onChange('mode', v)}
          />
          <RadioRow
            name="mode"
            value="physical"
            currentValue={mode}
            label={t('modePhysical')}
            onChange={(v) => onChange('mode', v)}
          />
          <RadioRow
            name="mode"
            value="online"
            currentValue={mode}
            label={t('modeOnline')}
            onChange={(v) => onChange('mode', v)}
          />
        </div>
      </Section>

      <Section title={t('filterLocation')}>
        <div className="space-y-3">
          <Select
            aria-label={t('filterLocation')}
            placeholder={t('divisionAny')}
            value={division}
            onChange={(e) => {
              // Cascading: division change invalidates district and area.
              onChange('division', e.target.value || null);
              onChange('district', null);
              onChange('area', null);
            }}
            options={(locations ?? []).map((l) => ({ value: l.division, label: l.division }))}
          />
          <Select
            aria-label={t('districtAny')}
            placeholder={t('districtAny')}
            value={district}
            disabled={!division}
            onChange={(e) => {
              onChange('district', e.target.value || null);
              onChange('area', null);
            }}
            options={(divisionNode?.districts ?? []).map((d) => ({ value: d.district, label: d.district }))}
          />
          <Select
            aria-label={t('areaAny')}
            placeholder={t('areaAny')}
            value={area}
            disabled={!district}
            onChange={(e) => onChange('area', e.target.value || null)}
            options={(districtNode?.areas ?? []).map((a) => ({ value: a, label: a }))}
          />
        </div>
      </Section>

      <Section title={t('filterFee')}>
        <input
          type="range"
          min={feeBounds.min}
          max={feeBounds.max}
          step={feeStep}
          value={sliderValue}
          aria-label={t('filterFee')}
          onChange={(e) => {
            const next = Number(e.target.value);
            // At the top of the range the filter is off (any fee).
            onChange('maxFee', next >= feeBounds.max ? null : String(next));
          }}
          className="w-full accent-primary"
        />
        <p className="mt-1 text-sm text-muted">
          {maxFeeParam ? t('feeUpTo', { amount: formatBdt(Number(maxFeeParam), locale) }) : t('feeUpTo', { amount: formatBdt(feeBounds.max, locale) })}
        </p>
      </Section>

      <Section title={t('filterGender')}>
        <div className="space-y-2.5">
          <RadioRow name="gender" value="" currentValue={gender} label={t('genderAny')} onChange={(v) => onChange('gender', v)} />
          <RadioRow name="gender" value="male" currentValue={gender} label={t('genderMale')} onChange={(v) => onChange('gender', v)} />
          <RadioRow name="gender" value="female" currentValue={gender} label={t('genderFemale')} onChange={(v) => onChange('gender', v)} />
        </div>
      </Section>

      <Section title={t('filterLanguage')}>
        <div className="space-y-2.5">
          <RadioRow name="language" value="" currentValue={language} label={t('langAny')} onChange={(v) => onChange('language', v)} />
          <RadioRow name="language" value="bn" currentValue={language} label={t('langBn')} onChange={(v) => onChange('language', v)} />
          <RadioRow name="language" value="en" currentValue={language} label={t('langEn')} onChange={(v) => onChange('language', v)} />
        </div>
      </Section>

      <Section title={t('filterAvailability')}>
        <div className="space-y-2.5">
          <RadioRow name="availability" value="" currentValue={availability} label={t('availAny')} onChange={(v) => onChange('availability', v)} />
          <RadioRow name="availability" value="today" currentValue={availability} label={t('availToday')} onChange={(v) => onChange('availability', v)} />
          <RadioRow name="availability" value="tomorrow" currentValue={availability} label={t('availTomorrow')} onChange={(v) => onChange('availability', v)} />
          <RadioRow name="availability" value="this_week" currentValue={availability} label={t('availWeek')} onChange={(v) => onChange('availability', v)} />
        </div>
      </Section>

      <Section title={t('filterExperience')}>
        <div className="space-y-2.5">
          <RadioRow name="experience" value="" currentValue={experience} label={t('expAny')} onChange={(v) => onChange('experience', v)} />
          <RadioRow name="experience" value="5" currentValue={experience} label={t('exp5')} onChange={(v) => onChange('experience', v)} />
          <RadioRow name="experience" value="10" currentValue={experience} label={t('exp10')} onChange={(v) => onChange('experience', v)} />
          <RadioRow name="experience" value="15" currentValue={experience} label={t('exp15')} onChange={(v) => onChange('experience', v)} />
        </div>
      </Section>
    </div>
  );
}
