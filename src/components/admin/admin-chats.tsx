'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { MessagesSquare, SendHorizonal, UserRound, XCircle } from 'lucide-react';
import { Badge, Button, Card, CardContent, EmptyState, Input, SkeletonCards, Textarea } from '@/components/ui';
import {
  closeChatSession,
  getChatMessages,
  getChatSession,
  getChatSessions,
  markChatReadByAgent,
  sendChatMessage,
  subscribeToChats,
} from '@/lib/api';
import { formatDigits } from '@/lib/digits';
import { cn } from '@/lib/utils';
import type { Locale } from '@/i18n/config';
import type { ChatMessage, ChatSession } from '@/types';

/** ISO timestamp -> locale digits, e.g. "09:41" / "০৯:৪১". */
function timeLabel(iso: string, locale: Locale): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return formatDigits(`${hh}:${mm}`, locale);
}

export function AdminChats() {
  const t = useTranslations('admin.chat');
  const locale = useLocale() as Locale;

  const [sessions, setSessions] = useState<ChatSession[] | null>(null);
  const [previews, setPreviews] = useState<Map<string, ChatMessage[]>>(new Map());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const scrollerRef = useRef<HTMLDivElement>(null);

  const loadSessions = useCallback(async () => {
    const list = await getChatSessions();
    setSessions(list);
    // Last-message previews for the queue (parallel, cheap for demo volumes).
    const previews = await Promise.all(list.map((s) => getChatMessages(s.id)));
    const byId = new Map<string, ChatMessage[]>();
    list.forEach((s, i) => byId.set(s.id, previews[i] ?? []));
    setPreviews(byId);
    return list;
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    const [session, msgs] = await Promise.all([getChatSession(id), getChatMessages(id)]);
    setSelected(session);
    setMessages(msgs);
    if (session) await markChatReadByAgent(id);
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  // Live updates from any tab: refresh the queue and, if open, the conversation.
  useEffect(() => {
    const unsubscribe = subscribeToChats(() => {
      void (async () => {
        const list = await loadSessions();
        if (selectedId) {
          // Re-read from the fresh list so status changes show immediately.
          const fresh = list.find((s) => s.id === selectedId) ?? null;
          setSelected(fresh);
          setMessages(await getChatMessages(selectedId));
        }
      })();
    });
    return unsubscribe;
  }, [loadSessions, selectedId]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, selectedId]);

  const openSession = async (id: string) => {
    setSelectedId(id);
    setDraft('');
    await loadConversation(id);
  };

  const reply = async () => {
    if (!selectedId || selected?.status === 'closed' || !draft.trim()) return;
    const text = draft;
    setDraft('');
    await sendChatMessage(selectedId, 'agent', text);
    await loadConversation(selectedId);
  };

  const closeSession = async () => {
    if (!selectedId) return;
    await closeChatSession(selectedId);
    await loadSessions();
    await loadConversation(selectedId);
  };

  const closed = selected?.status === 'closed';

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy dark:text-foreground">{t('title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[320px_1fr]">
        {/* Queue */}
        <Card className={cn('h-fit', selectedId && 'hidden lg:block')}>
          <CardContent className="p-3">
            <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-muted">{t('queue')}</p>
            {sessions === null ? (
              <SkeletonCards count={3} />
            ) : sessions.length === 0 ? (
              <EmptyState
                icon={<MessagesSquare className="size-8" />}
                title={t('noSessions')}
              />
            ) : (
              <ul className="space-y-1.5">
                {sessions.map((s) => {
                  const isActive = s.id === selectedId;
                  const thread = previews.get(s.id) ?? [];
                  const preview = thread.length > 0 ? thread[thread.length - 1] : undefined;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => void openSession(s.id)}
                        aria-current={isActive ? 'true' : undefined}
                        className={cn(
                          'w-full rounded-xl border px-3 py-2.5 text-left transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isActive
                            ? 'border-primary bg-primary-soft'
                            : 'border-border bg-surface hover:border-primary/40',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-navy dark:text-foreground">
                            {s.patientName}
                          </span>
                          <Badge variant={s.status === 'open' ? 'success' : 'neutral'}>
                            {s.status === 'open' ? t('statusOpen') : t('statusClosed')}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {preview ? preview.text : s.contextProblem}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-muted">{timeLabel(s.lastMessageAt, locale)}</span>
                          {s.agentUnread > 0 ? (
                            <Badge variant="danger">{formatDigits(String(s.agentUnread), locale)}</Badge>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Conversation */}
        <Card className={cn(!selectedId && 'hidden lg:block')}>
          <CardContent className="flex h-full min-h-[420px] flex-col p-0">
            {!selected ? (
              <div className="flex flex-1 items-center justify-center p-6">
                <EmptyState icon={<MessagesSquare className="size-8" />} title={t('selectHint')} />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-strong dark:text-primary"
                    >
                      <UserRound className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy dark:text-foreground">
                        {selected.patientName}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {t('phoneLabel')}: {formatDigits(selected.phone, locale)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={closed ? 'neutral' : 'success'}>
                      {closed ? t('statusClosed') : t('statusOpen')}
                    </Badge>
                    {!closed ? (
                      <Button type="button" variant="outline" size="sm" onClick={() => void closeSession()}>
                        <XCircle aria-hidden className="size-4" />
                        {t('closeChat')}
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="border-b border-border bg-background px-4 py-2">
                  <p className="text-xs text-muted">
                    <span className="font-medium">{t('problemLabel')}: </span>
                    {selected.contextProblem}
                  </p>
                </div>

                <div ref={scrollerRef} className="max-h-[420px] flex-1 space-y-3 overflow-y-auto px-4 py-4">
                  {messages.map((message) => {
                    const mine = message.from === 'agent';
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
                            {mine ? t('youLabel') : selected.patientName} · {timeLabel(message.at, locale)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {closed ? (
                  <div className="border-t border-border px-4 py-3">
                    <p className="text-sm text-muted">{t('closedNote')}</p>
                  </div>
                ) : (
                  <div className="flex items-end gap-2 border-t border-border px-4 py-3">
                    <Textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={t('replyPlaceholder')}
                      rows={2}
                      aria-label={t('replyPlaceholder')}
                      className="min-h-11"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void reply();
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => void reply()}
                      disabled={!draft.trim()}
                      aria-label={t('replyPlaceholder')}
                    >
                      <SendHorizonal aria-hidden className="size-4" />
                      <span className="sr-only sm:not-sr-only">{t('replyPlaceholder')}</span>
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
