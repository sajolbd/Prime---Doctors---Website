'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft, KeyRound, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { getCurrentUser, login } from '@/lib/api';
import { formatDigits } from '@/lib/digits';
import type { Locale } from '@/i18n/config';

const PHONE_RE = /^01\d{9}$/;
const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

/**
 * Demo phone+OTP login. OTP is fixed (123456). After a successful login the
 * user is sent back to `?next=<path>` so a gated booking continues where it
 * stopped.
 */
export function LoginView() {
  const t = useTranslations('login');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = useLocale() as Locale;

  const nextPath = searchParams.get('next') || '/my-appointments';

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const otpRef = useRef<HTMLInputElement>(null);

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

  const sendOtp = async () => {
    if (!PHONE_RE.test(phone.trim())) {
      setError(t('phoneInvalid'));
      return;
    }
    setBusy(true);
    setError(null);
    // Demo: any valid number "receives" the fixed code after a short pause.
    await new Promise((resolve) => setTimeout(resolve, 450));
    setStep('otp');
    setResendIn(RESEND_SECONDS);
    setBusy(false);
    setTimeout(() => otpRef.current?.focus(), 50);
  };

  const verify = async () => {
    if (otp.replace(/\D/g, '').length !== OTP_LENGTH) {
      setError(t('otpInvalid'));
      return;
    }
    setBusy(true);
    setError(null);
    const user = await login(phone.trim(), otp.replace(/\D/g, ''));
    setBusy(false);
    if (!user) {
      setError(t('otpInvalid'));
      return;
    }
    toast.success(t('loginSuccess'));
    router.replace(nextPath);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <Card>
        <CardContent className="p-6 sm:p-8">
          <h1 className="text-xl font-bold text-navy dark:text-foreground sm:text-2xl">{t('title')}</h1>
          <p className="mt-2 text-sm text-muted">{t('subtitle')}</p>

          {step === 'phone' ? (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void sendOtp();
              }}
            >
              <Input
                label={t('phoneLabel')}
                hint={t('phoneHint')}
                error={error ?? undefined}
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leftIcon={<Phone className="size-4" aria-hidden />}
                maxLength={11}
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={busy}>
                {busy ? t('sending') : t('sendOtp')}
              </Button>
            </form>
          ) : (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void verify();
              }}
            >
              <p aria-live="polite" className="text-sm text-foreground">
                {t('otpSent', { phone: formatDigits(phone, locale) })}
              </p>
              <Input
                ref={otpRef}
                label={t('otpLabel')}
                hint={t('otpHint')}
                error={error ?? undefined}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="••••••"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH))}
                leftIcon={<KeyRound className="size-4" aria-hidden />}
                maxLength={OTP_LENGTH}
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={busy}>
                {busy ? t('verifying') : t('verify')}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-muted transition-colors hover:text-foreground"
                  onClick={() => {
                    setStep('phone');
                    setOtp('');
                    setError(null);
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
                    onClick={() => {
                      setResendIn(RESEND_SECONDS);
                      setError(null);
                    }}
                  >
                    {t('resend')}
                  </button>
                )}
              </div>
            </form>
          )}

          <p className="mt-6 border-t border-border pt-4 text-center text-xs text-muted">
            {tCommon('appName')} — {t('otpHint')}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
