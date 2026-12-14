'use client';

import { useEffect, useState } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { LogOut, Menu, Stethoscope, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { AUTH_CHANGE_EVENT, getCurrentUser, logout } from '@/lib/api';
import type { DemoUser } from '@/types';
import { LanguageToggle } from './language-toggle';
import { ThemeToggle } from './theme-toggle';
import { cn } from '@/lib/utils';

export function Navbar() {
  const t = useTranslations('nav');
  const tAppointments = useTranslations('myAppointments');
  const tCommon = useTranslations('common');
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<DemoUser | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const sync = () => {
      void getCurrentUser().then(setUser);
    };
    sync();
    window.addEventListener(AUTH_CHANGE_EVENT, sync);
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, sync);
  }, [pathname]);

  const links = [
    { href: '/doctors', label: t('findDoctor') },
    { href: '/how-it-works', label: t('howItWorks') },
  ];

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setOpen(false);
    // Leave any gated page (e.g. my appointments) and land on home.
    router.push('/');
    toast.success(t('logout'));
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Stethoscope aria-hidden className="size-5" />
          </span>
          <span className="text-lg font-bold tracking-tight">
            <span className="text-primary">Prime</span>
            <span className="text-navy dark:text-foreground">Doctors</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <LanguageToggle />
          <ThemeToggle />
          {user ? (
            <>
              <Link
                href="/my-appointments"
                className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {tAppointments('title')}
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t('logout')}
                onClick={() => void handleLogout()}
              >
                <LogOut aria-hidden className="size-4" />
              </Button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('login')}
            </Link>
          )}
          <Button variant="cta" href="/doctors">
            {t('bookAppointment')}
          </Button>
        </div>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? tCommon('close') : tCommon('menu')}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
        </button>
      </nav>

      <div
        id="mobile-menu"
        className={cn('border-t border-border bg-surface px-4 py-4 md:hidden', open ? 'block' : 'hidden')}
      >
        <div className="flex flex-col gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
          {user ? (
            <>
              <Link
                href="/my-appointments"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary"
              >
                {tAppointments('title')}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary"
              >
                <LogOut aria-hidden className="size-4" />
                {t('logout')}
              </button>
            </>
          ) : (
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-primary-soft hover:text-primary"
            >
              {t('login')}
            </Link>
          )}
          <div className="mt-3 flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
          <Button variant="cta" href="/doctors" className="mt-3" fullWidth>
            {t('bookAppointment')}
          </Button>
        </div>
      </div>
    </header>
  );
}
