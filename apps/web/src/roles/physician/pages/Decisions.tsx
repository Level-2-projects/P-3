import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Field, btnPrimary, inputCls } from '../../../general/components/form';
import { ErrorAlert, PageHeading } from '../../../general/components/states';
import { SectionCard, Segmented } from '../../../general/components/surface';
import { useIdempotentMutation } from '../../../general/hooks/useIdempotentMutation';
import { formatDateTime } from '../../../general/utils/formatters';
import { errorMessage } from '../../../lib/apiErrors';
import { donorsApi, type DonorVisit } from '../../../lib/api';
import { PhysicianLayout, QueueView } from '../shared';
import en from '../../../../messages/en/physician.json';
import { useAuth } from '../../../general/hooks/useAuth';
const m = en.Physician.decisions;
const d = m.decision;
const col = m.collection;
const KEY = ['physician', 'visits'];
type Choice = 'accept' | 'defer' | 'reject';

const Checks: React.FC<{ visit: DonorVisit }> = ({ visit: v }) => {
  const a = v.assessment;
  const rows = a ? [
    [m.checks.weight, `${a.weightKg} kg`], [m.checks.hb, `${a.hbGdl} g/dL`],
    [m.checks.bp, `${a.systolic}/${a.diastolic} mmHg`], [m.checks.pulse, `${a.pulse} bpm`],
    [m.checks.temperature, `${a.temperatureC} °C`],
  ] : [];
  return (
    <SectionCard title={m.checks.title} icon="monitor_heart">
      <p className="font-body-sm text-body-sm text-secondary mb-space-sm">{m.lastDonation}: {v.lastDonationAt ? formatDateTime(v.lastDonationAt) : m.never}</p>
      {!a ? <p>{m.checks.none}</p> : (
        <dl className="grid grid-cols-2 gap-space-sm">
          {rows.map(([k, val]) => <React.Fragment key={k}><dt className="text-outline">{k}</dt><dd className="font-mono">{val}</dd></React.Fragment>)}
        </dl>
      )}
    </SectionCard>
  );
};

