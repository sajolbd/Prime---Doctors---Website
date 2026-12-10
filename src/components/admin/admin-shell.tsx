'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import {
  CalendarDays,
  ChartBar,
  ClipboardList,
  ExternalLink,
  FileText,
  HeartPulse,
  LogOut,
  MessagesSquare,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
} from 'lucide-react';
import { Button, Card, CardContent, Input, Select } from '@/components/ui';
import { adminLogin, adminLogout, getAdmin, setAdminRole } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { AdminRole, AdminUser } from '@/types';

const NAV: { href: string; labelKey: string; icon: typeof ChartBar }[] = [
  { href: '/admin', labelKey: 'dashboard', icon: ChartBar },
  { href: '/admin/appointments', labelKey: 'appointments', icon: CalendarDays },
  { href: '/admin/doctors', labelKey: 'doctors', icon: Stethoscope },
  { href: '/admin/specialities', labelKey: 'specialities', icon: HeartPulse },
  { href: '/admin/symptoms', labelKey: 'symptoms', icon: ClipboardList },
  { href: '/admin/reports', labelKey: 'reports', icon: Users },
  { href: '/admin/staff', labelKey: 'staff', icon: UserRound },
  { href: '/admin/cms', labelKey: 'cms', icon: FileText },
  { href: '/admin/chats', labelKey: 'chats', icon: MessagesSquare },
];

function LoginGate({ onLogin }: { onLogin: (user: AdminUser) => void }) {
  const t = useTranslations('admin.login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const user = await adminLogin(username, password);
    setBusy(false);
    if (!user) {
      setError(t('invalid'));
      return;
    }
    onLogin(user);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <ShieldCheck aria-hidden className="size-6" />
          </div>
          <h1 className="mt-4 text-center text-xl font-bold text-navy dark:text-foreground">{t('title')}</h1>
          <p className="mt-1 text-center text-sm text-muted">{t('subtitle')}</p>
          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Input
              label={t('username')}
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <Input
              label={t('password')}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={error ?? undefined}
              required
            />
            <Button type="submit" variant="primary" fullWidth loading={busy}>
              {t('submit')}
            </Button>
            <p className="text-center text-xs text-muted">{t('hint')}</p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

/** Client gate + chrome for /admin/*: login wall, sidebar, demo role switch. */
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations('admin.nav');
  const pathname = usePathname();
  const [user, setUser] = useState<AdminUser | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void getAdmin().then((u) => active && setUser(u));
    return () => {
      active = false;
    };
  }, []);

  if (user === undefined) {
    return <div className="mx-auto my-14 h-96 max-w-md animate-pulse rounded-2xl bg-primary-soft/50" aria-hidden />;
  }

  if (user === null) {
    return <LoginGate onLogin={setUser} />;
  }

  const onLogout = async () => {
    await adminLogout();
    setUser(null);
  };

  const onRoleChange = async (role: AdminRole) => {
    await setAdminRole(role);
    setUser({ ...user, role });
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pt-12 pb-8 lg:flex-row lg:pt-16 lg:pb-10">
      <aside className="lg:w-60 lg:shrink-0">
        <div className="lg:sticky lg:top-24">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted">{t('panel')}</p>
            <nav className="mt-3 flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label={t('panel')}>
              {NAV.map(({ href, labelKey, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-primary-soft text-primary-strong dark:text-primary'
                        : 'text-muted hover:bg-primary-soft/60 hover:text-foreground',
                    )}
                  >
                    <Icon aria-hidden className="size-4" />
                    {t(labelKey as 'dashboard')}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              <Select
                label={t('role')}
                value={user.role}
                onChange={(e) => void onRoleChange(e.target.value as AdminRole)}
                options={[
                  { value: 'admin', label: t('roleAdmin') },
                  { value: 'staff', label: t('roleStaff') },
                ]}
              />
              <p className="text-xs text-muted">{t('roleNote')}</p>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => void onLogout()}>
                  <LogOut aria-hidden className="size-4" />
                  {t('logout')}
                </Button>
                <Button type="button" variant="ghost" size="sm" href="/">
                  <ExternalLink aria-hidden className="size-4" />
                  {t('viewSite')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
