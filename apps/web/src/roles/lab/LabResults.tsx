import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../general/hooks/useAuth';
import { Field, btnPrimary, btnSecondary, inputCls } from '../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { Pill, SectionCard, Segmented } from '../../general/components/surface';
import { UnitStatusPill } from '../../general/components/widgets';
import { componentLabel } from '../../general/constants/blood';
import { errorMessage } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import { newIdempotencyKey, testingApi, type JsonObject, type LabOrder, type LabUnit, type ResultStatus } from '../../lib/api';
import { ABO_RH_CODE, awaitingReview, pendingOrders, useLabAction, useLabUnits } from './hooks';
import { GroupPicker, LabLayout, ResultPill, testLabel } from './shared';
import enMessages from '../../../messages/en/lab.json';

const m = enMessages.Lab;
const r = m.results;

const OPTIONS: { value: Exclude<ResultStatus, 'determined'>; hotkey: string; checked: string }[] = [
  { value: 'negative', hotkey: 'n', checked: 'peer-checked:bg-success peer-checked:text-on-primary peer-checked:border-success' },
  { value: 'reactive', hotkey: 'r', checked: 'peer-checked:bg-error peer-checked:text-on-error peer-checked:border-error' },
  { value: 'invalid', hotkey: 'i', checked: 'peer-checked:bg-warning peer-checked:text-on-primary peer-checked:border-warning' },
  { value: 'inconclusive', hotkey: 'c', checked: 'peer-checked:bg-warning peer-checked:text-on-primary peer-checked:border-warning' },
];

const UnitHead: React.FC<{ unit: LabUnit }> = ({ unit }) => (
  <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-card border border-outline-variant/30 flex flex-wrap items-center justify-between gap-space-md">
    <div>
      <p className="font-mono text-title-lg font-semibold text-on-surface">{unit.unitNumber}</p>
      <p className="font-body-sm text-body-sm text-secondary">{componentLabel(unit.component)} · {r.expires} {formatDateTime(unit.expiryAt)}</p>
    </div>
    <UnitStatusPill status={unit.status} />
  </div>
);

