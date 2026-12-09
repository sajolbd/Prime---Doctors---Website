'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { MessagesSquare, SendHorizonal, Siren } from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Textarea } from '@/components/ui';
import {
  getChatMessages,
  getChatSession,
  sendChatMessage,
  startChatSession,
  subscribeToChats,
  suggestSpeciality,
} from '@/lib/api';
import { formatDigits } from '@/lib/digits';
import type { Locale } from '@/i18n/config';
import type { ChatMessage, ChatSession } from '@/types';

const SESSION_KEY = 'pd_chat_session_id';
const PHONE_RE = /^01\d{9}$/;

/** ISO timestamp -> locale digits, e.g. "09:41" / "০৯:৪১". */
function timeLabel(iso: string, locale: Locale): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return formatDigits(`${hh}:${mm}`, locale);
}

export function CounsellingChat() {
  const t = useTranslations('chat');
  const locale = useLocale() as Locale;
  const searchParams = useSearchParams();

  const [session, setSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);

  // Entry form state (prefilled from counselling result query params).
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [problem, setProblem] = useState(searchParams.get('problem') ?? '');
  const [errors, setErrors] = useState<{ name?: string; phone?: string; problem?: string }>({});
  const [busy, setBusy] = useState(false);
  const [emergency, setEmergency] = useState(false);

  const [draft, setDraft] = useState('');
  const scrollerRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async (sessionId: string) => {
    const [nextSession, nextMessages] = await Promise.all([getChatSession(sessionId), getChatMessages(sessionId)]);
    if (nextSession) setSession(nextSession);
    setMessages(nextMessages);
  }, []);

  // Restore an in-progress conversation (survives page refresh).
  useEffect(() => {
    const savedId = window.localStorage.getItem(SESSION_KEY);
    if (!savedId) return;
    let active = true;
    void (async () => {
      const saved = await getChatSession(savedId);
      if (!active) return;
      if (saved) {
        setSession(saved);
        await refresh(savedId);
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    })();
    return () => {
      active = false;
    };
  }, [refresh]);

  // Live updates: admin replies and status changes from any tab.
  useEffect(() => {
    const unsubscribe = subscribeToChats(() => {
      const current = window.localStorage.getItem(SESSION_KEY);
      if (current) void refresh(current);
    });
    return unsubscribe;
  }, [refresh]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const submitEntry = async () => {
    const nextErrors: typeof errors = {};
    if (name.trim().length < 2) nextErrors.name = t('validationName');
    if (!PHONE_RE.test(phone.trim())) nextErrors.phone = t('validationPhone');
    if (problem.trim().length < 3) nextErrors.problem = t('validationProblem');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      // Safety check first: emergency keywords stop the chat start and show
      // urgent-care guidance instead.
      const suggestion = await suggestSpeciality(problem);
      if (suggestion.emergency) {
        setEmergency(true);
        return;
      }
      setEmergency(false);
      const greetingText = t('greeting');
      const { session: newSession } = await startChatSession({
        patientName: name,
        phone,
        specialityId: searchParams.get('specialityId') ?? suggestion.specialityId ?? undefined,
        problem,
        greetingText,
      });
      window.localStorage.setItem(SESSION_KEY, newSession.id);
      setSession(newSession);
      await refresh(newSession.id);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!session || session.status === 'closed' || !draft.trim()) return;
    const text = draft;
    setDraft('');
    await sendChatMessage(session.id, 'patient', text);
    await refresh(session.id);
  };

  const startNew = () => {
    window.localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setMessages(null);
    setErrors({});
  };

  const closed = session?.status === 'closed';

  return (
    <div className="space-y-4">
      {!session && emergency ? (
        <div
          role="alert"
          className="rounded-2xl border border-danger/40 bg-danger/10 p-4"
        >
          <div className="flex items-start gap-3">
            <Siren aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
            <div>
              <p className="text-sm font-bold text-danger">{t('emergencyTitle')}</p>
              <p className="mt-1 text-sm text-foreground">{t('emergencyDesc')}</p>
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setEmergency(false)}>
                {t('emergencyEdit')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {!session ? (
        <Card>
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span
                aria-hidden
                className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary"
              >
                <MessagesSquare className="size-6" />
              </span>
              <div>
                <h1 className="text-lg font-bold text-navy dark:text-foreground sm:text-xl">{t('title')}</h1>
                <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <Input
                label={t('nameLabel')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={errors.name}
                autoComplete="name"
              />
              <Input
                label={t('phoneLabel')}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={errors.phone}
                inputMode="numeric"
                placeholder="01XXXXXXXXX"
                autoComplete="tel"
              />
              <Textarea
                label={t('contextLabel')}
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                error={errors.problem}
                rows={3}
              />
              <Button type="button" variant="primary" fullWidth onClick={submitEntry} disabled={busy}>
                <MessagesSquare aria-hidden className="size-4" />
                {busy ? t('starting') : t('start')}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy dark:text-foreground">{t('title')}</p>
                <p className="text-xs text-muted">{t('liveHint')}</p>
              </div>
              <Badge variant={closed ? 'neutral' : 'success'}>
                {closed ? t('statusClosed') : t('statusOpen')}
              </Badge>
            </div>

            <div ref={scrollerRef} className="max-h-96 space-y-3 overflow-y-auto px-4 py-4">
              {(messages ?? []).map((message) => {
                const mine = message.from === 'patient';
                return (
                  <div key={message.id} className={mine ? 'flex justify-end' : 'flex justify-start'}>
                    <div
                      className={
                        mine
                          ? 'max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-sm text-white'
                          : 'max-w-[85%] rounded-2xl rounded-bl-md border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground'
                      }
                    >
                      <p className="whitespace-pre-wrap">{message.text}</p>
                      <p
                        className={
                          mine
                            ? 'mt-1 text-right text-[10px] text-white/70'
                            : 'mt-1 text-right text-[10px] text-muted'
                        }
                      >
                        {mine ? t('youLabel') : t('teamLabel')} · {timeLabel(message.at, locale)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {closed ? (
              <div className="border-t border-border px-4 py-3">
                <p className="text-sm text-muted">{t('closedBanner')}</p>
                <Button type="button" variant="outline" size="sm" className="mt-2" onClick={startNew}>
                  {t('newChat')}
                </Button>
              </div>
            ) : (
              <div className="flex items-end gap-2 border-t border-border px-4 py-3">
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t('placeholder')}
                  rows={2}
                  aria-label={t('placeholder')}
                  className="min-h-11"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => void send()}
                  disabled={!draft.trim()}
                  aria-label={t('send')}
                >
                  <SendHorizonal aria-hidden className="size-4" />
                  <span className="sr-only sm:not-sr-only">{t('send')}</span>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-xs text-muted">{t('disclaimer')}</p>
      </div>
    </div>
  );
}
