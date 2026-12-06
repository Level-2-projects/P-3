import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../general/hooks/useAuth';
import { Field, btnPrimary, btnSecondary, fieldA11y, inputCls } from '../../general/components/form';import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { Modal, Pill, Segmented, SectionCard, btnDanger, type Tone } from '../../general/components/surface';
import { errorMessage } from '../../lib/apiErrors';
import { contentApi, type KbAdminArticle, type KbStatus } from '../../lib/api';
import { AdminLayout } from './AdminLayout';
import { useKb } from './hooks';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Admin.content;
const cm = enMessages.Pages.Admin.common;
const e = m.errors;
const TONE: Record<KbStatus, Tone> = { draft: 'neutral', pending: 'warning', published: 'success', rejected: 'danger' };

/* ---------------- New article ---------------- */
const schema = z.object({
  question: z.string().trim().min(8, e.question),
  answer: z.string().trim().min(20, e.answer),
  source: z.string().trim().min(3, e.source),
  keywords: z.string(),
});
type FormValues = z.infer<typeof schema>;

const ArticleModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { question: '', answer: '', source: '', keywords: '' },
  });
  const create = useMutation({
    mutationFn: (v: FormValues) =>
      contentApi.createKb({
        question: v.question.trim(),
        answer: v.answer.trim(),
        sourceRef: v.source.trim(),
        keywords: v.keywords.split(',').map((k) => k.trim()).filter(Boolean),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'kb'] });
      reset();
      onClose();
    },
  });
  const close = () => { create.reset(); onClose(); };
  return (
    <Modal
      open={open}
      title={m.form.title}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{cm.cancel}</button>
          <button type="submit" form="create-article" disabled={create.isPending} className={btnPrimary}>{create.isPending ? m.form.submitting : m.form.submit}</button>
        </>
      }
    >
      <form id="create-article" noValidate onSubmit={handleSubmit((v) => create.mutate(v))} className="space-y-space-md">
        <Field label={m.form.question} htmlFor="k-q" required error={errors.question?.message}>
          <input {...register('question')} {...fieldA11y('k-q', !!errors.question)} className={inputCls} autoFocus autoComplete="off" />
        </Field>
        <Field label={m.form.answer} htmlFor="k-a" required error={errors.answer?.message}>
          <textarea {...register('answer')} {...fieldA11y('k-a', !!errors.answer)} rows={5} className={`${inputCls} h-auto py-space-sm`} />
        </Field>
        <div className="grid sm:grid-cols-2 gap-space-md">
          <Field label={m.form.source} htmlFor="k-s" required error={errors.source?.message}>
            <input {...register('source')} {...fieldA11y('k-s', !!errors.source)} className={inputCls} autoComplete="off" />
          </Field>
          <Field label={m.form.keywords} htmlFor="k-k" hint={m.form.keywordsHint}>
            <input {...register('keywords')} id="k-k" className={inputCls} autoComplete="off" />
          </Field>
        </div>
        {create.isError && <ErrorAlert message={errorMessage(create.error)} />}
      </form>
    </Modal>
  );
};

