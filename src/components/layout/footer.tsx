import { Link } from '@/i18n/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Stethoscope } from 'lucide-react';
import type { CmsContent } from '@/lib/api';
import type { Locale } from '@/i18n/config';

export function Footer({ cms }: { cms?: CmsContent }) {
  const t = useTranslations('footer');
  const locale = useLocale() as Locale;
  const year = new Date().getFullYear();

  const links = [
    { href: '/privacy', label: t('privacy') },
    { href: '/terms', label: t('terms') },
    { href: '/contact', label: t('contact') },
  ];

  const tagline = cms?.about?.[locale === 'bn' ? 'text_bn' : 'text_en'] || t('tagline');
  const cmsPhone = cms?.contact?.phone?.trim();
  const cmsEmail = cms?.contact?.email?.trim();
  const cmsAddress = cms?.contact?.address?.trim();
  const notice = cms?.footer?.[locale === 'bn' ? 'text_bn' : 'text_en']?.trim();

  return (
    <footer className="border-t border-border bg-sidebar">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Stethoscope aria-hidden className="size-5" />
              </span>
              <span className="text-lg font-bold tracking-tight">
                <span className="text-primary">Prime</span>
                <span className="text-navy dark:text-foreground">Doctors</span>
              </span>
            </div>
            <p className="mt-3 max-w-xs text-sm text-muted">{tagline}</p>
          </div>

          <nav aria-label="Footer" className="flex flex-col gap-2">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="w-fit rounded-lg text-sm text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex flex-col gap-2 text-sm">
            <h2 className="font-semibold text-navy dark:text-foreground">{t('contact')}</h2>
            {cmsAddress ? <p className="text-muted">{cmsAddress}</p> : null}
            <a
              href={`tel:${(cmsPhone || '+8801700000000').replace(/[^\d+]/g, '')}`}
              className="w-fit text-foreground transition-colors hover:text-primary"
            >
              {cmsPhone || t('contactPhone')}
            </a>
            <a
              href={`mailto:${cmsEmail || 'support@primedoctors.example'}`}
              className="w-fit text-foreground transition-colors hover:text-primary"
            >
              {cmsEmail || t('contactEmail')}
            </a>
          </div>
        </div>

        <div className="mt-8 border-t border-border pt-6">
          {notice ? (
            <p className="mb-4 rounded-xl bg-primary-soft px-4 py-3 text-sm font-medium text-primary">{notice}</p>
          ) : null}
          <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{t('disclaimer')}</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">© {year} PrimeDoctors. {t('rights')}</p>
            <p className="text-xs text-muted">
              {t('creditLabel')}{' '}
              <a
                href="https://www.believerssoftware.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline-offset-2 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Believers Software
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
