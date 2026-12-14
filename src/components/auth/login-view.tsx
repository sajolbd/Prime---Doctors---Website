'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Phone, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, CardContent, Input } from '@/components/ui';
import {
  BD_PHONE_RE,
  getCurrentUser,
  login,
  normalizeBdPhone,
  passwordIsValid,
  register,
  requestPasswordReset,
  resetPassword,
} from '@/lib/api';
import { formatDigits } from '@/lib/digits';
import type { Locale } from '@/i18n/config';

const PHONE_MAX_INPUT = 18;
const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

type Mode = 'login' | 'register' | 'forgot-phone' | 'forgot-code';

type FieldErrors = Partial<Record<'name' | 'phone' | 'password' | 'confirm' | 'code', string>>;

/** Phone+password login with register and forgot-password flows (demo auth). */
export function LoginView() {
  const t = useTranslations('login');
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = useLocale() as Locale;

  const nextPath = searchParams.get('next') || '/my-appointments';
  const initialMode: Mode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    // Already logged in? Straight through.
    let active = true;
    void getCurrentUser().then((user) => {
      if (active && user) router.replace(nextPath);
    });
    return () => {
      active = false;
    };
  }, [router, nextPath]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setInterval(() => setResendIn((s) => (s <= 1 ? 0 : s - 1)), 1000);
    return () => clearInterval(timer);
  }, [resendIn]);

  const clearForm = (keepPhone = false) => {
    setName('');
    if (!keepPhone) setPhone('');
    setPassword('');
    setConfirm('');
    setCode('');
    setErrors({});
  };

  const normalizedPhone = normalizeBdPhone(phone);
  const phoneValid = BD_PHONE_RE.test(normalizedPhone);

  const submitLogin = async () => {
    const next: FieldErrors = {};
    if (!phoneValid) next.phone = t('phoneInvalid');
    if (!passwordIsValid(password)) next.password = t('passwordInvalid');
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const user = await login(normalizedPhone, password);
      if (!user) {
        setErrors({ password: t('loginFailed') });
        return;
      }
      toast.success(t('loginSuccess'));
      router.replace(nextPath);
    } catch {
      toast.error(t('loginFailed'));
    } finally {
      setBusy(false);
    }
  };

  const submitRegister = async () => {
    const next: FieldErrors = {};
    if (name.trim().length < 2) next.name = t('nameInvalid');
    if (!phoneValid) next.phone = t('phoneInvalid');
    if (!passwordIsValid(password)) next.password = t('passwordInvalid');
    if (confirm !== password) next.confirm = t('passwordsMismatch');
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const result = await register(normalizedPhone, name.trim(), password);
      if ('error' in result) {
        if (result.error === 'phone_taken') setErrors({ phone: t('phoneRegistered') });
        else if (result.error === 'invalid_phone') setErrors({ phone: t('phoneInvalid') });
        else if (result.error === 'invalid_name') setErrors({ name: t('nameInvalid') });
        else if (result.error === 'invalid_password') setErrors({ password: t('passwordInvalid') });
        else toast.error(locale === 'bn' ? 'অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।' : 'Could not create account. Please try again.');
        return;
      }
      toast.success(t('loginSuccess'));
      router.replace(nextPath);
    } catch {
      toast.error(locale === 'bn' ? 'অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।' : 'Could not create account. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitForgotPhone = async () => {
    if (!phoneValid) {
      setErrors({ phone: t('phoneInvalid') });
      return;
    }
    setBusy(true);
    try {
      const exists = await requestPasswordReset(normalizedPhone);
      if (!exists) {
        setErrors({ phone: t('noAccount') });
        return;
      }
      // Demo: the fixed code "arrives" after the pause above.
      setMode('forgot-code');
      setResendIn(RESEND_SECONDS);
      setErrors({});
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async () => {
    const next: FieldErrors = {};
    if (code.length !== CODE_LENGTH) next.code = t('codeInvalid');
    if (!passwordIsValid(password)) next.password = t('passwordInvalid');
    if (confirm !== password) next.confirm = t('passwordsMismatch');
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const ok = await resetPassword(normalizedPhone, code, password);
      if (!ok) {
        setErrors({ code: t('codeInvalid') });
        return;
      }
      toast.success(t('resetSuccess'));
      clearForm(true);
      setResendIn(0);
      setMode('login');
    } finally {
      setBusy(false);
    }
  };

  const heading =
    mode === 'login'
      ? t('title')
      : mode === 'register'
        ? t('createAccountTitle')
        : t('forgotTitle');
  const subtitle =
    mode === 'login'
      ? t('subtitle')
      : mode === 'register'
        ? t('createAccountSubtitle')
        : t('forgotSubtitle');

  return (
    <div className="mx-auto max-w-md px-4 pt-14 pb-10 sm:pt-20 sm:pb-14">
      <Card>
        <CardContent className="p-6 sm:p-8">
          <h1 className="text-xl font-bold text-navy dark:text-foreground sm:text-2xl">{heading}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>

          {mode === 'login' ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submitLogin();
              }}
            >
              <Input
                label={t('phoneLabel')}
                hint={t('phoneHint')}
                error={errors.phone}
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leftIcon={<Phone className="size-4" aria-hidden />}
                maxLength={PHONE_MAX_INPUT}
                required
              />
              <PasswordInput
                label={t('passwordLabel')}
                error={errors.password}
                value={password}
                onChange={setPassword}
                show={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                showLabel={t('showPassword')}
                hideLabel={t('hidePassword')}
                autoComplete="current-password"
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={busy}>
                {busy ? t('loggingIn') : t('loginBtn')}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  className="font-medium text-primary-strong transition-colors hover:text-primary dark:text-primary"
                  onClick={() => {
                    clearForm(true);
                    setMode('forgot-phone');
                  }}
                >
                  {t('forgotPassword')}
                </button>
                <button
                  type="button"
                  className="text-muted transition-colors hover:text-foreground"
                  onClick={() => {
                    clearForm(true);
                    setMode('register');
                  }}
                >
                  {t('createAccount')}
                </button>
              </div>
            </form>
          ) : null}

          {mode === 'register' ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submitRegister();
              }}
            >
              <Input
                label={t('nameLabel')}
                error={errors.name}
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                leftIcon={<UserRound className="size-4" aria-hidden />}
                required
              />
              <Input
                label={t('phoneLabel')}
                hint={t('phoneHint')}
                error={errors.phone}
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leftIcon={<Phone className="size-4" aria-hidden />}
                maxLength={PHONE_MAX_INPUT}
                required
              />
              <PasswordInput
                label={t('passwordLabel')}
                hint={t('passwordHint')}
                error={errors.password}
                value={password}
                onChange={setPassword}
                show={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                showLabel={t('showPassword')}
                hideLabel={t('hidePassword')}
                autoComplete="new-password"
                required
              />
              <PasswordInput
                label={t('confirmPasswordLabel')}
                error={errors.confirm}
                value={confirm}
                onChange={setConfirm}
                show={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                showLabel={t('showPassword')}
                hideLabel={t('hidePassword')}
                autoComplete="new-password"
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={busy}>
                {busy ? t('registering') : t('registerBtn')}
              </Button>
              <div className="text-center text-sm">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-muted transition-colors hover:text-foreground"
                  onClick={() => {
                    clearForm(true);
                    setMode('login');
                  }}
                >
                  <ArrowLeft aria-hidden className="size-4" />
                  {t('haveAccount')}
                </button>
              </div>
            </form>
          ) : null}

          {mode === 'forgot-phone' ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submitForgotPhone();
              }}
            >
              <Input
                label={t('phoneLabel')}
                hint={t('phoneHint')}
                error={errors.phone}
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leftIcon={<Phone className="size-4" aria-hidden />}
                maxLength={PHONE_MAX_INPUT}
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={busy}>
                {busy ? t('sending') : t('sendCode')}
              </Button>
              <div className="text-center text-sm">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-muted transition-colors hover:text-foreground"
                  onClick={() => {
                    clearForm(true);
                    setResendIn(0);
                    setMode('login');
                  }}
                >
                  <ArrowLeft aria-hidden className="size-4" />
                  {t('loginBtn')}
                </button>
              </div>
            </form>
          ) : null}

          {mode === 'forgot-code' ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submitReset();
              }}
            >
              <p aria-live="polite" className="text-sm text-foreground">
                {t('codeSent', { phone: formatDigits(phone, locale) })}
              </p>
              <Input
                label={t('codeLabel')}
                hint={t('codeHint')}
                error={errors.code}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="••••••"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
                leftIcon={<KeyRound className="size-4" aria-hidden />}
                maxLength={CODE_LENGTH}
                required
              />
              <PasswordInput
                label={t('newPasswordLabel')}
                hint={t('passwordHint')}
                error={errors.password}
                value={password}
                onChange={setPassword}
                show={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                showLabel={t('showPassword')}
                hideLabel={t('hidePassword')}
                autoComplete="new-password"
                required
              />
              <PasswordInput
                label={t('confirmNewPasswordLabel')}
                error={errors.confirm}
                value={confirm}
                onChange={setConfirm}
                show={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                showLabel={t('showPassword')}
                hideLabel={t('hidePassword')}
                autoComplete="new-password"
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={busy}>
                {busy ? t('resetting') : t('resetBtn')}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-muted transition-colors hover:text-foreground"
                  onClick={() => {
                    setCode('');
                    setPassword('');
                    setConfirm('');
                    setErrors({});
                    setResendIn(0);
                    setMode('forgot-phone');
                  }}
                >
                  <ArrowLeft aria-hidden className="size-4" />
                  {t('editNumber')}
                </button>
                {resendIn > 0 ? (
                  <span className="text-muted">
                    {t('resendIn', { seconds: formatDigits(resendIn, locale) })}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="font-medium text-primary-strong transition-colors hover:text-primary dark:text-primary"
                    onClick={() => setResendIn(RESEND_SECONDS)}
                  >
                    {t('resend')}
                  </button>
                )}
              </div>
            </form>
          ) : null}

          <p className="mt-6 border-t border-border pt-4 text-center text-xs text-muted">
            <Lock aria-hidden className="mr-1 inline size-3 align-[-2px]" />
            {t('demoNote')}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

/** Password field with a show/hide toggle button inside the input. */
function PasswordInput({
  label,
  hint,
  error,
  value,
  onChange,
  show,
  onToggle,
  showLabel,
  hideLabel,
  autoComplete,
  required,
}: {
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  showLabel: string;
  hideLabel: string;
  autoComplete: string;
  required?: boolean;
}) {
  return (
    <div className="relative">
      <Input
        label={label}
        hint={hint}
        error={error}
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        leftIcon={<Lock className="size-4" aria-hidden />}
        className="pr-11"
        required={required}
      />
      <button
        type="button"
        aria-label={show ? hideLabel : showLabel}
        aria-pressed={show}
        onClick={onToggle}
        className="absolute right-2 top-[38px] rounded-lg p-2 text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {show ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
      </button>
    </div>
  );
}