/* ---------------- Detail ---------------- */
const Detail: React.FC<{ article: KbAdminArticle; onDone: () => void }> = ({ article: a, onDone }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState(false);
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'kb'] });
    onDone();
  };
  const review = useMutation({
    mutationFn: (decision: 'approve' | 'reject') => contentApi.reviewKb(a.id, { decision, note: note.trim() || undefined }),
    onSuccess: refresh,
  });
  const submit = useMutation({ mutationFn: () => contentApi.submitKbForReview(a.id), onSuccess: refresh });
  const isAuthor = a.authorId === user?.id;

  const reject = () => {
    if (note.trim().length < 5) return setNoteError(true);
    setNoteError(false);
    review.mutate('reject');
  };

  return (
    <div className="space-y-space-md animate-fade-up">
      <div className="bg-surface-container-lowest rounded-xl shadow-card border border-outline-variant/30 p-space-lg space-y-space-md">
        <div className="flex flex-wrap items-center justify-between gap-space-md">
          <Pill tone={TONE[a.status]}>{m.status[a.status]}</Pill>
          <span className="font-mono text-body-sm text-secondary">v{a.version}</span>
        </div>
        <h2 className="font-title-lg text-title-lg text-on-surface">{a.question}</h2>
        <p className="font-body-md text-body-md text-on-surface whitespace-pre-line bg-surface-container-low rounded-xl p-space-md">{a.answer}</p>
        <dl className="grid sm:grid-cols-2 gap-space-md font-body-sm text-body-sm">
          <div><dt className="text-outline">{m.author}</dt><dd className="text-on-surface">{a.authorName ?? '—'}</dd></div>
          <div><dt className="text-outline">{m.source}</dt><dd className="font-mono text-on-surface">{a.sourceRef ?? '—'}</dd></div>
        </dl>
        {a.keywords && a.keywords.length > 0 && (
          <div className="flex flex-wrap gap-space-xs">{a.keywords.map((k) => <Pill key={k} tone="info">{k}</Pill>)}</div>
        )}
      </div>

      {a.status === 'draft' && (
        <button type="button" disabled={submit.isPending} onClick={() => submit.mutate()} className={btnPrimary}>
          <span className="material-symbols-outlined text-[20px]">send</span>
          {submit.isPending ? m.submitting : m.submit}
        </button>
      )}

      {a.status === 'pending' && (
        <div className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md">
          <Field label={m.review.note} htmlFor="review-note" error={noteError ? m.errors.note : undefined}>
            <textarea id="review-note" value={note} onChange={(ev) => setNote(ev.target.value)} rows={3} className={`${inputCls} h-auto py-space-sm`} />
          </Field>
          {isAuthor && <p className="font-body-sm text-body-sm text-secondary">{m.review.authorHint}</p>}
          <div className="flex flex-wrap gap-space-sm">
            <button type="button" disabled={isAuthor || review.isPending} onClick={() => review.mutate('approve')} className={btnPrimary}>
              <span className="material-symbols-outlined text-[20px]">check</span>
              {review.isPending && review.variables === 'approve' ? m.review.approving : m.review.approve}
            </button>
            <button type="button" disabled={isAuthor || review.isPending} onClick={reject} className={btnDanger}>
              <span className="material-symbols-outlined text-[20px]">close</span>
              {review.isPending && review.variables === 'reject' ? m.review.rejecting : m.review.reject}
            </button>
          </div>
        </div>
      )}
      {(review.isError || submit.isError) && <ErrorAlert message={errorMessage(review.error ?? submit.error)} />}
    </div>
  );
};

/* ---------------- Page ---------------- */
export const ContentReview: React.FC = () => {
  const [tab, setTab] = useState<'pending' | 'draft' | 'published'>('pending');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const pending = useKb('pending');
  const list = useKb(tab);
  const items = list.data ?? [];
  const article = items.find((a) => a.id === selectedId) ?? null;

  return (
    <AdminLayout>
      <PageHeading
        icon="menu_book"
        badge={m.badge}
        title={m.title}
        subtitle={m.subtitle}
        action={
          <button type="button" onClick={() => setCreating(true)} className={btnPrimary}>
            <span className="material-symbols-outlined text-[20px]">add</span>
            {m.newArticle}
          </button>
        }
      />

      <div className="grid lg:grid-cols-[24rem_1fr] gap-gutter items-start">
        <SectionCard
          title={m.tabs[tab]}
          icon="article"
          action={
            <Segmented
              value={tab}
              onChange={(v) => { setTab(v); setSelectedId(null); }}
              options={[
                { value: 'pending', label: m.tabs.pending, count: pending.data?.length },
                { value: 'draft', label: m.tabs.draft },
                { value: 'published', label: m.tabs.published },
              ]}
            />
          }
        >
          {list.isLoading ? (
            <ListSkeleton />
          ) : list.isError ? (
            <ErrorAlert message={errorMessage(list.error)} retryLabel={cm.retry} onRetry={() => void list.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState icon="inbox" title={m.emptyTitle} body={m.emptyBody} />
          ) : (
            <ul className="space-y-space-sm">
              {items.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(a.id)}
                    aria-current={a.id === selectedId ? 'true' : undefined}
                    className={`w-full text-start p-space-md rounded-xl border transition-all space-y-space-xs ${
                      a.id === selectedId ? 'border-primary-container bg-primary-fixed/30 shadow-sm' : 'border-outline-variant/40 hover:bg-surface-container-low'
                    }`}
                  >
                    <p className="font-label-lg text-label-lg text-on-surface line-clamp-2">{a.question}</p>
                    <p className="font-body-sm text-body-sm text-secondary">{a.authorName ?? '—'} · v{a.version}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <section>
          {article ? (
            <Detail key={article.id} article={article} onDone={() => setSelectedId(null)} />
          ) : (
            <EmptyState icon="touch_app" title={m.pickTitle} body={m.pickBody} />
          )}
        </section>
      </div>

      <ArticleModal open={creating} onClose={() => setCreating(false)} />
    </AdminLayout>
  );
};