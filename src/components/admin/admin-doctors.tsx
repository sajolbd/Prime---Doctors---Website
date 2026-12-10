'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, CardContent, Input, Modal, Select, SkeletonCards } from '@/components/ui';
import { deleteDoctor, getAdmin, getCommissions, getDoctors, getSpecialities, setCommission, upsertDoctor } from '@/lib/api';
import { formatBdt, formatDigits } from '@/lib/digits';
import { pickName } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { Doctor, ScheduleRow, Speciality, WeekDay } from '@/types';

const DAY_ORDER: WeekDay[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
const DEFAULT_ROW: ScheduleRow = { day: 'sat', start: '17:00', end: '21:00', capacity: 20 };

interface ScheduleDraft {
  enabled: boolean;
  start: string;
  end: string;
}

function scheduleToDrafts(schedule: ScheduleRow[]): Record<WeekDay, ScheduleDraft> {
  const drafts = {} as Record<WeekDay, ScheduleDraft>;
  for (const day of DAY_ORDER) {
    const row = schedule.find((r) => r.day === day);
    drafts[day] = { enabled: Boolean(row), start: row?.start ?? '17:00', end: row?.end ?? '21:00' };
  }
  return drafts;
}

interface DoctorForm {
  name_en: string;
  name_bn: string;
  degrees: string;
  specialityId: string;
  fee: string;
  mode: Doctor['mode'];
  division: string;
  district: string;
  area: string;
  experienceYears: string;
  gender: Doctor['gender'];
  languages: string;
  bmdcNo: string;
  bio_en: string;
  bio_bn: string;
  schedule: Record<WeekDay, ScheduleDraft>;
}

function emptyForm(specialityId: string): DoctorForm {
  return {
    name_en: '',
    name_bn: '',
    degrees: 'MBBS',
    specialityId,
    fee: '600',
    mode: 'physical',
    division: 'Dhaka',
    district: 'Dhaka',
    area: '',
    experienceYears: '5',
    gender: 'male',
    languages: 'bangla, english',
    bmdcNo: '',
    bio_en: '',
    bio_bn: '',
    schedule: scheduleToDrafts([]),
  };
}

function doctorToForm(doctor: Doctor): DoctorForm {
  return {
    name_en: doctor.name_en,
    name_bn: doctor.name_bn,
    degrees: doctor.degrees.join(', '),
    specialityId: doctor.specialityId,
    fee: String(doctor.fee),
    mode: doctor.mode,
    division: doctor.division,
    district: doctor.district,
    area: doctor.area,
    experienceYears: String(doctor.experienceYears),
    gender: doctor.gender,
    languages: doctor.languages.join(', '),
    bmdcNo: doctor.bmdcNo,
    bio_en: doctor.bio_en,
    bio_bn: doctor.bio_bn,
    schedule: scheduleToDrafts(doctor.schedule),
  };
}

export function AdminDoctors() {
  const t = useTranslations('admin.doctors');
  const tc = useTranslations('admin.common');
  const tProfile = useTranslations('profile');
  const locale = useLocale() as Locale;

  const [role, setRole] = useState<'admin' | 'staff'>('staff');
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [specialities, setSpecialities] = useState<Speciality[]>([]);
  const [commissions, setCommissions] = useState<Record<string, number>>({});
  const [commissionDraft, setCommissionDraft] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<{ doctor: Doctor | null; form: DoctorForm } | null>(null);
  const [formError, setFormError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Doctor | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    void getAdmin().then((admin) => setRole(admin?.role ?? 'staff'));
  }, []);

  const load = useCallback(async () => {
    const [doctorPage, specs, rates] = await Promise.all([
      getDoctors({ pageSize: 100 }),
      getSpecialities(),
      role === 'admin' ? getCommissions() : Promise.resolve<Record<string, number>>({}),
    ]);
    setDoctors(doctorPage.items);
    setSpecialities(specs);
    setCommissions(rates);
    setCommissionDraft(
      Object.fromEntries(doctorPage.items.map((d) => [d.id, String(rates[d.id] ?? '')])),
    );
  }, [role]);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setFormError(false);
    setEditing({ doctor: null, form: emptyForm(specialities[0]?.id ?? 'general-medicine') });
  };

  const openEdit = (doctor: Doctor) => {
    setFormError(false);
    setEditing({ doctor, form: doctorToForm(doctor) });
  };

  const saveCommission = async (doctorId: string) => {
    const raw = commissionDraft[doctorId];
    const percent = Number(raw);
    if (!Number.isFinite(percent) || percent < 0 || percent > 90) return;
    try {
      await setCommission(doctorId, percent);
      setCommissions((map) => ({ ...map, [doctorId]: percent }));
      toast.success(tc('savedToast'));
    } catch {
      toast.error(tc('saveFailed'));
    }
  };

  const removeDoctor = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const ok = await deleteDoctor(deleting.id);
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

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    const fee = Number(f.fee);
    const experience = Number(f.experienceYears);
    if (!f.name_en.trim() || !f.name_bn.trim() || !f.bmdcNo.trim() || !f.area.trim() || !Number.isFinite(fee) || fee <= 0) {
      setFormError(true);
      return;
    }
    setBusy(true);
    const schedule: ScheduleRow[] = DAY_ORDER.filter((day) => f.schedule[day]?.enabled).map((day) => ({
      day,
      start: f.schedule[day]?.start || '17:00',
      end: f.schedule[day]?.end || '21:00',
      capacity: 20,
    }));
    const doctor: Doctor = {
      id: editing.doctor?.id ?? `d-user-${Math.random().toString(36).slice(2, 8)}`,
      name_en: f.name_en.trim(),
      name_bn: f.name_bn.trim() || f.name_en.trim(),
      bmdcNo: f.bmdcNo.trim(),
      degrees: f.degrees.split(',').map((s) => s.trim()).filter(Boolean),
      specialityId: f.specialityId,
      fee,
      mode: f.mode,
      division: f.division.trim() || 'Dhaka',
      district: f.district.trim() || 'Dhaka',
      area: f.area.trim(),
      schedule: schedule.length > 0 ? schedule : [DEFAULT_ROW],
      experienceYears: Number.isFinite(experience) ? experience : 0,
      gender: f.gender,
      languages: f.languages.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
      bio_en: f.bio_en.trim(),
      bio_bn: f.bio_bn.trim(),
    };
    try {
      await upsertDoctor(doctor);
      setEditing(null);
      toast.success(tc('savedToast'));
      await load();
    } catch {
      toast.error(tc('saveFailed'));
    } finally {
      setBusy(false);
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
          {t('addDoctor')}
        </Button>
      </div>

      <div className="mt-6 space-y-3">
        {doctors === null ? <SkeletonCards count={5} /> : null}
        {(doctors ?? []).map((doctor) => (
          <Card key={doctor.id}>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy dark:text-foreground">
                  {pickName(doctor, locale)}
                </p>
                <p className="truncate text-xs text-muted">
                  {(() => {
                    const spec = specialities.find((s) => s.id === doctor.specialityId);
                    return `${spec ? pickName(spec, locale) : doctor.specialityId} · ${tc('fee')} ${formatBdt(doctor.fee, locale)} · ${formatDigits(doctor.experienceYears, locale)} ${tc('experience')}`;
                  })()}
                </p>
                <p className="mt-1 flex flex-wrap gap-1">
                  {doctor.degrees.slice(0, 3).map((degree) => (
                    <Badge key={degree} variant="outline">{degree}</Badge>
                  ))}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {role === 'admin' ? (
                  <div className="flex items-center gap-1">
                    <Input
                      aria-label={`${tc('commission')} — ${pickName(doctor, locale)}`}
                      type="number"
                      min={0}
                      max={90}
                      className="w-20"
                      value={commissionDraft[doctor.id] ?? ''}
                      onChange={(e) => setCommissionDraft((m) => ({ ...m, [doctor.id]: e.target.value }))}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={tc('save')}
                      onClick={() => void saveCommission(doctor.id)}
                    >
                      <Check aria-hidden className="size-4" />
                    </Button>
                  </div>
                ) : null}
                <Button type="button" variant="outline" size="sm" onClick={() => openEdit(doctor)}>
                  <Pencil aria-hidden className="size-4" />
                  {tc('edit')}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setDeleting(doctor)}>
                  <Trash2 aria-hidden className="size-4 text-danger" />
                  <span className="sr-only">{tc('delete')}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.doctor ? t('editDoctor') : t('addDoctor')}
        className="max-w-2xl"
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
            {role === 'admin' && editing.doctor ? (
              <div className="rounded-xl border border-border bg-primary-soft/40 p-3">
                <label className="text-sm font-medium text-foreground" htmlFor="commission-edit">
                  {tc('commission')} — {t('commissionHint')}
                </label>
                <Input
                  id="commission-edit"
                  type="number"
                  min={0}
                  max={90}
                  className="mt-1 w-28"
                  value={commissionDraft[editing.doctor.id] ?? ''}
                  onChange={(e) =>
                    setCommissionDraft((m) => ({ ...m, [editing.doctor?.id ?? '']: e.target.value }))
                  }
                />
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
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
              />
            </div>
            <Input
              label={t('degrees')}
              value={editing.form.degrees}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, degrees: e.target.value } })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('bmdc')}
                value={editing.form.bmdcNo}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, bmdcNo: e.target.value } })}
                required
              />
              <Select
                label={tc('speciality')}
                value={editing.form.specialityId}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, specialityId: e.target.value } })}
                options={specialities.map((s) => ({ value: s.id, label: pickName(s, locale) }))}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label={tc('fee')}
                type="number"
                min={0}
                value={editing.form.fee}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, fee: e.target.value } })}
                required
              />
              <Input
                label={tc('experience')}
                type="number"
                min={0}
                value={editing.form.experienceYears}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, experienceYears: e.target.value } })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label={t('division')}
                value={editing.form.division}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, division: e.target.value } })}
              />
              <Input
                label={t('district')}
                value={editing.form.district}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, district: e.target.value } })}
              />
              <Input
                label={t('area')}
                value={editing.form.area}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, area: e.target.value } })}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('languages')}
                value={editing.form.languages}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, languages: e.target.value } })}
              />
              <Select
                label={t('gender')}
                value={editing.form.gender}
                onChange={(e) =>
                  setEditing({ ...editing, form: { ...editing.form, gender: e.target.value as Doctor['gender'] } })
                }
                options={[
                  { value: 'male', label: t('genderMale') },
                  { value: 'female', label: t('genderFemale') },
                ]}
              />
            </div>
            <Input
              label={t('bioEn')}
              value={editing.form.bio_en}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, bio_en: e.target.value } })}
            />
            <Input
              label={t('bioBn')}
              value={editing.form.bio_bn}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, bio_bn: e.target.value } })}
            />

            {/* Weekly schedule editor */}
            <fieldset>
              <legend className="text-sm font-medium text-foreground">{t('schedule')}</legend>
              <div className="mt-2 space-y-2">
                {DAY_ORDER.map((day) => {
                  const draft = editing.form.schedule[day];
                  const set = (patch: Partial<ScheduleDraft>) =>
                    setEditing({
                      ...editing,
                      form: {
                        ...editing.form,
                        schedule: { ...editing.form.schedule, [day]: { ...draft, ...patch } },
                      },
                    });
                  return (
                    <div key={day} className="flex items-center gap-2 text-sm">
                      <label className="flex w-28 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draft.enabled}
                          onChange={(e) => set({ enabled: e.target.checked })}
                          className="size-4 accent-[var(--color-primary)]"
                        />
                        {tProfile(`days${day.charAt(0).toUpperCase()}${day.slice(1)}` as 'daysSat')}
                      </label>
                      <Input
                        aria-label={t('start')}
                        type="time"
                        value={draft.start}
                        disabled={!draft.enabled}
                        onChange={(e) => set({ start: e.target.value })}
                        className="w-28"
                      />
                      <span aria-hidden className="text-muted">–</span>
                      <Input
                        aria-label={t('end')}
                        type="time"
                        value={draft.end}
                        disabled={!draft.enabled}
                        onChange={(e) => set({ end: e.target.value })}
                        className="w-28"
                      />
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {formError ? <p className="text-sm text-danger">{t('required')}</p> : null}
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
            <Button type="button" variant="danger" loading={deleteBusy} onClick={() => void removeDoctor()}>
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
