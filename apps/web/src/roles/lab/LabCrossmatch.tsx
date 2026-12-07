import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../general/hooks/useAuth';
import { btnPrimary, btnSecondary, inputCls } from '../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { Pill, SectionCard, Segmented } from '../../general/components/surface';
import { GroupBadge } from '../../general/components/widgets';
import { splitGroup } from '../../general/constants/blood';
import { errorMessage } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import { requestsApi, type BloodGroup, type LabCrossmatchItem, type LabTypingSample } from '../../lib/api';
import { useLabAction, useLabCrossmatches, useLabTyping } from './hooks';
import { GroupPicker, LabLayout } from './shared';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Lab;
const c = m.crossmatch;
const METHODS = ['immediate_spin', 'antiglobulin', 'electronic'] as const;

const Card: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <li className="bg-surface-container-lowest p-space-md rounded-xl shadow-card border border-outline-variant/30 space-y-space-md animate-fade-up">{children}</li>
);

/* ---------------- Typing ---------------- */
const TypingRow: React.FC<{ s: LabTypingSample }> = ({ s }) => {
  const { user } = useAuth();
  const [group, setGroup] = useState<BloodGroup | ''>('');
  const record = useLabAction((g: BloodGroup) => requestsApi.recordTyping(s.id, splitGroup(g)));
  const review = useLabAction(() => requestsApi.reviewTyping(s.typingId!, { decision: 'confirm' }));
  const mine = !!s.typedById && s.typedById === user?.id;
  const failed = record.isError ? record.error : review.isError ? review.error : null;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <div>
          <p className="font-label-lg text-label-lg text-on-surface">
            {s.requestReference && <span className="font-mono">{s.requestReference} · </span>}{s.institutionName}
          </p>
          <p className="font-body-sm text-body-sm text-secondary">{c.typing.received} {formatDateTime(s.receivedAt)}</p>
        </div>
        <Pill tone={s.status === 'typed' ? 'info' : 'warning'}>{s.status === 'typed' ? c.typing.awaitingReview : c.typing.awaitingTyping}</Pill>
      </div>

      {s.status === 'accepted' ? (
        <div className="space-y-space-md">
          <GroupPicker label={c.typing.record} value={group} onChange={setGroup} />
          <button type="button" disabled={!group || record.isPending} onClick={() => group && record.mutate(group)} className={btnPrimary}>
            {record.isPending ? c.typing.recording : c.typing.record}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-space-md">
          <p className="font-body-md text-body-md text-on-surface">
            {c.typing.typed} <span className="font-mono font-semibold">{s.typedAbo}{s.typedRh}</span>
          </p>
          <div className="text-end space-y-space-xs">
            <button type="button" disabled={mine || review.isPending} onClick={() => review.mutate()} className={btnPrimary}>
              {review.isPending ? c.typing.reviewing : c.typing.review}
            </button>
            {mine && <p className="font-body-sm text-body-sm text-secondary">{c.typing.selfReview}</p>}
          </div>
        </div>
      )}
      {failed && <ErrorAlert message={errorMessage(failed)} />}
    </Card>
  );
};

