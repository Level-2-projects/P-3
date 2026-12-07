import { UnitStatusPill } from '../../general/components/widgets';
import React, { createContext, useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { btnPrimary, btnSecondary, Field, inputCls } from '../../general/components/form';
import { ErrorAlert, ListSkeleton, PageContainer } from '../../general/components/states';
import { Modal, Pill, SubNav, btnDanger, type Tone } from '../../general/components/surface';
import { GroupBadge } from '../../general/components/widgets';
import { componentLabel } from '../../general/constants/blood';
import { errorMessage } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import {
  testingApi, transfersApi,
  type BankOffer, type UnitDetail, type UnitStatus,
} from '../../lib/api';
import { useBankAction } from './hooks';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Bank;

/* ---------- small helpers ---------- */

const UNIT_TONE: Record<UnitStatus, Tone> = {
  Quarantined: 'info', Blocked: 'danger', Released: 'success', Reserved: 'primary', Issued: 'primary',
  InTransit: 'info', Received: 'success', Returned: 'warning', Recalled: 'danger', Expired: 'danger', Discarded: 'neutral',
};
export const UnitStatusPill: React.FC<{ status: UnitStatus }> = ({ status }) => (
  <Pill tone={UNIT_TONE[status]}>{m.unitStatus[status]}</Pill>
);

export const daysLeft = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);

export const DaysLeft: React.FC<{ iso: string }> = ({ iso }) => {
  const d = daysLeft(iso);
  if (d < 0) return <Pill tone="danger" icon="event_busy">{m.common.expired}</Pill>;
  return <Pill tone={d <= 3 ? 'danger' : d <= 7 ? 'warning' : 'neutral'} icon="hourglass_bottom">{d} {m.common.daysLeft}</Pill>;
};

export type StepKey = 'paper' | 'sample' | 'typing' | 'crossmatch' | 'issue' | 'dispatch';

/** Derived from the offer. The server still enforces every gate (I11). */
export function fulfilmentSteps(o: BankOffer): { key: StepKey; done: boolean }[] {
  const issued = ['issued', 'dispatched', 'received'].includes(o.status);
  const dispatched = ['dispatched', 'received'].includes(o.status);
  return [
    { key: 'paper', done: issued || o.paperAuthorization === 'verified' },
    { key: 'sample', done: issued || !!o.sample },
    { key: 'typing', done: issued || o.sample?.status === 'reviewed' },
    {
      key: 'crossmatch',
      done: issued || (o.units.length > 0 && o.units.every((u) => u.crossmatch?.result === 'compatible' && u.crossmatch.reviewed)),
    },
    { key: 'issue', done: issued },
    { key: 'dispatch', done: dispatched },
  ];
}
export const nextStep = (o: BankOffer): StepKey | null => fulfilmentSteps(o).find((s) => !s.done)?.key ?? null;

/* ---------- unit drawer (opened from the lookup field or any unit number) ---------- */

const DrawerCtx = createContext<{ openUnit: (code: string) => void }>({ openUnit: () => undefined });
export const useUnitDrawer = () => useContext(DrawerCtx);

