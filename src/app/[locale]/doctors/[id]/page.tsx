import { setRequestLocale } from 'next-intl/server';
import { ComingNext } from '@/components/coming-next';

/** Placeholder for the Phase-5 doctor profile + booking page. */
export default async function DoctorDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ComingNext />;
}
