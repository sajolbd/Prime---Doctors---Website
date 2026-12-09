import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AdminDoctors } from '@/components/admin/admin-doctors';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'bn' ? 'ডাক্তার — অ্যাডমিন' : 'Doctors — Admin',
    robots: { index: false, follow: false },
  };
}

export default async function AdminDoctorsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminDoctors />;
}
