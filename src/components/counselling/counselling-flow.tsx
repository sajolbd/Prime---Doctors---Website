'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info, MessageCircle, PhoneCall, RotateCcw, Siren, Stethoscope } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge, Button, Card, CardContent, Checkbox, Input, Radio, Select, Textarea } from '@/components/ui';
import { getSpecialities, getSymptoms, suggestSpeciality } from '@/lib/api';
import { formatDigits } from '@/lib/digits';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Speciality, SpecialitySuggestion, Symptom } from '@/types';

/** Non-emergency symptoms offered as quick checkboxes on step 4. */
const CHECKBOX_IDS = [
  'fever',
  'headache',
  'stomach-pain',
  'skin-problem',
  'acidity',
  'palpitations',
  'blood-pressure',
  'diabetes',
  'joint-pain',
  'back-pain',
  'ear-pain',
  'dizziness',
];

const TOTAL_STEPS = 4;

const schema = z.object({
  problem: z.string().trim().min(3),
  age: z
    .string()
    .regex(/^\d{1,3}$/)
    .refine((v) => Number(v) <= 120),
  gender: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['male', 'female', 'other'])),
  duration: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.enum(['today', 'few_days', 'weeks', 'month_plus']),
  ),
  severity: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['mild', 'moderate', 'severe'])),
  symptoms: z.array(z.string()),
});

type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;
type View = 'form' | 'emergency' | 'result';

