'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Loader2, PhoneCall, Search, Siren } from 'lucide-react';
import { suggestSpeciality } from '@/lib/api';
import { cn } from '@/lib/utils';

export interface SymptomChip {
  id: string;
  label: string;
  emergency?: boolean;
}

export function HeroSearch({ chips }: { chips: SymptomChip[] }) {
  const t = useTranslations('home.hero');
  const locale = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [emergency, setEmergency] = useState(false);

  async function run(text: string) {
    const value = text.trim();
    if (!value || loading) return;
    setLoading(true);
    setEmergency(false);
    try {
      const suggestion = await suggestSpeciality(value);
      if (suggestion.emergency) {
        setEmergency(true);
        return;
      }
      const params = new URLSearchParams();
      if (suggestion.specialityId) params.set('speciality', suggestion.specialityId);
      params.set('q', value);
      params.set('lang', locale);
      router.push(`/doctors?${params.toString()}`);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(query);
  }

  return (
    <div className="w-full">
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <label htmlFor="problem-input" className="sr-only">
          {t('placeholder')}
        </label>
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3 shadow-sm sm:flex-row sm:items-center">
          <textarea
            id="problem-input"
            rows={2}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setEmergency(false);
            }}
            placeholder={t('placeholder')}
            className="w-full flex-1 resize-none bg-transparent px-2 py-2 text-base text-foreground placeholder:text-muted focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || query.trim().length === 0}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-colors hover:bg-primary-strong disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background"
          >
            {loading ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Search aria-hidden className="size-5" />}
            {t('search')}
          </button>
        </div>
      </form>

      {emergency ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-danger/40 bg-danger-soft p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <Siren aria-hidden className="mt-0.5 size-6 shrink-0 text-danger" />
            <div className="flex-1">
              <p className="font-semibold text-danger">{t('emergencyTitle')}</p>
              <p className="mt-1 text-sm text-foreground">{t('emergencyDesc')}</p>
              <a
                href="tel:999"
                className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-danger px-5 font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
              >
                <PhoneCall aria-hidden className="size-4" />
                {t('call999')}
              </a>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">{t('popularLabel')}</span>
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => {
              setQuery(chip.label);
              void run(chip.label);
            }}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              chip.emergency
                ? 'border-danger/40 bg-danger-soft text-danger hover:bg-danger/15'
                : 'border-border bg-surface text-foreground hover:border-primary hover:text-primary',
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>
    </div>
  );
}
