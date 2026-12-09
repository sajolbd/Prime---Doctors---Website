import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AdminReports } from '@/components/admin/admin-reports';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'bn' ? 'রিপোর্ট — অ্যাডমিন' : 'Reports — Admin',
    robots: { index: false, follow: false },
  };
}

export default async function AdminReportsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminReports />;
}