const UnitDrawer: React.FC<{ code: string | null; onClose: () => void }> = ({ code, onClose }) => {
  const q = useQuery({
    queryKey: ['bank', 'unit', code],
    enabled: !!code,
    retry: false,
    queryFn: ({ signal }) => testingApi.getUnitByCode<UnitDetail>(code!, signal),
  });
  const [recalling, setRecalling] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(false);
  const recall = useBankAction(
    (r: string) => transfersApi.recallDonation(q.data!.donationId!, { reason: r }),
    () => { setRecalling(false); setReason(''); },
  );
  const u = q.data;
  const d = m.unit;

  const submitRecall = () => {
    if (reason.trim().length < 5) return setReasonError(true);
    setReasonError(false);
    recall.mutate(reason.trim());
  };

  return (
    <>
      <Modal open={!!code} placement="end" title={d.title} subtitle={code ?? undefined} onClose={onClose}>
        {q.isLoading && <ListSkeleton rows={3} />}
        {q.isError && <ErrorAlert message={errorMessage(q.error)} />}
        {u && (
          <>
            <div className="flex items-center gap-space-md">
              <GroupBadge group={u.bloodGroup} size="lg" />
              <div>
                <p className="font-mono text-title-lg font-semibold text-on-surface">{u.unitNumber}</p>
                <UnitStatusPill status={u.status} />
              </div>
            </div>

            {u.expiryException && (
              <p role="alert" className="font-body-sm text-body-sm text-on-error-container bg-error-container rounded-lg px-space-md py-space-sm">{d.expiryException}</p>
            )}

            <dl className="grid grid-cols-[8rem_1fr] gap-x-space-md gap-y-space-sm font-body-md text-body-md">
              <dt className="text-outline">{d.component}</dt><dd>{componentLabel(u.component)}</dd>
              <dt className="text-outline">{d.expiry}</dt><dd>{formatDateTime(u.expiryAt)}</dd>
              <dt className="text-outline">{d.label}</dt><dd className="font-mono">{u.labelCode ?? '—'}</dd>
            </dl>

            <div className="flex flex-wrap gap-space-sm">
              {u.labelCode && (
                <Link to={`/blood-bank/print/label/${u.id}`} onClick={onClose} className={btnSecondary}>
                  <span className="material-symbols-outlined text-[20px]">label</span>{d.printLabel}
                </Link>
              )}
              {u.donationId && (
                <button type="button" onClick={() => setRecalling(true)} className={btnDanger}>
                  <span className="material-symbols-outlined text-[20px]">undo</span>{d.recall}
                </button>
              )}
            </div>

            <div>
              <h3 className="font-title-md text-title-md text-on-surface mb-space-sm">{d.history}</h3>
              {(u.events ?? []).length === 0 ? (
                <p className="font-body-sm text-body-sm text-secondary">{d.noEvents}</p>
              ) : (
                <ol className="space-y-space-sm border-s-2 border-outline-variant/60 ps-space-md">
                  {u.events!.map((ev) => (
                    <li key={ev.id} className="font-body-sm text-body-sm">
                      <p className="flex flex-wrap items-center gap-space-xs">
                        <span className="font-mono text-label-md">{ev.eventType}</span>
                        {ev.toStatus && <UnitStatusPill status={ev.toStatus} />}
                        {ev.lateEntry && <Pill tone="warning">{d.late}</Pill>}
                      </p>
                      <p className="text-outline">
                        {formatDateTime(ev.eventAt)}{ev.reasonCode && ` · ${ev.reasonCode}`}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={recalling}
        title={d.recallTitle}
        onClose={() => { setRecalling(false); recall.reset(); }}
        footer={
          <>
            <button type="button" onClick={() => setRecalling(false)} className={btnSecondary}>{m.common.cancel}</button>
            <button type="button" disabled={recall.isPending} onClick={submitRecall} className={btnDanger}>
              {recall.isPending ? d.recalling : d.recallConfirm}
            </button>
          </>
        }
      >
        <p className="font-body-md text-body-md text-on-surface">{d.recallBody}</p>
        <p className="font-body-sm text-body-sm text-warning bg-warning-container rounded-lg px-space-md py-space-sm">{d.recallHint}</p>
        <Field label={d.recallReason} htmlFor="recall-reason" required error={reasonError ? d.recallReasonError : undefined}>
          <textarea id="recall-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className={`${inputCls} h-auto py-space-sm`} />
        </Field>
        {recall.isError && <ErrorAlert message={errorMessage(recall.error)} />}
      </Modal>
    </>
  );
};

/* ---------- scanner-ready lookup (a USB scanner types the code and presses Enter) ---------- */

const UnitLookup: React.FC = () => {
  const { openUnit } = useUnitDrawer();
  const [code, setCode] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = code.trim();
    if (!v) return;
    openUnit(v);
    setCode('');
  };
  return (
    <form onSubmit={submit} role="search" className="bg-surface-container-lowest rounded-xl shadow-card border border-outline-variant/30 p-space-sm flex items-center gap-space-sm">
      <span className="material-symbols-outlined text-[24px] text-primary-container ms-space-sm">barcode_scanner</span>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder={m.lookup.placeholder}
        aria-label={m.lookup.label}
        autoComplete="off"
        className="flex-1 min-w-0 h-11 bg-transparent font-mono text-body-md text-on-surface placeholder:text-outline focus:outline-none"
      />
      <button type="submit" disabled={!code.trim()} className={btnPrimary}>{m.lookup.button}</button>
    </form>
  );
};

/* ---------- layout ---------- */

const NAV = [
  { to: '/blood-bank/inbox', label: m.nav.inbox, icon: 'inbox' },
  { to: '/blood-bank/offers', label: m.nav.offers, icon: 'local_offer' },
  { to: '/blood-bank/fulfilment', label: m.nav.fulfilment, icon: 'local_shipping' },
  { to: '/blood-bank/inventory', label: m.nav.inventory, icon: 'inventory_2' },
];

export const BankLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [code, setCode] = useState<string | null>(null);
  return (
    <DrawerCtx.Provider value={{ openUnit: setCode }}>
      <PageContainer>
        <SubNav items={NAV} />
        <UnitLookup />
        {children}
      </PageContainer>
      <UnitDrawer code={code} onClose={() => setCode(null)} />
    </DrawerCtx.Provider>
  );
};
export { UnitStatusPill };