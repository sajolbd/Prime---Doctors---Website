import { useTranslations } from 'next-intl';
import { Construction } from 'lucide-react';
import { EmptyState } from '@/components/ui';

/** Shared placeholder for pages arriving in a later phase. */
export function ComingNext({ icon }: { icon?: React.ReactNode }) {
  const t = useTranslations('placeholder');
  const tCommon = useTranslations('common');

  return (
    <div className="mx-auto max-w-6xl px-4">
      <EmptyState
        icon={icon ?? <Construction aria-hidden className="size-7" />}
        title={t('title')}
        description={t('description')}
      />
      <p className="sr-only">{tCommon('backHome')}</p>
    </div>
  );
}
