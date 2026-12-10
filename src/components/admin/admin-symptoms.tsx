'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, CardContent, Checkbox, Input, Modal, Select, SkeletonCards } from '@/components/ui';
import { deleteSymptom, getSpecialities, getSymptoms, upsertSymptom } from '@/lib/api';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Speciality, Symptom } from '@/types';

interface SymptomForm {
  keywords_en: string;
  keywords_bn: string;
  specialityId: string;
  emergency: boolean;
}

export function AdminSymptoms() {
  const t = useTranslations('admin.symptoms');
  const tc = useTranslations('admin.common');
  const tRequired = useTranslations('admin.doctors');
  const locale = useLocale() as Locale;

  const [items, setItems] = useState<Symptom[] | null>(null);
  const [specialities, setSpecialities] = useState<Speciality[]>([]);
  const [editing, setEditing] = useState<{ original: Symptom | null; form: SymptomForm } | null>(null);
  const [formError, setFormError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Symptom | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    const [symptoms, specs] = await Promise.all([getSymptoms(), getSpecialities()]);
    setItems(symptoms);
    setSpecialities(specs);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setFormError(false);
    setEditing({
      original: null,
      form: { keywords_en: '', keywords_bn: '', specialityId: specialities[0]?.id ?? 'general-medicine', emergency: false },
    });
  };

  const openEdit = (symptom: Symptom) => {
    setFormError(false);
    setEditing({
      original: symptom,
      form: {
        keywords_en: symptom.keywords_en.join(', '),
        keywords_bn: symptom.keywords_bn.join(', '),
        specialityId: symptom.specialityId,
        emergency: Boolean(symptom.emergency),
      },
    });
  };

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    if (!f.keywords_en.trim() || !f.keywords_bn.trim()) {
      setFormError(true);
      return;
    }
    setBusy(true);
    try {
      await upsertSymptom({
        id: editing.original?.id ?? `sym-user-${Math.random().toString(36).slice(2, 8)}`,
        keywords_en: f.keywords_en.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
        keywords_bn: f.keywords_bn.split(',').map((s) => s.trim()).filter(Boolean),
        specialityId: f.specialityId,
        emergency: f.emergency,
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

  const removeSymptom = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteSymptom(deleting.id);
      toast.success(tc('deleteDone'));
      await load();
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
        {items === null ? <SkeletonCards count={8} /> : null}
        {(items ?? []).map((symptom) => {
          const spec = specialities.find((s) => s.id === symptom.specialityId);
          return (
            <Card key={symptom.id}>
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1">
                    {symptom.keywords_en.slice(0, 4).map((keyword) => (
                      <Badge key={keyword} variant="outline">{keyword}</Badge>
                    ))}
                    {symptom.keywords_en.length > 4 ? (
                      <Badge variant="neutral">+{symptom.keywords_en.length - 4}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-xs text-muted">
                    {symptom.keywords_bn.slice(0, 4).join(', ')}
                    {symptom.keywords_bn.length > 4 ? ' …' : ''}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-xs">
                    <span className="text-muted">{tc('speciality')}:</span>
                    <span className="font-medium text-navy dark:text-foreground">
                      {spec ? pickName(spec, locale) : symptom.specialityId}
                    </span>
                    {symptom.emergency ? <Badge variant="danger">{tc('emergency')}</Badge> : null}
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => openEdit(symptom)}>
                  <Pencil aria-hidden className="size-4" />
                  {tc('edit')}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setDeleting(symptom)}>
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
              label={t('keywordsEn')}
              value={editing.form.keywords_en}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, keywords_en: e.target.value } })}
              required
            />
            <Input
              label={t('keywordsBn')}
              value={editing.form.keywords_bn}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, keywords_bn: e.target.value } })}
              required
            />
            <Select
              label={tc('speciality')}
              value={editing.form.specialityId}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, specialityId: e.target.value } })}
              options={specialities.map((s) => ({ value: s.id, label: pickName(s, locale) }))}
            />
            <Checkbox
              label={t('emergencyFlag')}
              checked={editing.form.emergency}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, emergency: e.target.checked } })}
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
            <Button type="button" variant="danger" loading={deleteBusy} onClick={() => void removeSymptom()}>
              {tc('delete')}
            </Button>
          </>
        }
      >
        {deleting ? (
          <p className="text-sm text-muted">
            {deleting.keywords_en.join(', ')} — {tc('deleteConfirmDesc')}
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
