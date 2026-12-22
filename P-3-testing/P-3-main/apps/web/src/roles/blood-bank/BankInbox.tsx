import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Field, btnPrimary, btnSecondary, inputCls } from '../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { Modal, Pill, SectionCard, Segmented, StatTile } from '../../general/components/surface';
import { Countdown, GroupBadge, PriorityPill } from '../../general/components/widgets';
import { componentLabel } from '../../general/constants/blood';
import { errorMessage } from '../../lib/apiErrors';
import { newIdempotencyKey, requestsApi, type BankInboxRequest, type JsonObject } from '../../lib/api';
import {
  countOf, useBankAction, useBankOffers, useExpiredUnits, useExpiringUnits, useInbox,
} from './hooks';
import { BankLayout, DaysLeft, nextStep } from './shared';
import enMessages from '../../../messages/en/bank.json';

const m = enMessages.Bank;
const r8 = m.respond;
type Mode = 'accept' | 'partial' | 'decline';
const EXPIRY_WINDOW = 7;
const FULFIL = ['approved', 'sample_accepted', 'matched', 'issued', 'dispatched'];

/* ---------------- Respond ---------------- */
const ModeOption: React.FC<{
  value: Mode; current: Mode; icon: string; title: string; hint: string; disabled?: boolean; onPick: (v: Mode) => void;
}> = ({ value, current, icon, title, hint, disabled, onPick }) => (
  <button
    type="button"
    role="radio"
    aria-checked={current === value}
    disabled={disabled}
    onClick={() => onPick(value)}
    className={`w-full text-start flex items-start gap-space-md p-space-md rounded-xl border transition-all disabled:opacity-50 ${
      current === value ? 'border-primary-container bg-primary-fixed/30 shadow-sm' : 'border-outline-variant/50 hover:bg-surface-container-low'
    }`}
  >
    <span className="material-symbols-outlined text-[24px] text-primary-container">{icon}</span>
    <span>
      <span className="block font-label-lg text-label-lg text-on-surface">{title}</span>
      <span className="block font-body-sm text-body-sm text-secondary">{hint}</span>
    </span>
  </button>
);

const RespondModal: React.FC<{ request: BankInboxRequest | null; onClose: () => void }> = ({ request, onClose }) => {
  const [mode, setMode] = useState<Mode>('accept');
  const [qtyrequested, setQty] = useState('1');
  const [reason, setReason] = useState('');
  const keyRef = useRef(newIdempotencyKey());
  const respond = useBankAction(
    (body: JsonObject) => requestsApi.createOffer(request!.id, body, { idempotencyKey: keyRef.current }),
    () => { keyRef.current = newIdempotencyKey(); onClose(); },
  );
  const max = request?.units ?? 0;
  const qtyrequestedNum = Number(qtyrequested);
  const qtyrequestedOk = /^\d{1,2}$/.test(qtyrequested) && qtyrequestedNum >= 1 && qtyrequestedNum < max;
  const valid = mode === 'accept' || (mode === 'partial' && qtyrequestedOk) || (mode === 'decline' && !!reason);
  const lowStock = mode === 'accept' && request?.availableUnits != null && request.availableUnits < max;

  const submit = () => {
    const body: JsonObject =
      mode === 'accept' ? { decision: 'accept', qtyrequested: max }
      : mode === 'partial' ? { decision: 'partial', qtyrequestedOffered: qtyrequestedNum }
      : { decision: 'decline', reason };
    respond.mutate(body);
  };
  const close = () => { respond.reset(); onClose(); };

  return (
    <Modal
      open={!!request}
      title={r8.title}
      subtitle={request ? `${request.bloodGroup} · ${componentLabel(request.component)} × ${request.units}` : undefined}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{m.common.cancel}</button>
          <button type="button" disabled={!valid || respond.isPending} onClick={submit} className={btnPrimary}>
            {respond.isPending ? r8.submitting : r8.submit}
          </button>
        </>
      }
    >
      <div role="radiogroup" aria-label={r8.title} className="space-y-space-sm">
        <ModeOption value="accept" current={mode} onPick={setMode} icon="check_circle" title={r8.accept} hint={r8.acceptHint} />
        <ModeOption value="partial" current={mode} onPick={setMode} icon="adjust" title={r8.partial} hint={r8.partialHint} disabled={max < 2} />
        <ModeOption value="decline" current={mode} onPick={setMode} icon="cancel" title={r8.decline} hint={r8.declineHint} />
      </div>

      {lowStock && (
        <p role="status" className="font-body-sm text-body-sm text-warning bg-warning-container rounded-lg px-space-md py-space-sm">
          {r8.lowStock.replace('{n}', String(request!.availableUnits))}
        </p>
      )}
      {mode === 'partial' && (
        <Field label={r8.qtyrequested} htmlFor="r-qtyrequested" required error={qtyrequested && !qtyrequestedOk ? r8.qtyrequestedError.replace('{max}', String(max - 1)) : undefined}>
          <input id="r-qtyrequested" value={qtyrequested} onChange={(e) => setQty(e.target.value)} className={`${inputCls} font-mono`} inputMode="numeric" maxLength={2} />
        </Field>
      )}
      {mode === 'decline' && (
        <Field label={r8.reason} htmlFor="r-reason" required>
          <select id="r-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
            <option value="">{r8.reasonSelect}</option>
            {Object.entries(r8.declineReasons).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </Field>
      )}
      {respond.isError && <ErrorAlert message={errorMessage(respond.error)} />}
    </Modal>
  );
};

