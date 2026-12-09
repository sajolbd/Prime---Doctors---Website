import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AdminAppointments } from '@/components/admin/admin-appointments';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'bn' ? 'অ্যাপয়েন্টমেন্ট — অ্যাডমিন' : 'Appointments — Admin',
    robots: { index: false, follow: false },
  };
}

export default async function AdminAppointmentsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminAppointments />;
}
