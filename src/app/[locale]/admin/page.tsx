import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AdminDashboard } from '@/components/admin/admin-dashboard';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'bn' ? 'অ্যাডমিন ড্যাশবোর্ড — Prime Doctors' : 'Admin Dashboard — Prime Doctors',
    robots: { index: false, follow: false },
  };
}

export default async function AdminDashboardPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminDashboard />;
}
