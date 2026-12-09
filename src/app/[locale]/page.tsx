import { setRequestLocale } from 'next-intl/server';
import { useTranslations } from 'next-intl';
import { Stethoscope } from 'lucide-react';
import { EmptyState } from '@/components/ui';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <HomeContent />;
}

function HomeContent() {
  const t = useTranslations('home');

  return (
    <div className="mx-auto max-w-6xl px-4">
      <EmptyState
        icon={<Stethoscope aria-hidden className="size-7" />}
        title={t('comingSoonTitle')}
        description={t('comingSoonDesc')}
      />
    </div>
  );
}