/* ---------------- Crossmatch ---------------- */
const CrossmatchRow: React.FC<{ x: LabCrossmatchItem }> = ({ x }) => {
  const { user } = useAuth();
  const [method, setMethod] = useState<string>(METHODS[0]);
  const [result, setResult] = useState<'' | 'compatible' | 'incompatible'>('');
  const record = useLabAction(() => requestsApi.recordCrossmatch(x.id, { method, result }));
  const review = useLabAction(() => requestsApi.reviewCrossmatch(x.crossmatch!.id, { decision: 'confirm' }));
  const typed = !!x.patientGroup;
  const mine = !!x.crossmatch && x.crossmatch.performedById === user?.id;
  const failed = record.isError ? record.error : review.isError ? review.error : null;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-space-md">
        <div>
          <p className="font-mono text-label-lg font-semibold text-on-surface">{x.unitNumber}</p>
          <p className="font-body-sm text-body-sm text-secondary">
            {x.requestReference && <span className="font-mono">{x.requestReference} · </span>}{x.institutionName} · {c.xm.expires} {formatDateTime(x.expiryAt)}
          </p>
        </div>
        <div className="flex items-center gap-space-md">
          <div className="text-center">
            <p className="font-label-sm text-label-sm text-outline mb-space-xs">{c.xm.patient}</p>
            {typed ? <GroupBadge group={x.patientGroup!} /> : <span className="font-mono text-title-md text-outline">—</span>}
          </div>
          <span className="material-symbols-outlined text-[20px] text-outline" aria-hidden="true">compare_arrows</span>
          <div className="text-center">
            <p className="font-label-sm text-label-sm text-outline mb-space-xs">{c.xm.unit}</p>
            <GroupBadge group={x.unitGroup} />
          </div>
        </div>
      </div>

      <p className="font-body-sm text-body-sm text-secondary bg-surface-container-low rounded-lg px-space-md py-space-sm">{c.xm.notJudged}</p>

      {!typed ? (
        <p role="status" className="font-body-sm text-body-sm text-warning bg-warning-container rounded-lg px-space-md py-space-sm">{c.xm.noTyping}</p>
      ) : !x.crossmatch ? (
        <div className="space-y-space-md">
          <div className="grid sm:grid-cols-2 gap-space-md">
            <label className="space-y-space-xs block">
              <span className="block font-label-md text-label-md text-on-surface">{c.xm.method}</span>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
                {METHODS.map((k) => <option key={k} value={k}>{c.xm.methods[k]}</option>)}
              </select>
            </label>
            <fieldset className="space-y-space-xs">
              <legend className="font-label-md text-label-md text-on-surface">{c.xm.result}</legend>
              <div className="grid grid-cols-2 gap-space-sm">
                {(['compatible', 'incompatible'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={result === v}
                    onClick={() => setResult(v)}
                    className={`min-h-11 rounded-lg border font-label-lg text-label-lg transition-all ${
                      result === v
                        ? v === 'compatible' ? 'bg-success text-on-primary border-success' : 'bg-error text-on-error border-error'
                        : 'border-outline-variant text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {c.xm[v]}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <button type="button" disabled={!result || record.isPending} onClick={() => record.mutate()} className={btnPrimary}>
            {record.isPending ? c.xm.recording : c.xm.record}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-space-md">
          <Pill tone={x.crossmatch.result === 'compatible' ? 'success' : 'danger'}>{c.xm[x.crossmatch.result]}</Pill>
          <div className="text-end space-y-space-xs">
            <button type="button" disabled={mine || review.isPending} onClick={() => review.mutate()} className={btnPrimary}>
              {review.isPending ? c.xm.reviewing : c.xm.review}
            </button>
            {mine && <p className="font-body-sm text-body-sm text-secondary">{c.xm.selfReview}</p>}
          </div>
        </div>
      )}
      {failed && <ErrorAlert message={errorMessage(failed)} />}
    </Card>
  );
};

/* ---------------- Page ---------------- */
export const LabCrossmatch: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'crossmatch' ? 'crossmatch' : 'typing';
  const typing = useLabTyping();
  const xm = useLabCrossmatches();
  const typingRows = (typing.data ?? []).filter((s) => s.status !== 'reviewed');
  const xmRows = (xm.data ?? []).filter((x) => !x.crossmatch?.reviewed);
  const q = tab === 'typing' ? typing : xm;

  return (
    <LabLayout>
      <PageHeading icon="compare_arrows" badge={c.badge} title={c.title} subtitle={c.subtitle} />
      <div>
        <Segmented
          value={tab}
          onChange={(t) => setParams({ tab: t }, { replace: true })}
          options={[
            { value: 'typing', label: c.tabs.typing, count: typingRows.length },
            { value: 'crossmatch', label: c.tabs.crossmatch, count: xmRows.length },
          ]}
        />
      </div>

      <SectionCard title={tab === 'typing' ? c.typing.listTitle : c.xm.listTitle} icon={tab === 'typing' ? 'bloodtype' : 'compare_arrows'}>
        {q.isLoading ? <ListSkeleton /> : q.isError ? (
          <ErrorAlert message={errorMessage(q.error)} retryLabel={m.common.retry} onRetry={() => void q.refetch()} />
        ) : tab === 'typing' ? (
          typingRows.length === 0
            ? <EmptyState icon="task_alt" title={c.typing.emptyTitle} body={c.typing.emptyBody} />
            : <ul className="space-y-space-sm">{typingRows.map((s) => <TypingRow key={s.id} s={s} />)}</ul>
        ) : xmRows.length === 0 ? (
          <EmptyState icon="task_alt" title={c.xm.emptyTitle} body={c.xm.emptyBody} />
        ) : (
          <ul className="space-y-space-sm">{xmRows.map((x) => <CrossmatchRow key={x.id} x={x} />)}</ul>
        )}
      </SectionCard>
    </LabLayout>
  );
};