export function CounsellingFlow() {
  const t = useTranslations('counselling');
  const locale = useLocale() as Locale;

  const searchParams = useSearchParams();
  const [view, setView] = useState<View>('form');
  const [step, setStep] = useState(1);
  const [checking, setChecking] = useState(false);
  const [suggestion, setSuggestion] = useState<SpecialitySuggestion | null>(null);

  const [symptomOptions, setSymptomOptions] = useState<Symptom[]>([]);
  const [specialities, setSpecialities] = useState<Speciality[]>([]);

  useEffect(() => {
    let active = true;
    void getSymptoms().then((list) => {
      if (!active) return;
      const ids = new Set(CHECKBOX_IDS);
      setSymptomOptions(list.filter((s) => !s.emergency && ids.has(s.id)));
    });
    void getSpecialities().then((list) => {
      if (active) setSpecialities(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const {
    register,
    trigger,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      problem: searchParams.get('q') ?? '',
      age: '',
      gender: '',
      duration: '',
      severity: '',
      symptoms: [],
    },
  });

  function restart() {
    reset({ problem: '', age: '', gender: '', duration: '', severity: '', symptoms: [] });
    setSuggestion(null);
    setStep(1);
    setView('form');
  }

  async function goNext() {
    if (checking) return;

    if (step === 1) {
      const ok = await trigger(['problem', 'age', 'gender']);
      if (!ok) return;
      setChecking(true);
      try {
        // Emergency keywords stop the flow immediately — before any further steps.
        const early = await suggestSpeciality(getValues('problem'));
        if (early.emergency) {
          setSuggestion(early);
          setView('emergency');
          return;
        }
        setStep(2);
      } finally {
        setChecking(false);
      }
      return;
    }

    if (step === 2) {
      if (await trigger(['duration'])) setStep(3);
      return;
    }
    if (step === 3) {
      if (await trigger(['severity'])) setStep(4);
      return;
    }
    void handleSubmit(onFinish)();
  }

  async function onFinish(values: FormValues) {
    setChecking(true);
    try {
      const symptomText = values.symptoms
        .map((id) => symptomOptions.find((s) => s.id === id)?.keywords_en[0] ?? '')
        .filter(Boolean)
        .join(' ');
      const result = await suggestSpeciality(`${values.problem} ${symptomText}`.trim());
      if (result.emergency) {
        setSuggestion(result);
        setView('emergency');
        return;
      }
      setSuggestion(result);
      setView('result');
    } finally {
      setChecking(false);
    }
  }

  if (view === 'emergency') {
    return (
      <Shell>
        <EmergencyResult onRestart={restart} />
      </Shell>
    );
  }

  if (view === 'result' && suggestion) {
    const matchedSpeciality = suggestion.specialityId
      ? (specialities.find((s) => s.id === suggestion.specialityId) ?? null)
      : null;
    return (
      <Shell>
        <ResultCard
          locale={locale}
          suggestion={suggestion}
          speciality={matchedSpeciality}
          problem={getValues('problem')}
          onRestart={restart}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <Card>
        <CardContent className="p-5 sm:p-6">
          {/* Progress */}
          <div aria-hidden className="flex gap-1.5">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  i <= step ? 'bg-primary' : 'bg-border'
                }`}
              />
            ))}
          </div>
          <p aria-live="polite" className="mt-2.5 text-xs font-medium text-muted">
            {t('progress', { current: formatDigits(step, locale), total: formatDigits(TOTAL_STEPS, locale) })}
            {' · '}
            {t(`step${step}`)}
          </p>

          <div className="mt-6 space-y-5">
            {step === 1 ? (
              <>
                <Textarea
                  label={t('problemLabel')}
                  hint={t('problemHint')}
                  placeholder={t('problemPlaceholder')}
                  rows={3}
                  error={errors.problem ? t('validationProblem') : undefined}
                  {...register('problem')}
                />
                <Input
                  label={t('ageLabel')}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={120}
                  error={errors.age ? t('validationAge') : undefined}
                  {...register('age')}
                />
                <Select
                  label={t('genderLabel')}
                  placeholder={t('genderSelect')}
                  error={errors.gender ? t('validationGender') : undefined}
                  options={[
                    { value: 'male', label: t('genderMale') },
                    { value: 'female', label: t('genderFemale') },
                    { value: 'other', label: t('genderOther') },
                  ]}
                  {...register('gender')}
                />
              </>
            ) : null}

            {step === 2 ? (
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-foreground">{t('durationLabel')}</legend>
                <div className="space-y-2.5 rounded-2xl border border-border bg-surface p-4">
                  {(
                    [
                      ['today', 'durationToday'],
                      ['few_days', 'durationFewDays'],
                      ['weeks', 'durationWeeks'],
                      ['month_plus', 'durationMonthPlus'],
                    ] as const
                  ).map(([value, key]) => (
                    <Radio key={value} value={value} label={t(key)} {...register('duration')} />
                  ))}
                </div>
                {errors.duration ? (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {t('validationDuration')}
                  </p>
                ) : null}
              </fieldset>
            ) : null}

            {step === 3 ? (
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-foreground">{t('severityLabel')}</legend>
                <div className="space-y-2.5 rounded-2xl border border-border bg-surface p-4">
                  {(
                    [
                      ['mild', 'severityMild'],
                      ['moderate', 'severityModerate'],
                      ['severe', 'severitySevere'],
                    ] as const
                  ).map(([value, key]) => (
                    <Radio key={value} value={value} label={t(key)} {...register('severity')} />
                  ))}
                </div>
                {errors.severity ? (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {t('validationSeverity')}
                  </p>
                ) : null}
              </fieldset>
            ) : null}

            {step === 4 ? (
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-foreground">{t('otherLabel')}</legend>
                <p className="text-xs text-muted">{t('otherHint')}</p>
                <div className="grid gap-2.5 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2">
                  {symptomOptions.map((symptom) => (
                    <Checkbox
                      key={symptom.id}
                      value={symptom.id}
                      label={
                        locale === 'bn'
                          ? (symptom.keywords_bn[0] ?? symptom.id)
                          : (symptom.keywords_en[0] ?? symptom.id)
                      }
                      {...register('symptoms')}
                    />
                  ))}
                </div>
              </fieldset>
            ) : null}
          </div>

          <div className="mt-7 flex items-center justify-between gap-3">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={checking}
              >
                {t('back')}
              </Button>
            ) : (
              <span />
            )}
            <Button type="button" onClick={() => void goNext()} loading={checking}>
              {t('next')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const t = useTranslations('counselling');
  const tHome = useTranslations('home');

  return (
    <div>
      <div className="text-center">
        <h1 className="text-2xl font-bold text-navy dark:text-foreground sm:text-3xl">{t('title')}</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-muted">{t('subtitle')}</p>
      </div>
      <div className="mt-8">{children}</div>
      <p className="mx-auto mt-6 flex max-w-lg items-center justify-center gap-1.5 text-center text-xs text-muted">
        <Info aria-hidden className="size-3.5 shrink-0" />
        {tHome('disclaimer')}
      </p>
    </div>
  );
}

function EmergencyResult({ onRestart }: { onRestart: () => void }) {
  const t = useTranslations('counselling');
  const tHome = useTranslations('home');

  return (
    <div>
      {/* Emergency alert comes first — no booking action anywhere above or beside it. */}
      <div role="alert" className="rounded-2xl border border-danger/40 bg-danger-soft p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Siren aria-hidden className="mt-0.5 size-7 shrink-0 text-danger" />
          <div className="flex-1">
            <h2 className="text-lg font-bold text-danger">{tHome('hero.emergencyTitle')}</h2>
            <p className="mt-1.5 text-sm text-foreground">{tHome('hero.emergencyDesc')}</p>
            <a
              href="tel:999"
              className="mt-4 inline-flex h-12 items-center gap-2 rounded-xl bg-danger px-6 font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 ring-offset-background"
            >
              <PhoneCall aria-hidden className="size-4" />
              {tHome('hero.call999')}
            </a>
          </div>
        </div>
      </div>
      <div className="mt-5 text-center">
        <Button type="button" variant="ghost" onClick={onRestart}>
          <RotateCcw aria-hidden className="size-4" />
          {t('startOver')}
        </Button>
      </div>
    </div>
  );
}

function ResultCard({
  locale,
  suggestion,
  speciality,
  problem,
  onRestart,
}: {
  locale: Locale;
  suggestion: SpecialitySuggestion;
  speciality: Speciality | null;
  problem: string;
  onRestart: () => void;
}) {
  const t = useTranslations('counselling');

  const matchedKeywords = [...new Set(suggestion.matchedKeywords)];
  const heading = speciality
    ? t('youShouldSeeSpecialist', { speciality: pickName(speciality, locale) })
    : t('youShouldSeeGp');
  const reason = speciality
    ? locale === 'bn'
      ? speciality.description_bn
      : speciality.description_en
    : t('noMatchDesc');
  const targetHref = speciality
    ? `/doctors?speciality=${speciality.id}&q=${encodeURIComponent(problem.trim())}&from=counselling`
    : '/doctors?speciality=general-medicine&from=counselling';
  const targetLabel = speciality
    ? t('viewDoctors', { speciality: pickName(speciality, locale) })
    : t('viewGp');

  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span
            aria-hidden
            className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary"
          >
            <Stethoscope className="size-6" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">{t('resultTitle')}</p>
            <h2 className="mt-1 text-lg font-bold text-navy dark:text-foreground sm:text-xl">{heading}</h2>
            <p className="mt-2 text-sm text-muted">{reason}</p>
          </div>
        </div>

        {matchedKeywords.length > 0 ? (
          <div className="mt-4">
            <p className="text-xs text-muted">{t('matchedLabel')}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {matchedKeywords.map((keyword) => (
                <Badge key={keyword} variant="primary">
                  {keyword}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-5 rounded-2xl border border-border bg-background p-4">
          <p className="text-sm text-muted">{t('backup')}</p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <Button href={targetHref} variant="primary" fullWidth className="sm:w-auto sm:flex-1">
            {targetLabel}
          </Button>
          {speciality ? (
            <Button href="/doctors?speciality=general-medicine" variant="outline" fullWidth className="sm:w-auto">
              {t('viewGp')}
            </Button>
          ) : null}
        </div>

        <div className="mt-2.5">
          <Button
            href={`/counselling/chat?problem=${encodeURIComponent(problem.trim())}&specialityId=${speciality ? speciality.id : 'general-medicine'}`}
            variant="outline"
            fullWidth
          >
            <MessageCircle aria-hidden className="size-4" />
            {t('chatCta')}
          </Button>
        </div>

        <div className="mt-4 text-center">
          <Button type="button" variant="ghost" size="sm" onClick={onRestart}>
            <RotateCcw aria-hidden className="size-4" />
            {t('startOver')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