const DecisionForm: React.FC<{ visit: DonorVisit }> = ({ visit }) => {
  const [choice, setChoice] = useState<Choice | ''>('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [until, setUntil] = useState('');
  const failed = visit.failedRules ?? [];
  const needsReason = choice === 'defer' || choice === 'reject' || (choice === 'accept' && failed.length > 0);
  const save = useIdempotentMutation(
    (_: void, key) => donorsApi.decideVisit(visit.id, {
      decision: choice === 'accept' ? 'accepted' : 'deferred',
      medicalReasonCode: needsReason ? reason : undefined,
      deferredUntil: choice === 'defer' && until ? new Date(until).toISOString() : undefined,
    }, { idempotencyKey: key }),
    { invalidate: KEY },
  );
  // No accept without recorded checks.
  const valid =
    !!choice &&
    (!needsReason || !!reason) &&
    (choice !== 'accept' || !!visit.assessment) &&
    (choice !== 'defer' || !!until);

  return (
    <SectionCard title={d.title} icon="gavel">
      <div className="space-y-space-md">
        <div role="radiogroup" aria-label={d.title} className="flex flex-wrap gap-space-md">
          {(['accept', 'defer', 'reject'] as const).map((c) => (
            <label key={c} className="flex items-center gap-space-xs cursor-pointer">
              <input type="radio" name="decision" checked={choice === c} onChange={() => setChoice(c)} disabled={c === 'accept' && !visit.assessment} />
              {d[c]}
            </label>
          ))}
        </div>
        {needsReason && (
          <div className="space-y-space-sm">
            <Field label={d.reason} htmlFor="reason" required>
              <select id="reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
                <option value="">{d.reasonSelect}</option>
                {Object.entries(d.reasons).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
            {choice === 'defer' && (
              <input
                type="date"
                aria-label="Deferred until"
                value={until}
                onChange={(e) => setUntil(e.target.value)}
                className={inputCls}
              />
            )}
          </div>
        )}
        <Field label={d.note} htmlFor="note">
          <input id="note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={inputCls} autoComplete="off" />
        </Field>
        {save.isError && <ErrorAlert message={errorMessage(save.error)} />}
        <button type="button" className={btnPrimary} disabled={!valid || save.isPending} onClick={() => save.mutate()}>{save.isPending ? d.submitting : d.submit}</button>
      </div>
    </SectionCard>
  );
};

const CollectionForm: React.FC<{ visit: DonorVisit }> = ({ visit }) => {
  const { user } = useAuth();
  const [bag, setBag] = useState('');
  const [volume, setVolume] = useState('450');
  const ml = Number(volume);
  const volumeOk = ml >= 300 && ml <= 550;
  const save = useIdempotentMutation(
    (_: void, key) => donorsApi.recordCollection({
      visitId: visit.id,
      unitNumber: bag.trim(),
      responsiblePhysicianId: user!.id,
      expiryAt: new Date(Date.now() + 34 * 86_400_000).toISOString(),
    }, { idempotencyKey: key }),
    { invalidate: KEY },
  );
  return (
    <SectionCard title={col.title} icon="water_drop">
      <form noValidate className="space-y-space-md" onSubmit={(e) => { e.preventDefault(); if (bag.trim() && volumeOk && user?.id && !save.isPending) save.mutate(); }}>
        <Field label={col.bag} htmlFor="bag" required>
          <input id="bag" value={bag} onChange={(e) => setBag(e.target.value)} className={`${inputCls} font-mono`} autoComplete="off" autoFocus />
        </Field>
        <Field label={col.volume} htmlFor="volume" required error={volumeOk ? undefined : col.errors.volume}>
          <input id="volume" value={volume} onChange={(e) => setVolume(e.target.value)} className={`${inputCls} font-mono`} inputMode="numeric" />
        </Field>
        {save.isError && <ErrorAlert message={errorMessage(save.error)} />}
        <button type="submit" className={btnPrimary} disabled={!bag.trim() || !volumeOk || !user?.id || save.isPending}>{save.isPending ? col.submitting : col.submit}</button>
      </form>
    </SectionCard>
  );
};

export const PhysicianDecisions: React.FC = () => {
  const [tab, setTab] = useState<'review' | 'collect'>('review');
  const [selected, setSelected] = useState<string | null>(null);
  const review = tab === 'review';

  const query = useQuery({
    queryKey: [...KEY, tab],
    queryFn: ({ signal }) => donorsApi.listVisits(review ? 'screening' : 'accepted', signal),
    select: (r) => r.items,
    refetchInterval: 15_000,
  });
  return (
    <PhysicianLayout>
      <PageHeading icon="how_to_reg" title={m.title} subtitle={m.subtitle} />
      <div>
        <Segmented value={tab} onChange={(t) => { setTab(t); setSelected(null); }} options={[{ value: 'review', label: m.tabs.review }, { value: 'collect', label: m.tabs.collect }]} />
      </div>
      <QueueView
        query={query} selectedId={selected} onSelect={setSelected}
        title={review ? m.listReview : m.listCollect}
        emptyTitle={review ? m.emptyReviewTitle : m.emptyCollectTitle}
        emptyBody={review ? m.emptyReviewBody : m.emptyCollectBody}
        pickTitle={m.pickTitle} pickBody={m.pickBody}
        row={(v) => <><span className="block font-label-lg text-label-lg">{v.donorName}</span><span className="block font-body-sm text-body-sm text-secondary">{m.arrived} {formatDateTime(v.arrivedAt)}</span></>}
        detail={(v) => <div className="space-y-space-md"><Checks visit={v} />{review ? <DecisionForm visit={v} /> : <CollectionForm visit={v} />}</div>}
      />
    </PhysicianLayout>
  );
};