import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  assistantApi,
  isApiError,
  newIdempotencyKey,
  redactIdentifiers,
  type AssistantReply,
  type AssistantRole,
} from '../../lib/api';
import { Pill } from '../components/surface';
import arMessages from '../../../messages/ar/assistant.json';
import { ActionCard } from './ActionCard';
import { queryErrorMessage, runQuery, type QueryResult } from './queryRunner';

/** Screens where the floating assistant must not appear. */
const HIDDEN_PREFIXES = ['/login', '/doctor/print'];

/**
 * The bot's request flow asks for the patient national ID and name inside the chat.
 * SAD 5.7 / 11.4 say identifiers never go to the bot, so this is OFF and the panel strips them.
 * With it off, the "patient_id" step of the flow cannot be completed from the chat.
 * Turning it on sends the 14 digits to the bot (the bot does not log that step).
 */
const SEND_PATIENT_STEP_DIGITS = false;

const m = arMessages.assistant;

const newSessionId = () => `ws_${newIdempotencyKey()}`;

type Msg =
  | { id: number; from: 'user'; text: string }
  | { id: number; from: 'error'; text: string }
  | { id: number; from: 'bot'; reply: AssistantReply; state?: 'loading' | 'done' | 'error'; result?: QueryResult; error?: string };

const URL_RE = /(https?:\/\/[^\s؛،)]+)/g;
const Linkified: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(URL_RE).map((part, i) =>
      i % 2 === 1 ? (
        <a key={i} href={part} target="_blank" rel="noopener noreferrer" dir="ltr" className="break-all text-primary underline">
          {part}
        </a>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      ),
    )}
  </>
);

const errorText = (err: unknown): string => {
  if (isApiError(err)) {
    if (err.isRateLimited) return m.errors.rateLimited;
    if (err.status === 422) return m.errors.rejected;
    if (err.isNetwork) return m.errors.network;
  }
  return m.errors.generic;
};

const ResultList: React.FC<{ state?: 'loading' | 'done' | 'error'; result?: QueryResult; error?: string }> = ({ state, result, error }) => {
  if (state === 'loading') {
    return (
      <div className="space-y-space-xs" aria-busy="true">
        <div className="h-9 animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
        <div className="h-9 animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
      </div>
    );
  }
  if (state === 'error') {
    return <p role="alert" className="rounded-lg bg-error-container px-space-md py-space-sm font-body-sm text-body-sm text-on-error-container">{error}</p>;
  }
  if (!result) return null;
  return (
    <div className="space-y-space-xs">
      {result.rows.map((r) => (
        <div key={r.key} className="flex items-center justify-between gap-space-sm rounded-lg bg-surface-container-low px-space-md py-space-sm">
          <div className="min-w-0">
            <p className="truncate font-label-lg text-label-md text-on-surface">{r.title}</p>
            {r.detail && <p className="font-body-sm text-body-sm text-secondary">{r.detail}</p>}
          </div>
          {r.badge && <Pill tone="info">{r.badge}</Pill>}
        </div>
      ))}
      {result.note && <p className="font-body-sm text-body-sm text-secondary">{result.note}</p>}
    </div>
  );
};

