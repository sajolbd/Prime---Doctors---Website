import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowRight, Clock, Mail, MapPin, MessageSquareText, Phone } from 'lucide-react';
import { getCmsContent } from '@/lib/api';
import { Button, Card, CardContent } from '@/components/ui';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('contact.title'), description: t('contact.description') };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'contact' });
  const tFooter = await getTranslations({ locale, namespace: 'footer' });

  // CMS-managed contact details (dashboard → CMS → Contact) with footer defaults.
  const cms = await getCmsContent();
  const phone = cms.contact?.phone?.trim() || tFooter('contactPhone');
  const email = cms.contact?.email?.trim() || tFooter('contactEmail');
  const address =
    cms.contact?.address?.trim() || (locale === 'bn' ? 'ঢাকা, বাংলাদেশ' : 'Dhaka, Bangladesh');

  const cards = [
    {
      icon: Phone,
      label: t('phoneLabel'),
      value: phone,
      href: `tel:${phone.replace(/[^\d+]/g, '')}`,
      action: t('callUs'),
    },
    {
      icon: Mail,
      label: t('emailLabel'),
      value: email,
      href: `mailto:${email}`,
      action: t('mailUs'),
    },
    {
      icon: MapPin,
      label: t('addressLabel'),
      value: address,
    },
    {
      icon: Clock,
      label: t('hoursLabel'),
      value: t('hours'),
    },
  ];

  const quickLinks = [
    { href: '/doctors', label: t('link1') },
    { href: '/my-appointments', label: t('link2') },
    { href: '/how-it-works', label: t('link3') },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 pt-14 pb-10 sm:pt-20 sm:pb-14">
      <header className="text-center">
        <h1 className="text-3xl font-bold text-navy dark:text-foreground sm:text-4xl">{t('title')}</h1>
        <p className="mx-auto mt-3 max-w-xl text-muted">{t('subtitle')}</p>
      </header>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label}>
              <CardContent className="flex gap-4 p-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted">{card.label}</p>
                  <p className="mt-1 break-words font-semibold text-navy dark:text-foreground">{card.value}</p>
                  {card.href ? (
                    <a
                      href={card.href}
                      className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {card.action}
                      <ArrowRight aria-hidden className="size-3.5" />
                    </a>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="mt-4 border-primary/30 bg-primary-soft/40">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <MessageSquareText aria-hidden className="size-5" />
            </span>
            <div>
              <h2 className="font-semibold text-navy dark:text-foreground">{t('chatTitle')}</h2>
              <p className="mt-1 max-w-md text-sm text-muted">{t('chatDesc')}</p>
            </div>
          </div>
          <Button href="/counselling" variant="primary" className="shrink-0">
            {t('chatCta')}
          </Button>
        </CardContent>
      </Card>

      <section aria-label={t('quickLabel')} className="mt-8">
        <div className="flex flex-wrap justify-center gap-2">
          {quickLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