const ResultsList: React.FC<{ orders: LabOrder[] }> = ({ orders }) => {
  const done = orders.filter((o) => o.current);
  if (done.length === 0) return null;
  return (
    <ul className="space-y-space-xs">
      {done.map((o) => {
        const res = o.current!;
        return (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-space-sm bg-surface-container-low rounded-lg px-space-md py-space-sm">
            <span className="font-label-lg text-label-lg text-on-surface">{testLabel(o.testCode)}</span>
            <span className="flex flex-wrap items-center gap-space-xs">
              <ResultPill status={res.resultStatus} value={res.value} />
              {res.retestRound > 0 && <Pill tone="info">{r.retest.replace('{n}', String(res.retestRound))}</Pill>}
              {res.review ? <Pill tone="success" icon="verified">{r.reviewed}</Pill> : <Pill tone="warning">{r.awaitingReview}</Pill>}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

/* ---------------- Enter ---------------- */
const EntryGrid: React.FC<{ unit: LabUnit }> = ({ unit }) => {
  const pending = pendingOrders(unit);
  const [values, setValues] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const set = (id: string, v: string) => setValues((s) => ({ ...s, [id]: v }));

const save = useLabAction(
  async () => {
    for (const o of pending) {
      const v = values[o.id]!;
      const isGroup = o.testCode === ABO_RH_CODE;
      const status = isGroup ? 'determined' : v;
      await testingApi.enterResult(unit.id, {
        orderId: o.id,
        resultStatus: status,
        value: isGroup ? { abo: v.slice(0, -1), rh: v.endsWith('+') ? 'positive' : 'negative' } : undefined,
        reason: note.trim() || (status === 'negative' || status === 'determined' ? undefined : 'non_negative_screening'),
      });
    }
  },
  () => { setValues({}); setNote(''); },
);
  const complete = pending.length > 0 && pending.every((o) => !!values[o.id]);
  const blocking = pending.some((o) => o.testCode !== ABO_RH_CODE && values[o.id] && values[o.id] !== 'negative');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-space-md">
      <SectionCard title={r.grid.title} icon="science" action={<span className="hidden sm:block font-body-sm text-body-sm text-secondary">{r.grid.keys}</span>}>
        <p className="font-body-sm text-body-sm text-secondary mb-space-md">{r.grid.hint}</p>
        <div className="space-y-space-md">
          {pending.map((o) =>
            o.testCode === ABO_RH_CODE ? (
              <div key={o.id} className="space-y-space-sm bg-surface-container-low rounded-xl p-space-md">
                <p className="font-label-lg text-label-lg text-on-surface">{testLabel(o.testCode)}</p>
                <GroupPicker label={testLabel(o.testCode)} value={values[o.id] ?? ''} onChange={(g) => set(o.id, g)} />
              </div>
            ) : (
              <fieldset
                key={o.id}
                className="space-y-space-sm bg-surface-container-low rounded-xl p-space-md"
                onKeyDown={(e) => {
                  if (e.ctrlKey || e.metaKey || e.altKey) return;
                  const opt = OPTIONS.find((x) => x.hotkey === e.key.toLowerCase());
                  if (opt) { e.preventDefault(); set(o.id, opt.value); }
                }}
              >
                <legend className="sr-only">{testLabel(o.testCode)}</legend>
                <p className="font-label-lg text-label-lg text-on-surface">{testLabel(o.testCode)}</p>
                <div className="flex flex-wrap gap-space-sm">
                  {OPTIONS.map((opt) => (
                    <label key={opt.value} className="cursor-pointer">
                      <input
                        type="radio"
                        name={`t-${o.id}`}
                        value={opt.value}
                        checked={values[o.id] === opt.value}
                        onChange={() => set(o.id, opt.value)}
                        className="peer sr-only"
                      />
                      <span className={`flex items-center gap-space-xs min-h-11 px-space-md rounded-lg border border-outline-variant bg-surface-container-lowest font-label-lg text-label-lg text-on-surface transition-all hover:bg-surface-container peer-focus-visible:ring-2 peer-focus-visible:ring-primary-container/40 ${opt.checked}`}>
                        {m.resultStatus[opt.value]}
                        <kbd className="font-mono text-[11px] opacity-70 uppercase">{opt.hotkey}</kbd>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ),
          )}
        </div>
      </SectionCard>

      <Field label={r.grid.note} htmlFor="lab-note">
        <input id="lab-note" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} autoComplete="off" maxLength={200} />
      </Field>

      {blocking && (
        <p role="alert" className="flex items-center gap-space-sm font-body-sm text-body-sm text-on-error-container bg-error-container rounded-lg px-space-md py-space-sm">
          <span className="material-symbols-outlined text-[20px]">block</span>{r.grid.blockWarn}
        </p>
      )}
      {save.isError && <ErrorAlert message={errorMessage(save.error)} />}
      {save.isSuccess && <p role="status" className="font-body-sm text-body-sm text-success">{r.grid.saved}</p>}

      <button type="submit" disabled={!complete || save.isPending} className={`${btnPrimary} !px-space-xl`}>
        <span className="material-symbols-outlined text-[20px]">save</span>
        {save.isPending ? r.grid.submitting : r.grid.submit}
      </button>
    </form>
  );
};

/* ---------------- Review ---------------- */
const ReviewPanel: React.FC<{ unit: LabUnit }> = ({ unit }) => {
  const { user } = useAuth();
  const rows = awaitingReview(unit);
  const mine = (o: LabOrder) => o.current?.performedById === user?.id;
  const confirmable = rows.filter((o) => !mine(o));

  const one = useLabAction((resultId: string) => testingApi.reviewResult(resultId, { decision: 'confirm' }));
  const all = useLabAction(async () => {
    for (const o of confirmable) await testingApi.reviewResult(o.current!.id, { decision: 'confirm' });
  });
  const failed = one.isError ? one.error : all.isError ? all.error : null;

  return (
    <div className="space-y-space-md">
      <SectionCard
        title={r.review.title}
        icon="rule"
        action={
          confirmable.length > 1 ? (
            <button type="button" disabled={all.isPending} onClick={() => all.mutate()} className={btnPrimary}>
              <span className="material-symbols-outlined text-[20px]">done_all</span>
              {all.isPending ? r.review.confirming : r.review.confirmAll}
            </button>
          ) : undefined
        }
      >
        <p className="font-body-sm text-body-sm text-secondary mb-space-md">{r.review.hint}</p>
        <ul className="space-y-space-sm">
          {rows.map((o) => {
            const res = o.current!;
            const own = mine(o);
            return (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-space-md bg-surface-container-low rounded-xl px-space-md py-space-sm">
                <div className="space-y-space-xs">
                  <p className="font-label-lg text-label-lg text-on-surface">{testLabel(o.testCode)}</p>
                  <div className="flex flex-wrap items-center gap-space-xs">
                    <ResultPill status={res.resultStatus} value={res.value} />
                    {res.retestRound > 0 && <Pill tone="info">{r.retest.replace('{n}', String(res.retestRound))}</Pill>}
                    <span className="font-body-sm text-body-sm text-outline">{formatDateTime(res.performedAt)}</span>
                  </div>
                </div>
                <div className="text-end space-y-space-xs">
                  <button type="button" disabled={own || one.isPending} onClick={() => one.mutate(res.id)} className={btnSecondary}>
                    <span className="material-symbols-outlined text-[18px]">verified</span>
                    {one.isPending && one.variables === res.id ? r.review.confirming : r.review.confirm}
                  </button>
                  {own && <p className="font-body-sm text-body-sm text-secondary">{r.review.mine}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </SectionCard>
      {failed && <ErrorAlert message={errorMessage(failed)} />}
    </div>
  );
};

/* ---------------- Page ---------------- */
export const LabResults: React.FC = () => {
  const { data, isLoading, isError, error, refetch } = useLabUnits();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'review' ? 'review' : 'enter';
  const code = params.get('unit');

  const all = data ?? [];
  const entryList = all.filter((u) => pendingOrders(u).length > 0);
  const reviewList = all.filter((u) => awaitingReview(u).length > 0);
  const list = tab === 'enter' ? entryList : reviewList;
  const selected = all.find((u) => u.unitNumber === code) ?? null;
  const pick = (u: LabUnit) => setParams({ tab, unit: u.unitNumber }, { replace: true });

  const right = () => {
    if (isLoading) return <ListSkeleton rows={3} />;
    if (!selected) {
      return code
        ? <EmptyState icon="search_off" title={r.notFoundTitle} body={r.notFoundBody} />
        : <EmptyState icon="touch_app" title={r.pickTitle} body={r.pickBody} />;
    }
    const canEnter = pendingOrders(selected).length > 0;
    const canReview = awaitingReview(selected).length > 0;
    return (
      <div key={selected.id} className="space-y-space-md animate-fade-up">
        <UnitHead unit={selected} />
        {tab === 'enter' ? (
          canEnter ? <EntryGrid unit={selected} /> : (
            <div className="space-y-space-md">
              <ResultsList orders={selected.orders} />
              {canReview && (
                <Link to={`/lab/results?tab=review&unit=${encodeURIComponent(selected.unitNumber)}`} className={btnSecondary}>
                  <span className="material-symbols-outlined text-[20px]">rule</span>{r.openReview}
                </Link>
              )}
              {!canReview && <p className="font-body-sm text-body-sm text-secondary">{r.nothingToEnter}</p>}
            </div>
          )
        ) : canReview ? <ReviewPanel unit={selected} /> : <EmptyState icon="task_alt" title={r.emptyReviewTitle} />}
      </div>
    );
  };

  return (
    <LabLayout>
      <PageHeading icon="fact_check" badge={r.badge} title={r.title} subtitle={r.subtitle} />
      <div>
        <Segmented
          value={tab}
          onChange={(t) => setParams({ tab: t }, { replace: true })}
          options={[
            { value: 'enter', label: r.tabs.enter, count: entryList.length },
            { value: 'review', label: r.tabs.review, count: reviewList.length },
          ]}
        />
      </div>

      <div className="grid lg:grid-cols-[22rem_1fr] gap-gutter items-start">
        <SectionCard title={tab === 'enter' ? r.listEntry : r.listReview} icon="list_alt">
          {isLoading ? <ListSkeleton /> : isError ? (
            <ErrorAlert message={errorMessage(error)} retryLabel={m.common.retry} onRetry={() => void refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="task_alt" title={tab === 'enter' ? r.emptyEntryTitle : r.emptyReviewTitle} body={tab === 'enter' ? r.emptyEntryBody : r.emptyReviewBody} />
          ) : (
            <ul className="space-y-space-sm">
              {list.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => pick(u)}
                    aria-current={u.unitNumber === code ? 'true' : undefined}
                    className={`w-full text-start flex items-center justify-between gap-space-sm p-space-md rounded-xl border transition-all ${
                      u.unitNumber === code ? 'border-primary-container bg-primary-fixed/30 shadow-sm' : 'border-outline-variant/40 hover:bg-surface-container-low'
                    }`}
                  >
                    <span>
                      <span className="block font-mono text-label-lg font-semibold text-on-surface">{u.unitNumber}</span>
                      <span className="block font-body-sm text-body-sm text-secondary">{componentLabel(u.component)}</span>
                    </span>
                    <UnitStatusPill status={u.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
        <section>{right()}</section>
      </div>
    </LabLayout>
  );
};