export const AssistantPanel: React.FC = () => {
  const { pathname } = useLocation();
  const { user, isLoading } = useAuth();

  const botRole: AssistantRole = !user
    ? 'visitor'
    : user.role === 'treating_doctor' || user.role === 'blood_bank_manager'
      ? user.role
      : 'other_staff';

  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');

  const sessionRef = useRef(newSessionId());
  const abortRef = useRef<AbortController | null>(null);
  const startedRef = useRef(false);
  const roleRef = useRef(botRole);
  const lastReplyRef = useRef<AssistantReply | null>(null);
  const idRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const nextId = () => ++idRef.current;
  const patchBot = (id: number, patch: Partial<Extract<Msg, { from: 'bot' }>>) =>
    setMsgs((list) => list.map((m) => (m.id === id && m.from === 'bot' ? { ...m, ...patch } : m)));

  const ask = useCallback(
    async (p: { message?: string; choice?: string; label?: string }) => {
      abortRef.current?.abort();
      const ctl = new AbortController();
      abortRef.current = ctl;

      const step = lastReplyRef.current?.flow?.step;
      const patientStep = step === 'patient_id' || step === 'patient_name';

      if (p.message !== undefined) {
        const shown = patientStep ? '••••••••' : redactIdentifiers(p.message).text;
        setMsgs((list) => [...list, { id: nextId(), from: 'user', text: shown }]);
      } else if (p.label) {
        const label = p.label;
        setMsgs((list) => [...list, { id: nextId(), from: 'user', text: label }]);
      }

      setBusy(true);
      try {
        const { reply } = await assistantApi.ask(
          {
            sessionId: sessionRef.current,
            role: botRole,
            message: p.message,
            choice: p.choice,
            allowDigits: SEND_PATIENT_STEP_DIGITS && step === 'patient_id',
          },
          ctl.signal,
        );
        if (ctl.signal.aborted) return;
        lastReplyRef.current = reply;

        const id = nextId();
        setMsgs((list) => [...list, { id, from: 'bot', reply, state: reply.query ? 'loading' : undefined }]);

        const query = reply.query;
        if (query) {
          runQuery(query, ctl.signal)
            .then((result) => patchBot(id, { state: 'done', result }))
            .catch((err) => {
              if (ctl.signal.aborted) return;
              patchBot(id, { state: 'error', error: queryErrorMessage(err, query.tool) });
            });
        }
      } catch (err) {
        if (ctl.signal.aborted || (isApiError(err) && err.isAborted)) return;
        setMsgs((list) => [...list, { id: nextId(), from: 'error', text: errorText(err) }]);
      } finally {
        if (abortRef.current === ctl) setBusy(false);
      }
    },
    [botRole],
  );

  // A different login means a different role, so start a fresh conversation.
  useEffect(() => {
    if (roleRef.current === botRole) return;
    roleRef.current = botRole;
    abortRef.current?.abort();
    sessionRef.current = newSessionId();
    startedRef.current = false;
    lastReplyRef.current = null;
    setMsgs([]);
    setBusy(false);
  }, [botRole]);

  // Greeting + menu the first time the panel opens.
  useEffect(() => {
    if (!open || isLoading || startedRef.current) return;
    startedRef.current = true;
    void ask({});
  }, [open, isLoading, ask]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs, busy]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;

  const lastBotIdx = msgs.reduce((acc, m, i) => (m.from === 'bot' ? i : acc), -1);
  const lastBot = lastBotIdx >= 0 ? msgs[lastBotIdx] : null;
  const flow = lastBot && lastBot.from === 'bot' ? lastBot.reply.flow : null;
  const expectsText = lastBot && lastBot.from === 'bot' ? lastBot.reply.expects_text : false;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = draft.trim();
    if (!t || busy) return;
    setDraft('');
    void ask({ message: t });
  };

  return (
    <div className="fixed bottom-space-lg end-space-lg z-40 flex flex-col items-end gap-space-sm print:hidden">
      {open && (
        <section
          role="dialog"
          aria-label={m.title}
          dir="rtl"
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          className="flex h-[min(34rem,calc(100vh-7rem))] w-[min(24rem,calc(100vw-2rem))] animate-scale-in flex-col overflow-hidden rounded-xl border border-outline-variant/40 bg-surface-container-lowest shadow-pop motion-reduce:animate-none"
        >
          <header className="bg-gradient-to-br from-primary-container to-primary p-space-md text-on-primary">
            <div className="flex items-center justify-between gap-space-sm">
              <div className="min-w-0">
                <h2 className="font-title-md text-title-md">{m.title}</h2>
                <p className="font-body-sm text-body-sm text-on-primary-container">{m.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={m.close}
                className="h-9 w-9 shrink-0 rounded-lg hover:bg-on-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-primary/60"
              >
                <span className="material-symbols-outlined text-[22px]">close</span>
              </button>
            </div>
            {flow && (
              <div
                className="mt-space-sm h-1 overflow-hidden rounded-full bg-on-primary/20"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={flow.steps_total}
                aria-valuenow={flow.step_no}
              >
                <div className="h-full rounded-full bg-on-primary" style={{ width: `${(flow.step_no / flow.steps_total) * 100}%` }} />
              </div>
            )}
          </header>

          <div className="flex flex-1 flex-col gap-space-sm overflow-y-auto p-space-md" aria-live="polite">
            {msgs.map((m, i) => {
              if (m.from === 'user') {
                return (
                  <p key={m.id} className="max-w-[85%] self-start whitespace-pre-line rounded-xl rounded-ss-sm bg-primary-container px-space-md py-space-sm font-body-md text-body-md text-on-primary">
                    {m.text}
                  </p>
                );
              }
              if (m.from === 'error') {
                return (
                  <p key={m.id} role="alert" className="self-end rounded-xl bg-error-container px-space-md py-space-sm font-body-sm text-body-sm text-on-error-container">
                    {m.text}
                  </p>
                );
              }
              const { reply } = m;
              const active = i === lastBotIdx && !busy;
              return (
                <div key={m.id} className="flex max-w-[92%] flex-col gap-space-sm self-end">
                  <p
                    className={`whitespace-pre-line rounded-xl rounded-se-sm px-space-md py-space-sm font-body-md text-body-md ${
                      reply.handoff ? 'bg-error-container text-on-error-container' : 'bg-surface-container text-on-surface'
                    }`}
                  >
                    <Linkified text={reply.text} />
                  </p>
                  <ResultList state={m.state} result={m.result} error={m.error} />
                  {reply.cards.map((c, ci) => (
                    <ActionCard key={ci} card={c} onOpen={() => setOpen(false)} />
                  ))}
                  {reply.choices.length > 0 && (
                    <div className="flex flex-wrap gap-space-xs">
                      {reply.choices.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          disabled={!active}
                          onClick={() => void ask({ choice: c.value, label: c.label })}
                          className="min-h-11 rounded-lg border border-outline-variant bg-surface-container-lowest px-space-md font-label-md text-label-md text-on-surface transition-all hover:border-primary-container hover:bg-primary-fixed/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container/40 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {busy && (
              <div className="flex gap-1 self-end rounded-xl bg-surface-container px-space-md py-space-md" aria-label={m.typing}>
                {[0, 1, 2].map((d) => (
                  <span key={d} className="h-2 w-2 animate-pulse rounded-full bg-outline motion-reduce:animate-none" style={{ animationDelay: `${d * 150}ms` }} />
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={submit} className="flex items-center gap-space-sm border-t border-outline-variant/40 bg-surface-container-low/60 p-space-sm">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={500}
              disabled={busy}
              aria-label={m.inputLabel}
              placeholder={expectsText ? m.placeholderText : m.placeholder}
              className="h-11 min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-space-md font-body-md text-body-md placeholder:text-outline focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              aria-label={m.send}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-container text-on-primary transition-all hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="material-symbols-outlined rtl:-scale-x-100 text-[22px]">send</span>
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? m.closeAssistant : m.openAssistant}
        title={arMessages.assistant.buttonTitle}
        className={`flex h-14 w-14 items-center justify-center rounded-full shadow-pop transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container/40 ${
          open
            ? 'bg-primary-container text-on-primary hover:bg-primary'
            : 'border border-outline-variant/40 bg-surface-container-lowest hover:bg-surface-container'
        }`}
      >
        {open ? (
          <span className="material-symbols-outlined text-[28px]">close</span>
        ) : (
          <img src="/chatbot.svg" alt="" aria-hidden="true" className="h-9 w-9 object-contain" />
        )}
      </button>
    </div>
  );
};

export default AssistantPanel;                    