/* ---------------- Card ---------------- */
const InboxCard: React.FC<{ r: BankInboxRequest; onRespond: (r: BankInboxRequest) => void }> = ({ r, onRespond }) => (
  <li className="bg-surface-container-lowest p-space-md rounded-xl shadow-card border border-outline-variant/30 flex flex-wrap items-center justify-between gap-space-md animate-fade-up">
    <div className="flex items-center gap-space-md min-w-0">
      <GroupBadge group={r.bloodGroup} />
      <div className="min-w-0 space-y-space-xs">
        <div className="flex flex-wrap items-center gap-space-sm">
          <p className="font-title-md text-title-md text-on-surface">
            {componentLabel(r.component)} · <span className="font-mono">{r.units}</span> {m.common.units}
          </p>
          <PriorityPill priority={r.priority} />
          {r.tooFar && <Pill tone="warning">{m.common.tooFar}</Pill>}
        </div>
        <p className="font-body-sm text-body-sm text-secondary">
          {r.reference && <span className="font-mono">{r.reference} · </span>}
          {r.institutionName}
          {r.distanceKm != null && <> · <span className="font-mono">{r.distanceKm}</span> km</>}
          {r.etaMinutes != null && <> · ~<span className="font-mono">{r.etaMinutes}</span> min{r.etaIsEstimate && ` (${m.common.estimate})`}</>}
        </p>
        <div className="flex flex-wrap items-center gap-space-sm">
          {r.availableUnits != null && (
            <Pill tone={r.availableUnits >= r.units ? 'success' : r.availableUnits > 0 ? 'warning' : 'danger'} icon="inventory_2">
              {r.availableUnits} {m.inbox.inStock}
            </Pill>
          )}
          {r.respondBy && !r.myOffer && (
            <span className="font-label-md text-label-md text-secondary">
              {m.inbox.respondBy} <Countdown until={r.respondBy} endedLabel={m.inbox.timeUp} />
            </span>
          )}
        </div>
      </div>
    </div>
    {r.myOffer ? (
      <Pill tone={r.myOffer.status === 'declined' ? 'neutral' : 'primary'}>{m.offerStatus[r.myOffer.status]}</Pill>
    ) : (
      <button type="button" onClick={() => onRespond(r)} className={btnPrimary}>
        <span className="material-symbols-outlined text-[20px]">reply</span>{m.inbox.respond}
      </button>
    )}
  </li>
);

