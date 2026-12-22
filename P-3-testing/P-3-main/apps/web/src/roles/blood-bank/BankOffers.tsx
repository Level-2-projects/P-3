import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { Pill, SectionCard, Segmented } from '../../general/components/surface';
import { Countdown, GroupBadge, PriorityPill } from '../../general/components/widgets';
import { componentLabel } from '../../general/constants/blood';
import { errorMessage } from '../../lib/apiErrors';
import type { BankOffer, OfferStatus } from '../../lib/api';
import { useBankOffers } from './hooks';
import { BankLayout } from './shared';
import enMessages from '../../../messages/en/bank.json';

const m = enMessages.Bank;
const o8 = m.offers;
const ACTIVE: OfferStatus[] = ['approved', 'sample_accepted', 'matched', 'issued', 'dispatched'];
const CLOSED: OfferStatus[] = ['declined', 'expired', 'failed', 'released', 'returned', 'received'];
type Tab = 'waiting' | 'active' | 'closed';

const OfferRow: React.FC<{ o: BankOffer }> = ({ o }) => (
  <li className="bg-surface-container-lowest p-space-md rounded-xl shadow-card border border-outline-variant/30 flex flex-wrap items-center justify-between gap-space-md animate-fade-up">
    <div className="flex items-center gap-space-md min-w-0">
      <GroupBadge group={o.bloodGroup} />
      <div className="min-w-0 space-y-space-xs">
        <div className="flex flex-wrap items-center gap-space-sm">
          <p className="font-title-md text-title-md text-on-surface">
            {componentLabel(o.component)} · <span className="font-mono">{o.qtyrequestedOffered}</span>/<span className="font-mono">{o.qtyrequestedRequested}</span> {m.common.units}
          </p>
          <PriorityPill priority={o.priority} />
          {o.qtyrequestedOffered < o.qtyrequestedRequested && <Pill tone="info">{o8.partial}</Pill>}
        </div>
        <p className="font-body-sm text-body-sm text-secondary">
          {o.requestReference && <span className="font-mono">{o.requestReference} · </span>}{o.institutionName}
        </p>
        {o.status === 'offered' && o.holdUntil && (
          <p className="font-label-md text-label-md text-secondary">{o8.holdLeft} <Countdown until={o.holdUntil} endedLabel={o8.holdEnded} /></p>
        )}
      </div>
    </div>
    <div className="flex items-center gap-space-sm">
      <Pill tone={o.status === 'offered' ? 'warning' : CLOSED.includes(o.status) ? 'neutral' : 'primary'}>{m.offerStatus[o.status]}</Pill>
      {ACTIVE.includes(o.status) && (
        <Link to={`/blood-bank/fulfilment?offer=${o.id}`} className="font-label-lg text-label-lg text-primary hover:underline">{o8.open}</Link>
      )}
    </div>
  </li>
);

export const BankOffers: React.FC = () => {
  const { data, isLoading, isError, error, refetch } = useBankOffers();
  const [tab, setTab] = useState<Tab>('waiting');
  const all = data ?? [];
  const by = (t: Tab) =>
    all.filter((o) => (t === 'waiting' ? o.status === 'offered' : t === 'active' ? ACTIVE.includes(o.status) : CLOSED.includes(o.status)));
  const rows = by(tab);

  return (
    <BankLayout>
      <PageHeading icon="local_offer" badge={o8.badge} title={o8.title} subtitle={o8.subtitle} />
      <SectionCard
        title={o8.tabs[tab]}
        icon="local_offer"
        action={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'waiting', label: o8.tabs.waiting, count: by('waiting').length },
              { value: 'active', label: o8.tabs.active },
              { value: 'closed', label: o8.tabs.closed },
            ]}
          />
        }
      >
        {isLoading ? <ListSkeleton /> : isError ? (
          <ErrorAlert message={errorMessage(error)} retryLabel={m.common.retry} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon="local_offer" title={o8.emptyTitle} body={o8.emptyBody} />
        ) : (
          <ul className="space-y-space-sm">{rows.map((o) => <OfferRow key={o.id} o={o} />)}</ul>
        )}
      </SectionCard>
    </BankLayout>
  );
};