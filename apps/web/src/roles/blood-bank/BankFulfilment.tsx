import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '../../general/hooks/useAuth';
import { Field, btnPrimary, btnSecondary, inputCls } from '../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { Modal, Pill, SectionCard } from '../../general/components/surface';
import { Countdown, GroupBadge, PriorityPill, Stepper } from '../../general/components/widgets';
import { BLOOD_GROUPS, componentLabel, splitGroup } from '../../general/constants/blood';
import { errorMessage } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import { requestsApi, transfersApi, type BankOffer, type BloodGroup, type PatientIdentity } from '../../lib/api';
import { useBankAction, useBankOffers } from './hooks';
import { BankLayout, fulfilmentSteps, nextStep, useUnitDrawer } from './shared';
import enMessages from '../../../messages/en/bank.json';

const m = enMessages.Bank;
const f = m.fulfilment;
const IN_FULFILMENT = ['approved', 'sample_accepted', 'matched', 'issued', 'dispatched'];

const Check: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string }> = ({ checked, onChange, label }) => (
  <label className="flex items-start gap-space-sm cursor-pointer font-body-md text-body-md text-on-surface">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-primary-container w-5 h-5 mt-0.5" />
    {label}
  </label>
);

const Done: React.FC = () => <Pill tone="success" icon="check_circle">{f.done}</Pill>;

