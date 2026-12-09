import type { Metadata } from 'next';
import type { Locale } from '@/i18n/config';
import { locales } from '@/i18n/config';
import { getTranslations } from 'next-intl/server';

export async function generateLocaleMetadata(locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'footer' });

  return {
    title: {
      default: 'PrimeDoctors',
      template: '%s | PrimeDoctors',
    },
    description:
      locale === 'bn'
        ? 'আপনার সমস্যা লিখুন, সঠিক বিশেষজ্ঞ খুঁজে নিন, নিশ্চিত সিরিয়াল সহ অ্যাপয়েন্টমেন্ট নিন।'
        : 'Describe your problem, find the right specialist, and get a confirmed appointment serial.',
    alternates: {
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])),
    },
    openGraph: {
      title: 'PrimeDoctors',
      description: t('tagline'),
      locale: locale === 'bn' ? 'bn_BD' : 'en_US',
      type: 'website',
    },
    keywords:
      locale === 'bn'
        ? ['ডাক্তার অ্যাপয়েন্টমেন্ট', 'বিশেষজ্ঞ ডাক্তার', 'ডাক্তার খুঁজুন']
        : ['doctor appointment Bangladesh', 'find specialist doctor', 'online doctor serial'],
  };
}
