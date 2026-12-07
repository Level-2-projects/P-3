import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../general/hooks/useAuth';
import { Field, btnPrimary, btnSecondary, fieldA11y, inputCls } from '../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { DataTable, Modal, Pill, Segmented, SearchInput, SectionCard, type Tone } from '../../general/components/surface';
import { errorMessage } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import { policyApi, type PolicyDraft, type PolicyParameter } from '../../lib/api';
import { AdminLayout } from './AdminLayout';
import { useActivePolicy, usePolicyDrafts } from './hooks';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Admin.policies;
const cm = enMessages.Pages.Admin.common;
const e = m.errors;

const VERIF: Record<string, Tone> = { unverified: 'warning', source_found: 'info', approved: 'success' };
const TIGHTEN_ICON = { up: 'north', down: 'south', narrow: 'unfold_less', add_only: 'add_circle', none: 'remove' } as const;
const key = (p: { code: string; appliesTo?: string | null }) => `${p.code}|${p.appliesTo ?? ''}`;
const limit = (p: PolicyParameter) =>
  p.minHard != null && p.maxHard != null ? `${p.minHard} – ${p.maxHard}` : p.minHard != null ? `≥ ${p.minHard}` : p.maxHard != null ? `≤ ${p.maxHard}` : m.noLimit;

/* ---------------- Propose change ---------------- */
const proposeSchema = z.object({
  param: z.string().min(1, e.param),
  value: z.string().trim().min(1, e.value),
  reason: z.string().trim().min(10, e.reason),
});
type ProposeValues = z.infer<typeof proposeSchema>;

const ProposeModal: React.FC<{ open: boolean; onClose: () => void; params: PolicyParameter[] }> = ({ open, onClose, params }) => {
  const queryClient = useQueryClient();
  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<ProposeValues>({
    resolver: zodResolver(proposeSchema),
    defaultValues: { param: '', value: '', reason: '' },
  });
  const selected = params.find((p) => key(p) === watch('param'));
  const create = useMutation({
    mutationFn: (v: ProposeValues) => {
      const p = params.find((x) => key(x) === v.param)!;
      return policyApi.createDraft({ changeReason: v.reason.trim(), changes: [{ code: p.code, appliesTo: p.appliesTo ?? null, value: v.value.trim() }] });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'policy'] });
      reset();
      onClose();
    },
  });
  const close = () => { create.reset(); onClose(); };
  return (
    <Modal
      open={open}
      title={m.form.title}
      subtitle={m.form.subtitle}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{cm.cancel}</button>
          <button type="submit" form="propose-policy" disabled={create.isPending} className={btnPrimary}>{create.isPending ? m.form.submitting : m.form.submit}</button>
        </>
      }
    >
      <form id="propose-policy" noValidate onSubmit={handleSubmit((v) => create.mutate(v))} className="space-y-space-md">
        <Field label={m.form.parameter} htmlFor="p-param" required error={errors.param?.message}>
          <select {...register('param')} {...fieldA11y('p-param', !!errors.param)} className={`${inputCls} font-mono`}>
            <option value="">{m.form.select}</option>
            {params.map((p) => <option key={key(p)} value={key(p)}>{p.code}{p.appliesTo ? ` (${p.appliesTo})` : ''}</option>)}
          </select>
        </Field>
        {selected && (
          <div className="grid grid-cols-3 gap-space-sm bg-surface-container-low rounded-xl p-space-md font-body-sm text-body-sm">
            <div><p className="text-outline">{m.form.current}</p><p className="font-mono text-on-surface">{selected.value} {selected.unit}</p></div>
            <div><p className="text-outline">{m.form.limit}</p><p className="font-mono text-on-surface">{limit(selected)}</p></div>
            <div><p className="text-outline">{m.cols.tighten}</p><p className="text-on-surface flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">{TIGHTEN_ICON[selected.tighten]}</span>{m.tighten[selected.tighten]}</p></div>
          </div>
        )}
        <Field label={m.form.newValue} htmlFor="p-value" required hint={m.form.hint} error={errors.value?.message}>
          <input {...register('value')} {...fieldA11y('p-value', !!errors.value)} className={`${inputCls} font-mono`} autoComplete="off" />
        </Field>
        <Field label={m.form.reason} htmlFor="p-reason" required error={errors.reason?.message}>
          <textarea {...register('reason')} {...fieldA11y('p-reason', !!errors.reason)} rows={3} className={`${inputCls} h-auto py-space-sm`} />
        </Field>
        {create.isError && <ErrorAlert message={errorMessage(create.error)} />}
      </form>
    </Modal>
  );
};

/* ---------------- Sign-off ---------------- */
const signSchema = z.object({ name: z.string().trim().min(3, e.signoffName), ref: z.string().trim().min(3, e.signoffRef) });
type SignValues = z.infer<typeof signSchema>;

