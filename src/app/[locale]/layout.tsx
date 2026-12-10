import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import localFont from 'next/font/local';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Toaster } from '@/components/ui';
import { getCmsContent } from '@/lib/api';
import { generateLocaleMetadata } from '@/lib/seo';
import type { Locale } from '@/i18n/config';
import { routing } from '@/i18n/routing';
import '@/app/globals.css';

const inter = localFont({
  src: '../../fonts/InterVariable.ttf',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
});

const hindSiliguri = localFont({
  src: [
    { path: '../../fonts/HindSiliguri-Light.ttf', weight: '300', style: 'normal' },
    { path: '../../fonts/HindSiliguri-Regular.ttf', weight: '400', style: 'normal' },
    { path: '../../fonts/HindSiliguri-Medium.ttf', weight: '500', style: 'normal' },
    { path: '../../fonts/HindSiliguri-SemiBold.ttf', weight: '600', style: 'normal' },
    { path: '../../fonts/HindSiliguri-Bold.ttf', weight: '700', style: 'normal' },
  ],
  variable: '--font-hind',
  display: 'swap',
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return generateLocaleMetadata(locale as Locale);
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // CMS overrides fall back to translation defaults when the backend is unreachable.
  const cms = await getCmsContent();

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${hindSiliguri.variable}`}
      suppressHydrationWarning
    >
      <body className={`min-h-dvh font-sans ${locale === 'bn' ? 'lang-bn' : ''}`}>
        <ThemeProvider>
          <NextIntlClientProvider>
            <div className="flex min-h-dvh flex-col">
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer cms={cms} />
            </div>
            <Toaster />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
