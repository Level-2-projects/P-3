import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Field, btnPrimary, inputCls } from '../../../general/components/form';
import { ErrorAlert, PageHeading } from '../../../general/components/states';
import { ConfirmModal, Pill, SectionCard, Segmented, btnDanger } from '../../../general/components/surface';
import { UnitStatusPill } from '../../../general/components/widgets';
import { componentLabel } from '../../../general/constants/blood';
import { useIdempotentMutation } from '../../../general/hooks/useIdempotentMutation';
import { formatDateTime } from '../../../general/utils/formatters';
import { errorMessage } from '../../../lib/apiErrors';
import { inventoryApi, testingApi, type ReleaseUnit } from '../../../lib/api';
import { ResultPill, testLabel } from '../../lab/shared';
import { PhysicianLayout, QueueView } from '../shared';

import en from '../../../../messages/en/physician.json';

const m = en.Physician.release;
const KEY = ['physician', 'release'];

const UnitDetail: React.FC<{ unit: ReleaseUnit; canRelease: boolean }> = ({ unit: u, canRelease }) => {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const release = useIdempotentMutation(
    (_: void, key) => testingApi.approveAndRelease(u.id, undefined, { idempotencyKey: key }),
    { onSuccess: () => setConfirming(false), invalidate: KEY },
  );
  const discard = useIdempotentMutation(
    (_: void, key) =>
      u.status === 'Blocked'
        ? testingApi.decideUnit(u.id, { decision: 'discard', reasonCode: reason }, { idempotencyKey: key })
        : inventoryApi.evaluateUnit(u.id, { outcome: 'discard', reasonCode: reason }, { idempotencyKey: key }),
    { invalidate: KEY },
  );
  // UI guard only. The server runs the full release gate (G1 to G9).
  const clean = u.results.length > 0 && u.results.every((r) => r.reviewed && (r.resultStatus === 'negative' || r.resultStatus === 'determined'));
  const busy = release.isPending || discard.isPending;

  return (
    <div className="space-y-space-md">
      <SectionCard title={u.unitNumber} icon="science" action={<UnitStatusPill status={u.status} />}>
        <p className="font-body-sm text-body-sm text-secondary mb-space-md">
          {componentLabel(u.component)}{u.bloodGroup && ` · ${u.bloodGroup}`} · {m.expires} {formatDateTime(u.expiryAt)}
        </p>
        <h3 className="font-title-md text-title-md mb-space-sm">{m.results}</h3>
        {u.results.length === 0 ? <p>{m.noResults}</p> : (
          <ul className="space-y-space-xs">
            {u.results.map((r) => (
              <li key={r.testCode} className="flex flex-wrap justify-between gap-space-sm">
                <span>{testLabel(r.testCode)}</span>
                <span className="flex gap-space-xs">
                  {r.resultStatus ? <ResultPill status={r.resultStatus} value={r.value} /> : <Pill tone="warning">{m.pending}</Pill>}
                  {r.resultStatus && <Pill tone={r.reviewed ? 'success' : 'warning'}>{r.reviewed ? m.reviewed : m.awaitingReview}</Pill>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {canRelease && (
        <button type="button" className={btnPrimary} disabled={!clean || busy} onClick={() => setConfirming(true)}>{m.release}</button>
      )}

      <SectionCard title={m.discardTitle} icon="delete">
        <div className="space-y-space-md">
          <Field label={m.reason} htmlFor="discard-reason" required>
            <select id="discard-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
              <option value="">{m.reasonSelect}</option>
              {Object.entries(m.reasons).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          {discard.isError && <ErrorAlert message={errorMessage(discard.error)} />}
          <button type="button" className={btnDanger} disabled={!reason || busy} onClick={() => discard.mutate()}>{discard.isPending ? m.discarding : m.discardSubmit}</button>
        </div>
      </SectionCard>
      {canRelease && (
        <button type="button" className={btnPrimary} disabled={!clean || busy} onClick={() => setConfirming(true)}>{m.release}</button>
      )}

      {u.status !== 'Quarantined' && (
        <SectionCard title={m.discardTitle} icon="delete">
          <div className="space-y-space-md">
            <Field label={m.reason} htmlFor="discard-reason" required>
              <select id="discard-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
                <option value="">{m.reasonSelect}</option>
                {Object.entries(m.reasons).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
            {discard.isError && <ErrorAlert message={errorMessage(discard.error)} />}
            <button type="button" className={btnDanger} disabled={!reason || busy} onClick={() => discard.mutate()}>{discard.isPending ? m.discarding : m.discardSubmit}</button>
          </div>
        </SectionCard>
      )}

      {u.status !== 'Quarantined' && (
        <SectionCard title={m.discardTitle} icon="delete">
          <div className="space-y-space-md">
            <Field label={m.reason} htmlFor="discard-reason" required>
              <select id="discard-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
                <option value="">{m.reasonSelect}</option>
                {Object.entries(m.reasons).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
            {discard.isError && <ErrorAlert message={errorMessage(discard.error)} />}
            <button type="button" className={btnDanger} disabled={!reason || busy} onClick={() => discard.mutate()}>{discard.isPending ? m.discarding : m.discardSubmit}</button>
          </div>
        </SectionCard>
      )}
      <ConfirmModal
        open={confirming}
        title={m.confirmTitle}
        body={m.confirmBody}
        confirmLabel={m.confirmBtn}
        cancelLabel={en.Physician.common.cancel}
        busy={release.isPending}
        error={release.isError ? errorMessage(release.error) : null}
        onConfirm={() => release.mutate()}
        onClose={() => { release.reset(); setConfirming(false); }}
      />
    </div>
  );
};

export const UnitRelease: React.FC = () => {
  const [tab, setTab] = useState<'release' | 'decision'>('release');
  const [selected, setSelected] = useState<string | null>(null);
  const ready = tab === 'release';
  const query = useQuery({
    queryKey: [...KEY, tab],
    queryFn: ({ signal }) => testingApi.listReleaseQueue(tab, signal),
    select: (r) => r.items,
    refetchInterval: 15_000,
  });
  return (
    <PhysicianLayout>
      <PageHeading icon="verified" title={m.title} subtitle={m.subtitle} />
      <div>
        <Segmented value={tab} onChange={(t) => { setTab(t); setSelected(null); }} options={[{ value: 'release', label: m.tabs.release }, { value: 'decision', label: m.tabs.decision }]} />
      </div>
      <QueueView
        query={query} selectedId={selected} onSelect={setSelected}
        title={ready ? m.listRelease : m.listDecision}
        emptyTitle={ready ? m.emptyReleaseTitle : m.emptyDecisionTitle}
        emptyBody={ready ? m.emptyReleaseBody : m.emptyDecisionBody}
        pickTitle={m.pickTitle} pickBody={m.pickBody}
        row={(u) => <><span className="block font-mono font-semibold">{u.unitNumber}</span><span className="block font-body-sm text-body-sm text-secondary">{componentLabel(u.component)}</span></>}
        detail={(u) => <UnitDetail unit={u} canRelease={ready} />}
      />
    </PhysicianLayout>
  );
};
