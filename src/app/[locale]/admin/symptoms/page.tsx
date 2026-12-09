import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AdminSymptoms } from '@/components/admin/admin-symptoms';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'bn' ? 'উপসর্গ নিয়ম — অ্যাডমিন' : 'Symptoms — Admin',
    robots: { index: false, follow: false },
  };
}

export default async function AdminSymptomsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminSymptoms />;
}
