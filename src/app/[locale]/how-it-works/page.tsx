import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Headphones,
  HeartHandshake,
  MessageSquareText,
  PenLine,
  ShieldCheck,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('howItWorks.title'), description: t('howItWorks.description') };
}

interface Step {
  icon: LucideIcon;
  titleKey: 'step1Title' | 'step2Title' | 'step3Title' | 'step4Title';
  descKey: 'step1Desc' | 'step2Desc' | 'step3Desc' | 'step4Desc';
  linkKey: 'step1Link' | 'step2Link' | 'step3Link' | 'step4Link';
  href: string;
}

const STEPS: Step[] = [
  { icon: PenLine, titleKey: 'step1Title', descKey: 'step1Desc', linkKey: 'step1Link', href: '/counselling' },
  { icon: Stethoscope, titleKey: 'step2Title', descKey: 'step2Desc', linkKey: 'step2Link', href: '/doctors' },
  { icon: CalendarCheck, titleKey: 'step3Title', descKey: 'step3Desc', linkKey: 'step3Link', href: '/doctors' },
  { icon: MessageSquareText, titleKey: 'step4Title', descKey: 'step4Desc', linkKey: 'step4Link', href: '/my-appointments' },
];

interface Trust {
  icon: LucideIcon;
  titleKey: 'trust1Title' | 'trust2Title' | 'trust3Title' | 'trust4Title';
  descKey: 'trust1Desc' | 'trust2Desc' | 'trust3Desc' | 'trust4Desc';
}

const TRUSTS: Trust[] = [
  { icon: ShieldCheck, titleKey: 'trust1Title', descKey: 'trust1Desc' },
  { icon: BadgeCheck, titleKey: 'trust2Title', descKey: 'trust2Desc' },
  { icon: HeartHandshake, titleKey: 'trust3Title', descKey: 'trust3Desc' },
  { icon: Headphones, titleKey: 'trust4Title', descKey: 'trust4Desc' },
];

export default async function HowItWorksPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'howItWorks' });

  return (
    <div className="mx-auto max-w-4xl px-4 pt-14 pb-10 sm:pt-20 sm:pb-14">
      {/* Header */}
      <header className="text-center">
        <h1 className="text-3xl font-bold text-navy dark:text-foreground sm:text-4xl">{t('title')}</h1>
        <p className="mx-auto mt-3 max-w-xl text-muted">{t('subtitle')}</p>
      </header>

      {/* Steps timeline */}
      <ol className="mt-12 space-y-6">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.titleKey} className="relative">
              <Card>
                <CardContent className="flex gap-4 p-5 sm:gap-6">
                  <div className="flex flex-col items-center">
                    <span
                      aria-hidden
                      className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground"
                    >
                      {index + 1}
                    </span>
                    {index < STEPS.length - 1 ? (
                      <span aria-hidden className="mt-2 w-px flex-1 bg-border" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-navy dark:text-foreground">
                      <Icon aria-hidden className="size-5 shrink-0 text-primary" />
                      {t(step.titleKey)}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{t(step.descKey)}</p>
                    <Link
                      href={step.href}
                      className="mt-3 inline-flex items-center gap-1 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {t(step.linkKey)}
                      <ArrowRight aria-hidden className="size-4" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ol>

      {/* Trust strip */}
      <section aria-labelledby="trust-heading" className="mt-14">
        <h2 id="trust-heading" className="text-center text-2xl font-bold text-navy dark:text-foreground">
          {t('trustTitle')}
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {TRUSTS.map((trust) => {
            const Icon = trust.icon;
            return (
              <Card key={trust.titleKey}>
                <CardContent className="flex gap-3 p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-navy dark:text-foreground">{t(trust.titleKey)}</h3>
                    <p className="mt-1 text-sm text-muted">{t(trust.descKey)}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Counselling callout */}
      <Card className="mt-10 border-primary/30 bg-primary-soft/40">
        <CardContent className="p-6 text-center">
          <h2 className="text-xl font-bold text-navy dark:text-foreground">{t('counselTitle')}</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-muted">{t('counselDesc')}</p>
          <Button variant="primary" href="/counselling" className="mt-4">
            {t('counselCta')}
            <ArrowRight aria-hidden className="size-4" />
          </Button>
        </CardContent>
      </Card>

      {/* Final CTA band */}
      <section className="mt-10 rounded-3xl bg-navy px-6 py-10 text-center dark:bg-sidebar">
        <h2 className="text-2xl font-bold text-white dark:text-foreground">{t('ctaTitle')}</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-white/80 dark:text-muted">{t('ctaDesc')}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Button variant="primary" href="/doctors">
            {t('ctaFind')}
          </Button>
          <Button variant="cta" href="/doctors">
            {t('ctaBook')}
          </Button>
        </div>
      </section>
    </div>
  );
}
