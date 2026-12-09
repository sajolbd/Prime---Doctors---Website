import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CounsellingFlow } from '@/components/counselling/counselling-flow';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'counselling' });
  return { title: t('title'), description: t('subtitle') };
}

export default async function CounsellingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <Suspense fallback={null}>
        <CounsellingFlow />
      </Suspense>
    </div>
  );
}
