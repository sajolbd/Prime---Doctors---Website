'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, CardContent, Input, Modal, Select, SkeletonCards, Textarea } from '@/components/ui';import { deleteSpeciality, getSpecialities, upsertSpeciality } from '@/lib/api';
import { SPECIALITY_ICONS } from '@/lib/icons';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Speciality } from '@/types';

interface SpecialityForm {
  name_en: string;
  name_bn: string;
  description_en: string;
  description_bn: string;
  icon: string;
}

export function AdminSpecialities() {
  const t = useTranslations('admin.specialities');
  const tc = useTranslations('admin.common');
  const tRequired = useTranslations('admin.doctors');
  const locale = useLocale() as Locale;

  const [items, setItems] = useState<Speciality[] | null>(null);
  const [editing, setEditing] = useState<{ original: Speciality | null; form: SpecialityForm } | null>(null);
  const [formError, setFormError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Speciality | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setItems(await getSpecialities());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setFormError(false);
    setEditing({
      original: null,
      form: { name_en: '', name_bn: '', description_en: '', description_bn: '', icon: 'stethoscope' },
    });
  };

  const openEdit = (speciality: Speciality) => {
    setFormError(false);
    setEditing({
      original: speciality,
      form: {
        name_en: speciality.name_en,
        name_bn: speciality.name_bn,
        description_en: speciality.description_en,
        description_bn: speciality.description_bn,
        icon: speciality.icon,
      },
    });
  };

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    if (!f.name_en.trim() || !f.name_bn.trim()) {
      setFormError(true);
      return;
    }
    setBusy(true);
    try {
      await upsertSpeciality({
        id: editing.original?.id ?? `sp-user-${Math.random().toString(36).slice(2, 8)}`,
        name_en: f.name_en.trim(),
        name_bn: f.name_bn.trim(),
        description_en: f.description_en.trim(),
        description_bn: f.description_bn.trim(),
        icon: f.icon,
      });
      setEditing(null);
      toast.success(tc('savedToast'));
      await load();
    } catch {
      toast.error(tc('saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const removeSpeciality = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const ok = await deleteSpeciality(deleting.id);
      if (!ok) {
        toast.error(tc('deleteBlocked'));
      } else {
        toast.success(tc('deleteDone'));
        await load();
      }
    } catch {
      toast.error(tc('deleteFailed'));
    } finally {
      setDeleteBusy(false);
      setDeleting(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy dark:text-foreground">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>
        </div>
        <Button type="button" variant="primary" size="sm" onClick={openAdd}>
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {items === null ? <SkeletonCards count={6} /> : null}
        {(items ?? []).map((speciality) => {
          const Icon = SPECIALITY_ICONS[speciality.icon];
          return (
            <Card key={speciality.id}>
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    {Icon ? <Icon aria-hidden className="size-5" /> : null}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy dark:text-foreground">
                      {pickName(speciality, locale)}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted">
                      {locale === 'bn' ? speciality.description_bn : speciality.description_en}
                    </p>
                  </div>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => openEdit(speciality)}>
                  <Pencil aria-hidden className="size-4" />
                  {tc('edit')}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setDeleting(speciality)}>
                  <Trash2 aria-hidden className="size-4 text-danger" />
                  <span className="sr-only">{tc('delete')}</span>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.original ? t('edit') : t('add')}
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              {tc('cancelAction')}
            </Button>
            <Button type="button" variant="primary" loading={busy} onClick={() => void save()}>
              {tc('save')}
            </Button>
          </>
        }
      >
        {editing ? (
          <div className="space-y-4">
            <Input
              label={t('nameEn')}
              value={editing.form.name_en}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, name_en: e.target.value } })}
              required
            />
            <Input
              label={t('nameBn')}
              value={editing.form.name_bn}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, name_bn: e.target.value } })}
              required
            />
            <Textarea
              label={t('descEn')}
              value={editing.form.description_en}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, description_en: e.target.value } })}
            />
            <Textarea
              label={t('descBn')}
              value={editing.form.description_bn}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, description_bn: e.target.value } })}
            />
            <Select
              label={t('icon')}
              value={editing.form.icon}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, icon: e.target.value } })}
              options={Object.keys(SPECIALITY_ICONS).map((key) => ({ value: key, label: key }))}
            />
            {formError ? <p className="text-sm text-danger">{tRequired('required')}</p> : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={tc('deleteConfirmTitle')}
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              {tc('keep')}
            </Button>
            <Button type="button" variant="danger" loading={deleteBusy} onClick={() => void removeSpeciality()}>
              {tc('delete')}
            </Button>
          </>
        }
      >
        {deleting ? (
          <p className="text-sm text-muted">
            {pickName(deleting, locale)} — {tc('deleteConfirmDesc')}
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
