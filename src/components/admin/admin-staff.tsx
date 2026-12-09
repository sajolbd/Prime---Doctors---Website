'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, Card, CardContent, SkeletonCards } from '@/components/ui';
import { getStaff } from '@/lib/api';
import type { DemoStaff } from '@/types';

export function AdminStaff() {
  const t = useTranslations('admin.staff');
  const tNav = useTranslations('admin.nav');
  const [staff, setStaff] = useState<DemoStaff[] | null>(null);

  useEffect(() => {
    void getStaff().then(setStaff);
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy dark:text-foreground">{t('title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>

      <div className="mt-6 space-y-3">
        {staff === null ? <SkeletonCards count={4} /> : null}
        {(staff ?? []).map((member) => (
          <Card key={member.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold text-navy dark:text-foreground">{member.name}</p>
                <p className="text-xs text-muted">{member.phone}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={member.role === 'admin' ? 'primary' : 'neutral'}>
                  {member.role === 'admin' ? tNav('roleAdmin') : tNav('roleStaff')}
                </Badge>
                <Badge variant={member.active ? 'success' : 'warning'}>
                  {member.active ? t('active') : t('inactive')}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