const SignoffModal: React.FC<{ draft: PolicyDraft | null; onClose: () => void }> = ({ draft, onClose }) => {
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<SignValues>({ resolver: zodResolver(signSchema), defaultValues: { name: '', ref: '' } });
  const sign = useMutation({
    mutationFn: (v: SignValues) => policyApi.signoffDraft(draft!.id, { clinicalSignoffName: v.name.trim(), clinicalSignoffRef: v.ref.trim() }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'policy'] });
      reset();
      onClose();
    },
  });
  const close = () => { sign.reset(); onClose(); };
  return (
    <Modal
      open={!!draft}
      title={m.signoffForm.title}
      subtitle={draft ? `v${draft.versionNo}` : undefined}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{cm.cancel}</button>
          <button type="submit" form="signoff" disabled={sign.isPending} className={btnPrimary}>{sign.isPending ? m.signoffForm.submitting : m.signoffForm.submit}</button>
        </>
      }
    >
      <form id="signoff" noValidate onSubmit={handleSubmit((v) => sign.mutate(v))} className="space-y-space-md">
        <Field label={m.signoffForm.name} htmlFor="s-name" required error={errors.name?.message}>
          <input {...register('name')} {...fieldA11y('s-name', !!errors.name)} className={inputCls} autoFocus autoComplete="off" />
        </Field>
        <Field label={m.signoffForm.ref} htmlFor="s-ref" required error={errors.ref?.message}>
          <input {...register('ref')} {...fieldA11y('s-ref', !!errors.ref)} className={`${inputCls} font-mono`} autoComplete="off" />
        </Field>
        {sign.isError && <ErrorAlert message={errorMessage(sign.error)} />}
      </form>
    </Modal>
  );
};

/* ---------------- Draft card ---------------- */
const Stepper: React.FC<{ steps: { label: string; done: boolean }[] }> = ({ steps }) => (
  <ol className="flex items-center gap-space-xs overflow-x-auto">
    {steps.map((s, i) => (
      <li key={s.label} className="flex items-center gap-space-xs">
        <span className={`flex items-center gap-1 font-label-sm text-label-sm px-space-sm py-0.5 rounded-full ${s.done ? 'bg-success-container text-success' : 'bg-surface-container text-secondary'}`}>
          <span className="material-symbols-outlined text-[14px]">{s.done ? 'check_circle' : 'radio_button_unchecked'}</span>
          {s.label}
        </span>
        {i < steps.length - 1 && <span aria-hidden="true" className="w-4 h-px bg-outline-variant" />}
      </li>
    ))}
  </ol>
);

