'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  Input,
  Modal,
  Select,
  SkeletonCards,
} from '@/components/ui';
import { createStaff, deleteStaff, getStaff, updateStaff } from '@/lib/api';
import type { AdminRole, DemoStaff } from '@/types';

interface StaffForm {
  name: string;
  username: string;
  role: AdminRole;
  phone: string;
  active: boolean;
  password: string;
}

const USERNAME_RE = /^[a-z0-9_.]+$/;

export function AdminStaff() {
  const t = useTranslations('admin.staff');
  const tNav = useTranslations('admin.nav');
  const tc = useTranslations('admin.common');

  const [staff, setStaff] = useState<DemoStaff[] | null>(null);
  const [editing, setEditing] = useState<{ original: DemoStaff | null; form: StaffForm } | null>(null);
  const [formError, setFormError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<DemoStaff | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setStaff(await getStaff());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setFormError(false);
    setEditing({
      original: null,
      form: { name: '', username: '', role: 'staff', phone: '', active: true, password: '' },
    });
  };

  const openEdit = (member: DemoStaff) => {
    setFormError(false);
    setEditing({
      original: member,
      form: {
        name: member.name,
        username: member.username ?? '',
        role: member.role,
        phone: member.phone,
        active: member.active,
        password: '',
      },
    });
  };

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    const username = f.username.trim().toLowerCase();
    if (!f.name.trim() || !username || !USERNAME_RE.test(username)) {
      setFormError(true);
      return;
    }
    if (!editing.original && f.password.length < 6) {
      setFormError(true);
      return;
    }
    if (editing.original && f.password.length > 0 && f.password.length < 6) {
      setFormError(true);
      return;
    }
    setBusy(true);
    try {
      if (editing.original) {
        await updateStaff(editing.original.id, {
          name: f.name.trim(),
          role: f.role,
          phone: f.phone.trim(),
          active: f.active,
          password: f.password.length > 0 ? f.password : undefined,
        });
        toast.success(t('updated'));
      } else {
        await createStaff({
          name: f.name.trim(),
          role: f.role,
          phone: f.phone.trim(),
          active: f.active,
          username,
          password: f.password,
        });
        toast.success(t('created'));
      }
      setEditing(null);
      await load();
    } catch (error) {
      const code = (error as { code?: string }).code;
      toast.error(code === 'username_taken' ? t('usernameTaken') : t('saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const ok = await deleteStaff(deleting.id);
      if (!ok) {
        toast.error(t('lastAdmin'));
      } else {
        toast.success(t('deleted'));
        await load();
      }
    } catch {
      toast.error(t('deleteFailed'));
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

      <div className="mt-6 space-y-3">
        {staff === null ? <SkeletonCards count={4} /> : null}
        {(staff ?? []).map((member) => (
          <Card key={member.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-navy dark:text-foreground">{member.name}</p>
                <p className="text-xs text-muted">
                  {member.username ? `@${member.username}` : null}
                  {member.phone ? ` · ${member.phone}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={member.role === 'admin' ? 'primary' : 'neutral'}>
                  {member.role === 'admin' ? tNav('roleAdmin') : tNav('roleStaff')}
                </Badge>
                <Badge variant={member.active ? 'success' : 'warning'}>
                  {member.active ? t('active') : t('inactive')}
                </Badge>
                <Button type="button" variant="outline" size="sm" onClick={() => openEdit(member)}>
                  <Pencil aria-hidden className="size-4" />
                  {tc('edit')}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setDeleting(member)}>
                  <Trash2 aria-hidden className="size-4 text-danger" />
                  <span className="sr-only">{tc('delete')}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {staff !== null && staff.length === 0 ? (
          <p className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
            {tc('empty')}
          </p>
        ) : null}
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
              label={t('name')}
              value={editing.form.name}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, name: e.target.value } })}
              required
            />
            <Input
              label={t('username')}
              value={editing.form.username}
              disabled={Boolean(editing.original)}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, username: e.target.value } })}
              required
            />
            <p className="-mt-2 text-xs text-muted">
              {editing.original ? t('usernameLocked') : t('usernameHint')}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('phone')}
                value={editing.form.phone}
                onChange={(e) => setEditing({ ...editing, form: { ...editing.form, phone: e.target.value } })}
              />
              <Select
                label={t('role')}
                value={editing.form.role}
                onChange={(e) =>
                  setEditing({ ...editing, form: { ...editing.form, role: e.target.value as AdminRole } })
                }
                options={[
                  { value: 'staff', label: tNav('roleStaff') },
                  { value: 'admin', label: tNav('roleAdmin') },
                ]}
              />
            </div>
            <Input
              label={t('password')}
              type="password"
              value={editing.form.password}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, password: e.target.value } })}
              required={!editing.original}
            />
            <p className="-mt-2 text-xs text-muted">
              {editing.original ? t('passwordKeep') : t('passwordHint')}
            </p>
            <Checkbox
              label={t('activeFlag')}
              checked={editing.form.active}
              onChange={(e) => setEditing({ ...editing, form: { ...editing.form, active: e.target.checked } })}
            />
            {formError ? <p className="text-sm text-danger">{t('formError')}</p> : null}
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
            <Button type="button" variant="danger" loading={deleteBusy} onClick={() => void confirmDelete()}>
              {tc('delete')}
            </Button>
          </>
        }
      >
        {deleting ? <p className="text-sm text-muted">{t('confirmDelete')}</p> : null}
      </Modal>
    </div>
  );
}
