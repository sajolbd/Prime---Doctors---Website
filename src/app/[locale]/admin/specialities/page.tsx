import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AdminSpecialities } from '@/components/admin/admin-specialities';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'bn' ? 'স্পেশালিটি — অ্যাডমিন' : 'Specialities — Admin',
    robots: { index: false, follow: false },
  };
}

export default async function AdminSpecialitiesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminSpecialities />;
}