/* ---------------- Page ---------------- */
export const BankInbox: React.FC = () => {
  const inbox = useInbox();
  const offers = useBankOffers();
  const expired = useExpiredUnits();
  const expiring = useExpiringUnits(EXPIRY_WINDOW);
  const [tab, setTab] = useState<'new' | 'answered'>('new');
  const [target, setTarget] = useState<BankInboxRequest | null>(null);

  const all = inbox.data ?? [];
  const fresh = all.filter((r) => !r.myOffer);
  const answered = all.filter((r) => !!r.myOffer);
  const rows = tab === 'new' ? fresh : answered;
  const toFulfil = (offers.data ?? []).filter((o) => FULFIL.includes(o.status));
  const v = (loading: boolean, n: number) => (loading ? '—' : n);

  return (
    <BankLayout>
      <PageHeading icon="inbox" badge={m.inbox.badge} title={m.inbox.title} subtitle={m.inbox.subtitle} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter">
        <StatTile icon="mark_email_unread" label={m.inbox.stats.incoming} value={v(inbox.isLoading, fresh.length)} tone="warning" to="/blood-bank/inbox" />
        <StatTile icon="local_shipping" label={m.inbox.stats.toFulfil} value={v(offers.isLoading, toFulfil.length)} to="/blood-bank/fulfilment" />
        <StatTile icon="delete_sweep" label={m.inbox.stats.toRemove} value={v(expired.isLoading, countOf(expired.data))} tone="danger" to="/blood-bank/inventory?tab=expiry" />
        <StatTile icon="hourglass_bottom" label={m.inbox.stats.expiring.replace('{n}', String(EXPIRY_WINDOW))} value={v(expiring.isLoading, countOf(expiring.data))} tone="warning" to="/blood-bank/inventory?tab=expiry" />
      </div>

      <div className="grid xl:grid-cols-[1fr_22rem] gap-gutter items-start">
        <SectionCard
          title={m.inbox.listTitle}
          icon="inbox"
          action={
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'new', label: m.inbox.tabs.new, count: fresh.length },
                { value: 'answered', label: m.inbox.tabs.answered },
              ]}
            />
          }
        >
          {inbox.isLoading ? (
            <ListSkeleton />
          ) : inbox.isError ? (
            <ErrorAlert message={errorMessage(inbox.error)} retryLabel={m.common.retry} onRetry={() => void inbox.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState icon={tab === 'new' ? 'task_alt' : 'inbox'} title={tab === 'new' ? m.inbox.emptyNewTitle : m.inbox.emptyAnsweredTitle} body={tab === 'new' ? m.inbox.emptyNewBody : undefined} />
          ) : (
            <ul className="space-y-space-sm">{rows.map((r) => <InboxCard key={r.id} r={r} onRespond={setTarget} />)}</ul>
          )}
        </SectionCard>

        <div className="space-y-space-lg">
          <SectionCard title={m.inbox.panels.fulfil} icon="local_shipping" action={<Link to="/blood-bank/fulfilment" className="font-label-lg text-label-lg text-primary hover:underline">{m.inbox.viewAll}</Link>}>
            {offers.isLoading ? <ListSkeleton rows={2} /> : toFulfil.length === 0 ? (
              <p className="font-body-sm text-body-sm text-secondary">{m.inbox.nothingToFulfil}</p>
            ) : (
              <ul className="space-y-space-xs">
                {toFulfil.slice(0, 5).map((o) => {
                  const next = nextStep(o);
                  return (
                    <li key={o.id}>
                      <Link to={`/blood-bank/fulfilment?offer=${o.id}`} className="flex items-center gap-space-sm p-space-sm rounded-lg hover:bg-surface-container-low">
                        <GroupBadge group={o.bloodGroup} />
                        <div className="min-w-0 flex-1">
                          <p className="font-label-lg text-label-lg text-on-surface truncate">{o.institutionName}</p>
                          <p className="font-body-sm text-body-sm text-secondary">{next ? `${m.inbox.next}: ${m.fulfilment.steps[next]}` : m.inbox.allDone}</p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>

          <SectionCard title={m.inbox.panels.expiry} icon="hourglass_bottom" action={<Link to="/blood-bank/inventory?tab=expiry" className="font-label-lg text-label-lg text-primary hover:underline">{m.inbox.viewAll}</Link>}>
            {expiring.isLoading ? <ListSkeleton rows={2} /> : (expiring.data?.items ?? []).length === 0 ? (
              <p className="font-body-sm text-body-sm text-secondary">{m.inbox.noExpiring}</p>
            ) : (
              <ul className="space-y-space-sm">
                {expiring.data!.items.slice(0, 5).map((u) => (
                  <li key={u.id} className="flex items-center justify-between gap-space-sm">
                    <span className="font-mono text-label-md">{u.unitNumber} <span className="text-secondary">· {u.bloodGroup}</span></span>
                    <DaysLeft iso={u.expiryAt} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      <RespondModal key={target?.id ?? 'none'} request={target} onClose={() => setTarget(null)} />
    </BankLayout>
  );
};