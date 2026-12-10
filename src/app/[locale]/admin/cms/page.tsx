import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AdminCms } from '@/components/admin/admin-cms';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'bn' ? 'সাইট কনটেন্ট — অ্যাডমিন' : 'Site content — Admin',
    robots: { index: false, follow: false },
  };
}

export default async function AdminCmsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AdminCms />;
}
