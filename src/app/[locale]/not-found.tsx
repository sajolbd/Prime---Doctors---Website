import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-4xl font-bold text-primary">404</p>
      <p className="text-muted">Page not found · পেজটি পাওয়া যায়নি</p>
      <Link
        href="/"
        className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-strong"
      >
        PrimeDoctors
      </Link>
    </div>
  );
}
