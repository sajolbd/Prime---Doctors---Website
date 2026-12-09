import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CounsellingChat } from '@/components/counselling/counselling-chat';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'chat' });
  return { title: t('title'), description: t('subtitle') };
}

export default async function CounsellingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-2xl px-4 pt-14 pb-10 sm:pt-20 sm:pb-14">
      <Suspense fallback={null}>
        <CounsellingChat />
      </Suspense>
    </div>
  );
}