/* ---------------- Detail ---------------- */
const OfferDetail: React.FC<{ offer: BankOffer }> = ({ offer: o }) => {
  const { user } = useAuth();
  const { openUnit } = useUnitDrawer();
  const steps = fulfilmentSteps(o);
  const done = (k: string) => steps.find((s) => s.key === k)?.done ?? false;
  const ready = ['paper', 'sample', 'typing', 'crossmatch'].every(done);

  const [paperOk, setPaperOk] = useState(false);
  const [edta, setEdta] = useState(false);
  const [labelOk, setLabelOk] = useState(false);
  const [group, setGroup] = useState<BloodGroup | ''>('');
  const [receiverType, setReceiverType] = useState('courier');
  const [receiverName, setReceiverName] = useState('');
  const [idChecked, setIdChecked] = useState(false);
  const [showIdentity, setShowIdentity] = useState(false);

  const identity = useMutation({ mutationFn: () => requestsApi.getPatientIdentity<PatientIdentity>(o.id) });
  const verify = useBankAction(() => requestsApi.verifyPaperForm(o.id, { verified: true }));
  const accept = useBankAction(() => requestsApi.recordPatientSample(o.id, { tubeType: 'edta', labelVerified: true }));
  const typing = useBankAction((g: BloodGroup) => requestsApi.recordTyping(o.sample!.id, splitGroup(g)));
  const review = useBankAction(() => requestsApi.reviewTyping(o.sample!.typingId!, { decision: 'confirm' }));
  const issue = useBankAction(() => transfersApi.issue(o.id));
  const handover = useBankAction(() =>
    transfersApi.handover(o.id, { receiverType, receiverName: receiverName.trim(), idChecked: true }),
  );
  const dispatch = useBankAction(() => transfersApi.dispatch(o.id));
  const failed = [verify, accept, typing, review, issue, handover, dispatch].find((x) => x.isError);

  const typedBySelf = !!o.sample?.typedById && o.sample.typedById === user?.id;
  const closeIdentity = () => { setShowIdentity(false); identity.reset(); };

  return (
    <div className="space-y-space-md animate-fade-up">
      {/* summary */}
      <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-card border border-outline-variant/30 space-y-space-md">
        <div className="flex flex-wrap items-center justify-between gap-space-md">
          <div className="flex items-center gap-space-md">
            <GroupBadge group={o.bloodGroup} size="lg" />
            <div>
              <h2 className="font-title-lg text-title-lg text-on-surface">
                {componentLabel(o.component)} · <span className="font-mono">{o.qtyrequestedOffered}</span> {m.common.units}
              </h2>
              <p className="font-body-sm text-body-sm text-secondary">
                {o.requestReference && <span className="font-mono">{o.requestReference} · </span>}{o.institutionName}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-space-xs">
            <PriorityPill priority={o.priority} />
            {o.fulfillmentDeadline && o.status !== 'dispatched' && (
              <span className="font-label-md text-label-md text-secondary">{f.deadline} <Countdown until={o.fulfillmentDeadline} endedLabel={f.overdue} /></span>
            )}
          </div>
        </div>
        <Stepper steps={steps.map((s) => ({ label: f.steps[s.key], done: s.done }))} />
      </div>

      {/* 1. paper */}
      <SectionCard title={f.paper.title} icon="description" action={done('paper') ? <Done /> : undefined}>
        {done('paper') ? (
          <p className="font-body-md text-body-md text-secondary">{f.paper.doneText}</p>
        ) : (
          <div className="space-y-space-md">
            <p className="font-body-sm text-body-sm text-secondary">{f.paper.hint}</p>
            <Check checked={paperOk} onChange={setPaperOk} label={f.paper.confirm} />
            <button type="button" disabled={!paperOk || verify.isPending} onClick={() => verify.mutate()} className={btnPrimary}>
              {verify.isPending ? f.working : f.paper.button}
            </button>
          </div>
        )}
      </SectionCard>

      {/* 2. sample */}
      <SectionCard title={f.sample.title} icon="science" action={done('sample') ? <Done /> : undefined}>
        {done('sample') ? (
          <p className="font-body-md text-body-md text-secondary">{f.sample.doneText}</p>
        ) : (
          <div className="space-y-space-md">
            <p className="font-body-sm text-body-sm text-secondary">{f.sample.hint}</p>
            <Check checked={edta} onChange={setEdta} label={f.sample.edta} />
            <Check checked={labelOk} onChange={setLabelOk} label={f.sample.label} />
            <button type="button" disabled={!edta || !labelOk || accept.isPending} onClick={() => accept.mutate()} className={btnPrimary}>
              {accept.isPending ? f.working : f.sample.button}
            </button>
          </div>
        )}
      </SectionCard>

      {/* 3. typing */}
      <SectionCard title={f.typing.title} icon="bloodtype" action={done('typing') ? <Done /> : undefined}>
        {!o.sample ? (
          <p className="font-body-sm text-body-sm text-secondary">{f.typing.needSample}</p>
        ) : o.sample.status === 'accepted' ? (
          <div className="space-y-space-md">
            <p className="font-body-sm text-body-sm text-secondary">{f.typing.hint}</p>
            <div role="radiogroup" aria-label={f.typing.title} className="grid grid-cols-4 gap-space-sm">
              {BLOOD_GROUPS.map((g) => (
                <button
                  key={g}
                  type="button"
                  role="radio"
                  aria-checked={group === g}
                  onClick={() => setGroup(g)}
                  className={`h-12 rounded-xl border font-mono text-title-md font-semibold transition-all ${
                    group === g ? 'bg-primary-container text-on-primary border-primary-container shadow-card' : 'border-outline-variant hover:bg-surface-container'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <button type="button" disabled={!group || typing.isPending} onClick={() => group && typing.mutate(group)} className={btnPrimary}>
              {typing.isPending ? f.working : f.typing.record}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-space-md">
            <p className="font-body-md text-body-md text-on-surface">
              {f.typing.typed} <span className="font-mono font-semibold">{o.sample.typedAbo}{o.sample.typedRh}</span>
            </p>
            {o.sample.status === 'typed' && (
              <div className="text-end space-y-space-xs">
                <button type="button" disabled={typedBySelf || review.isPending} onClick={() => review.mutate()} className={btnPrimary}>
                  {review.isPending ? f.working : f.typing.review}
                </button>
                {typedBySelf && <p className="font-body-sm text-body-sm text-secondary">{f.typing.selfReview}</p>}
              </div>
            )}
          </div>
        )}
      </SectionCard>

      {/* 4. crossmatch (done in the lab) */}
      <SectionCard title={f.crossmatch.title} icon="compare_arrows" action={done('crossmatch') ? <Done /> : undefined}>
        <p className="font-body-sm text-body-sm text-secondary mb-space-md">{f.crossmatch.hint}</p>
        {o.units.length === 0 ? (
          <p className="font-body-md text-body-md text-secondary">{f.crossmatch.none}</p>
        ) : (
          <ul className="space-y-space-sm">
            {o.units.map((u) => {
              const x = u.crossmatch;
              return (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-space-sm bg-surface-container-low rounded-lg px-space-md py-space-sm">
                  <button type="button" onClick={() => openUnit(u.unitNumber)} className="font-mono text-label-md text-primary hover:underline">{u.unitNumber}</button>
                  <span className="font-body-sm text-body-sm text-secondary">{u.bloodGroup} · {f.crossmatch.expires} {formatDateTime(u.expiryAt)}</span>
                  {!x ? <Pill>{f.crossmatch.pending}</Pill>
                    : x.result === 'incompatible' ? <Pill tone="danger" icon="block">{f.crossmatch.incompatible}</Pill>
                    : x.reviewed ? <Pill tone="success" icon="verified">{f.crossmatch.compatible}</Pill>
                    : <Pill tone="warning">{f.crossmatch.awaitingReview}</Pill>}
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      {/* patient identity (audited) */}
      <SectionCard title={f.identity.title} icon="badge">
        <div className="flex flex-wrap items-center justify-between gap-space-md">
          <p className="font-body-sm text-body-sm text-secondary max-w-md">{f.identity.hint}</p>
          <button type="button" onClick={() => { setShowIdentity(true); identity.mutate(); }} className={btnSecondary}>
            <span className="material-symbols-outlined text-[20px]">visibility</span>{f.identity.show}
          </button>
        </div>
      </SectionCard>

      {/* 5. issue */}
      <SectionCard title={f.issue.title} icon="outbox" action={done('issue') ? <Done /> : undefined}>
        {done('issue') ? (
          <Link to={`/blood-bank/print/receipt/${o.id}`} className={btnSecondary}>
            <span className="material-symbols-outlined text-[20px]">receipt_long</span>{f.issue.receipt}
          </Link>
        ) : (
          <div className="space-y-space-md">
            <ul className="space-y-space-xs">
              {steps.slice(0, 4).map((s) => (
                <li key={s.key} className={`flex items-center gap-space-sm font-body-sm text-body-sm ${s.done ? 'text-success' : 'text-secondary'}`}>
                  <span className="material-symbols-outlined text-[18px]">{s.done ? 'check_circle' : 'radio_button_unchecked'}</span>
                  {f.steps[s.key]}
                </li>
              ))}
            </ul>
            <button type="button" disabled={!ready || issue.isPending} onClick={() => issue.mutate()} className={`${btnPrimary} !px-space-xl`}>
              <span className="material-symbols-outlined text-[20px]">outbox</span>
              {issue.isPending ? f.working : f.issue.button}
            </button>
            {!ready && <p className="font-body-sm text-body-sm text-secondary">{f.issue.needs}</p>}
          </div>
        )}
      </SectionCard>

      {/* 6. handover + dispatch */}
      {done('issue') && (
        <SectionCard title={f.handover.title} icon="local_shipping" action={done('dispatch') ? <Done /> : undefined}>
          {done('dispatch') ? (
            <p className="font-body-md text-body-md text-secondary">{f.dispatch.waiting}</p>
          ) : !o.handoverRecorded ? (
            <form
              noValidate
              onSubmit={(e) => { e.preventDefault(); handover.mutate(); }}
              className="space-y-space-md"
            >
              <p className="font-body-sm text-body-sm text-secondary">{f.handover.hint}</p>
              <div className="grid sm:grid-cols-2 gap-space-md">
                <Field label={f.handover.receiverType} htmlFor="h-type" required>
                  <select id="h-type" value={receiverType} onChange={(e) => setReceiverType(e.target.value)} className={inputCls}>
                    {Object.entries(f.handover.receiver).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </select>
                </Field>
                <Field label={f.handover.receiverName} htmlFor="h-name" required>
                  <input id="h-name" value={receiverName} onChange={(e) => setReceiverName(e.target.value)} className={inputCls} autoComplete="off" />
                </Field>
              </div>
              <Check checked={idChecked} onChange={setIdChecked} label={f.handover.idChecked} />
              <button type="submit" disabled={receiverName.trim().length < 3 || !idChecked || handover.isPending} className={btnPrimary}>
                {handover.isPending ? f.working : f.handover.record}
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-space-md">
              <Pill tone="success" icon="check_circle">{f.handover.recorded}</Pill>
              <button type="button" disabled={dispatch.isPending} onClick={() => dispatch.mutate()} className={`${btnPrimary} !px-space-xl`}>
                <span className="material-symbols-outlined text-[20px]">local_shipping</span>
                {dispatch.isPending ? f.working : f.dispatch.button}
              </button>
            </div>
          )}
        </SectionCard>
      )}

      {failed && <ErrorAlert message={errorMessage(failed.error)} />}

      <Modal
        open={showIdentity}
        title={f.identity.modalTitle}
        subtitle={f.identity.auditNote}
        onClose={closeIdentity}
        footer={<button type="button" onClick={closeIdentity} className={btnSecondary}>{m.common.close}</button>}
      >
        {identity.isPending && <ListSkeleton rows={2} />}
        {identity.isError && <ErrorAlert message={errorMessage(identity.error)} />}
        {identity.data && (
          <dl className="grid grid-cols-[8rem_1fr] gap-x-space-md gap-y-space-sm font-body-md text-body-md">
            <dt className="text-outline">{f.identity.name}</dt><dd>{identity.data.fullName}</dd>
            <dt className="text-outline">{f.identity.nationalId}</dt><dd className="font-mono">{identity.data.nationalId}</dd>
            <dt className="text-outline">{f.identity.address}</dt><dd>{identity.data.address}</dd>
          </dl>
        )}
      </Modal>
    </div>
  );
};

/* ---------------- Page ---------------- */
export const BankFulfilment: React.FC = () => {
  const { data, isLoading, isError, error, refetch } = useBankOffers();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('offer');
  const items = (data ?? []).filter((o) => IN_FULFILMENT.includes(o.status));
  const selected = items.find((o) => o.id === selectedId) ?? null;

  return (
    <BankLayout>
      <PageHeading icon="local_shipping" badge={f.badge} title={f.title} subtitle={f.subtitle} />
      <div className="grid lg:grid-cols-[22rem_1fr] gap-gutter items-start">
        <SectionCard title={f.listTitle} icon="list_alt">
          {isLoading ? <ListSkeleton /> : isError ? (
            <ErrorAlert message={errorMessage(error)} retryLabel={m.common.retry} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState icon="inbox" title={f.emptyListTitle} body={f.emptyListBody} />
          ) : (
            <ul className="space-y-space-sm">
              {items.map((o) => {
                const next = nextStep(o);
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => setParams({ offer: o.id }, { replace: true })}
                      aria-current={o.id === selectedId ? 'true' : undefined}
                      className={`w-full text-start flex items-center gap-space-md p-space-md rounded-xl border transition-all ${
                        o.id === selectedId ? 'border-primary-container bg-primary-fixed/30 shadow-sm' : 'border-outline-variant/40 hover:bg-surface-container-low'
                      }`}
                    >
                      <GroupBadge group={o.bloodGroup} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-label-lg text-label-lg text-on-surface truncate">{o.institutionName}</span>
                        <span className="block font-body-sm text-body-sm text-secondary">
                          {o.requestReference && <span className="font-mono">{o.requestReference} · </span>}
                          {next ? f.steps[next] : f.allDone}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <section>
          {selected ? <OfferDetail key={selected.id} offer={selected} /> : <EmptyState icon="touch_app" title={f.pickTitle} body={f.pickBody} />}
        </section>
      </div>
    </BankLayout>
  );
};