const DraftCard: React.FC<{ draft: PolicyDraft; onSignoff: (d: PolicyDraft) => void }> = ({ draft: d, onSignoff }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const approve = useMutation({
    mutationFn: () => policyApi.approveDraft(d.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin', 'policy'] }),
  });
  const needsSignoff = d.changes.some((c) => c.medical);
  const isAuthor = d.createdBy === user?.id;
  const active = d.status === 'active';
  const steps = [
    { label: m.steps.proposed, done: true },
    { label: m.steps.approved, done: !!d.approvedBy },
    ...(needsSignoff ? [{ label: m.steps.signoff, done: !!d.clinicalSignoffName }] : []),
    { label: m.steps.active, done: active },
  ];
  return (
    <li className="bg-surface-container-lowest rounded-xl shadow-card border border-outline-variant/30 p-space-lg space-y-space-md animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-space-md">
        <div>
          <p className="font-title-md text-title-md text-on-surface">v{d.versionNo} <span className="font-body-sm text-body-sm text-secondary">· {m.drafts.by} {d.createdByName ?? '—'} · {formatDateTime(d.createdAt)}</span></p>
          <p className="font-body-md text-body-md text-secondary">{d.changeReason}</p>
        </div>
        <Pill tone={active ? 'success' : 'warning'}>{d.status}</Pill>
      </div>

      <ul className="space-y-space-xs">
        {d.changes.map((c) => (
          <li key={key(c)} className="flex flex-wrap items-center gap-space-sm bg-surface-container-low rounded-lg px-space-md py-space-sm">
            <span className="font-mono text-label-md">{c.code}</span>
            {c.appliesTo && <Pill>{c.appliesTo}</Pill>}
            <span className="font-mono text-body-sm text-secondary">{c.from}</span>
            <span className="material-symbols-outlined text-[16px] text-outline">arrow_forward</span>
            <span className="font-mono text-body-sm font-semibold text-on-surface">{c.to}</span>
            {c.medical && <Pill tone="danger" icon="medical_services">{m.medical}</Pill>}
          </li>
        ))}
      </ul>

      <Stepper steps={steps} />

      {!active && (
        <div className="flex flex-wrap items-center gap-space-sm">
          {!d.approvedBy && (
            <button type="button" disabled={isAuthor || approve.isPending} onClick={() => approve.mutate()} className={btnPrimary}>
              <span className="material-symbols-outlined text-[20px]">task_alt</span>
              {approve.isPending ? m.approving : m.approve}
            </button>
          )}
          {needsSignoff && !d.clinicalSignoffName && (
            <button type="button" onClick={() => onSignoff(d)} className={btnSecondary}>
              <span className="material-symbols-outlined text-[20px]">ink_pen</span>
              {m.signoff}
            </button>
          )}
          {isAuthor && !d.approvedBy && <span className="font-body-sm text-body-sm text-secondary">{m.authorHint}</span>}
        </div>
      )}
      {approve.isError && <ErrorAlert message={errorMessage(approve.error)} />}
    </li>
  );
};

/* ---------------- Page ---------------- */
export const Policies: React.FC = () => {
  const [tab, setTab] = useState<'active' | 'drafts'>('active');
  const [q, setQ] = useState('');
  const [proposing, setProposing] = useState(false);
  const [signing, setSigning] = useState<PolicyDraft | null>(null);
  const active = useActivePolicy();
  const drafts = usePolicyDrafts();

  const params = active.data?.parameters ?? [];
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return params.filter((p) => !needle || `${p.code} ${p.class} ${p.appliesTo ?? ''}`.toLowerCase().includes(needle));
  }, [params, q]);
  const open = (drafts.data ?? []).filter((d) => d.status === 'draft' || d.status === 'pending');

  return (
    <AdminLayout>
      <PageHeading
        icon="policy"
        badge={active.data ? `${m.version} ${active.data.versionNo}` : m.badge}
        title={m.title}
        subtitle={active.data ? `${m.subtitle} ${m.effective} ${formatDateTime(active.data.effectiveFrom)}.` : m.subtitle}
        action={
          <button type="button" onClick={() => setProposing(true)} disabled={params.length === 0} className={btnPrimary}>
            <span className="material-symbols-outlined text-[20px]">edit_note</span>
            {m.propose}
          </button>
        }
      />

      <SectionCard
        title={tab === 'active' ? m.tabs.active : m.tabs.drafts}
        icon={tab === 'active' ? 'rule' : 'pending_actions'}
        flush={tab === 'active'}
        action={<Segmented value={tab} onChange={setTab} options={[{ value: 'active', label: m.tabs.active }, { value: 'drafts', label: m.tabs.drafts, count: open.length }]} />}
      >
        {tab === 'active' ? (
          <>
            <div className="p-space-lg pb-space-md max-w-md"><SearchInput value={q} onChange={setQ} placeholder={m.search} /></div>
            {active.isError ? (
              <div className="p-space-lg pt-0"><ErrorAlert message={errorMessage(active.error)} retryLabel={cm.retry} onRetry={() => void active.refetch()} /></div>
            ) : (
              <DataTable
                loading={active.isLoading}
                rows={rows}
                rowKey={key}
                emptyIcon="rule"
                emptyTitle={m.drafts.emptyTitle}
                columns={[
                  { key: 'code', header: m.cols.code, cell: (p) => <span className="font-mono text-label-md">{p.code}</span> },
                  { key: 'class', header: m.cols.class, cell: (p) => <Pill tone={p.class === 'medical' ? 'danger' : 'info'}>{p.class}</Pill> },
                  { key: 'applies', header: m.cols.applies, cell: (p) => p.appliesTo ?? '—' },
                  { key: 'value', header: m.cols.value, cell: (p) => <span className="font-mono">{p.value} <span className="text-secondary">{p.unit}</span></span> },
                  { key: 'limit', header: m.cols.limit, cell: (p) => <span className="font-mono text-body-sm text-secondary">{limit(p)}</span> },
                  { key: 'tighten', header: m.cols.tighten, cell: (p) => <span className="inline-flex items-center gap-1 text-secondary"><span className="material-symbols-outlined text-[16px]">{TIGHTEN_ICON[p.tighten]}</span>{m.tighten[p.tighten]}</span> },
                  { key: 'status', header: m.cols.status, cell: (p) => <Pill tone={VERIF[p.verificationStatus] ?? 'neutral'}>{(m.verification as Record<string, string>)[p.verificationStatus] ?? p.verificationStatus}</Pill> },
                ]}
              />
            )}
          </>
        ) : drafts.isLoading ? (
          <ListSkeleton />
        ) : drafts.isError ? (
          <ErrorAlert message={errorMessage(drafts.error)} retryLabel={cm.retry} onRetry={() => void drafts.refetch()} />
        ) : open.length === 0 ? (
          <EmptyState icon="task_alt" title={m.drafts.emptyTitle} body={m.drafts.emptyBody} />
        ) : (
          <ul className="space-y-space-md">{open.map((d) => <DraftCard key={d.id} draft={d} onSignoff={setSigning} />)}</ul>
        )}
      </SectionCard>

      <ProposeModal open={proposing} onClose={() => setProposing(false)} params={params} />
      <SignoffModal draft={signing} onClose={() => setSigning(null)} />
    </AdminLayout>
  );
};