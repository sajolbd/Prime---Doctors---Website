import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AdminStaff } from '@/components/admin/admin-staff';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'bn' ? 'স্টাফ — অ্যাডমিন' : 'Staff — Admin',
    robots: { index: false, follow: false },
  };
}

export default async function AdminStaffPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminStaff />;
}
