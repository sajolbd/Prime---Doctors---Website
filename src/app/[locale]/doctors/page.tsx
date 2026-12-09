import type { Metadata } from 'next';
import { Suspense } from 'react';
import { setRequestLocale } from 'next-intl/server';
import { getTranslations } from 'next-intl/server';
import { SkeletonCards } from '@/components/ui';
import { DoctorsExplorer } from '@/components/doctors/doctors-explorer';
import type { Locale } from '@/i18n/config';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'doctors' });
  return {
    title: t('title'),
    description: t('subtitle'),
  };
}

export default async function DoctorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 pb-8 lg:pt-16 lg:pb-10">
      <Suspense fallback={<SkeletonCards count={6} />}>
        <DoctorsExplorer />
      </Suspense>
    </div>
  );
}
