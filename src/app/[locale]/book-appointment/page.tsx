import { setRequestLocale } from 'next-intl/server';
import { ComingNext } from '@/components/coming-next';

export default async function BookAppointmentPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ComingNext />;
}
