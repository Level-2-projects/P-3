import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { btnPrimary, btnSecondary } from '../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageContainer, PageHeading } from '../../general/components/states';
import { errorText } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import { requestsApi, type OfferStatus, type RequestOffer, type RequestStatus } from '../../lib/api';
import {
  ACTIVE_STATUSES,
  RequestListPanel,
  RequestSummaryCard,
  useDoctorRequests,
  useRequestDetail,
  useSelectedRequestId,
} from './shared';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Doctor.requestOffers;
const c = enMessages.Pages.Doctor.common;
const CANCELLABLE: readonly RequestStatus[] = ['Open', 'Covered', 'InFulfilment'];
const INACTIVE: readonly OfferStatus[] = ['declined', 'expired', 'failed', 'released', 'returned'];

const statusTone = (s: OfferStatus) =>
  s === 'offered'
    ? 'bg-primary-fixed text-primary'
    : s === 'received'
      ? 'bg-success-container text-success'
      : INACTIVE.includes(s)
        ? 'bg-surface-container text-secondary'
        : 'bg-secondary-container text-on-secondary-container';

const HoldCountdown: React.FC<{ until: string }> = ({ until }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.floor((Date.parse(until) - now) / 1000));
  if (left === 0) return <span>{m.holdEnded}</span>;
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  return <span className="font-mono">{mm}:{ss}</span>;
};

const OfferCard: React.FC<{
  offer: RequestOffer;
  isBest: boolean;
  busy: boolean;
  disabled: boolean;
  onApprove: (id: string) => void;
}> = ({ offer, isBest, busy, disabled, onApprove }) => {
  const label = (m.offerStatus as Record<string, string>)[offer.status] ?? offer.status;
  return (
    <li
      className={`bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-space-md ${
        isBest ? 'ring-2 ring-primary-container' : ''
      }`}
    >
      <div className="space-y-space-xs">
        <div className="flex flex-wrap items-center gap-space-sm">
          <p className="font-title-md text-title-md text-on-surface">{offer.centerName}</p>
          {isBest && (
            <span className="font-label-sm text-label-sm bg-primary-container text-on-primary px-space-sm py-0.5 rounded-full">{m.best}</span>
          )}
          {offer.tooFar && (
            <span className="font-label-sm text-label-sm bg-warning-container text-warning px-space-sm py-0.5 rounded-full">{m.tooFar}</span>
          )}
          <span className={`font-label-sm text-label-sm px-space-sm py-0.5 rounded-full ${statusTone(offer.status)}`}>{label}</span>
        </div>
        <p className="font-body-sm text-body-sm text-secondary">
          <span className="font-mono">{offer.qtyOffered}</span> {c.units}
          {offer.distanceKm != null && <> · <span className="font-mono">{offer.distanceKm}</span> km</>}
          {offer.etaMinutes != null && (
            <> · ~<span className="font-mono">{offer.etaMinutes}</span> min{offer.etaIsEstimate && ` (${m.estimate})`}</>
          )}
          {offer.unitExpiry && <> · {m.expiry} {formatDateTime(offer.unitExpiry)}</>}
        </p>
        {offer.status === 'offered' && offer.holdUntil && (
          <p className="font-label-md text-label-md text-secondary">
            {m.holdLeft} <HoldCountdown until={offer.holdUntil} />
          </p>
        )}
      </div>

      {offer.status === 'offered' && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onApprove(offer.id)}
          className={isBest ? btnPrimary : btnSecondary}
        >
          {busy ? m.approving : m.approve}
        </button>
      )}
    </li>
  );
};

const OffersDetail: React.FC<{ requestId: string }> = ({ requestId }) => {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useRequestDetail(requestId);
  const [confirming, setConfirming] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['requests'] });
  const approve = useMutation({ mutationFn: (offerId: string) => requestsApi.approveOffer(offerId), onSettled: refresh });
  const cancel = useMutation({
    mutationFn: () => requestsApi.cancel(requestId),
    onSuccess: () => setConfirming(false),
    onSettled: refresh,
  });

  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError || !data) return <ErrorAlert message={errorText(c.errors, error)} retryLabel={c.retry} onRetry={() => void refetch()} />;

  const offers = [...(data.offers ?? [])].sort(
    (a, b) =>
      Number(a.status !== 'offered') - Number(b.status !== 'offered') ||
      (a.etaMinutes ?? 1e9) - (b.etaMinutes ?? 1e9),
  );
  const bestId = offers.find((o) => o.status === 'offered' && !o.tooFar)?.id;
  const approvingId = approve.isPending ? approve.variables : undefined;

  return (
    <div className="space-y-space-md">
      <RequestSummaryCard
        request={data}
        actions={
          <>
            <Link to={`/doctor/print/request/${data.id}`} className={btnSecondary}>
              <span className="material-symbols-outlined text-[20px]">print</span>
              {m.printForm}
            </Link>
            {CANCELLABLE.includes(data.status) && !confirming && (
              <button type="button" onClick={() => setConfirming(true)} className={btnSecondary}>{m.cancel.button}</button>
            )}
          </>
        }
      />

      {confirming && (
        <div role="alertdialog" aria-label={m.cancel.title} className="bg-error-container text-on-error-container rounded-xl p-space-md space-y-space-sm">
          <p className="font-title-md text-title-md">{m.cancel.title}</p>
          <p className="font-body-sm text-body-sm">{m.cancel.body}</p>
          <div className="flex gap-space-sm">
            <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate()} className="bg-error text-on-error px-space-lg py-space-sm rounded-lg font-label-lg text-label-lg disabled:opacity-60">
              {cancel.isPending ? m.cancel.cancelling : m.cancel.confirm}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={btnSecondary}>{m.cancel.keep}</button>
          </div>
        </div>
      )}

      {(approve.isError || cancel.isError) && <ErrorAlert message={errorText(c.errors, approve.error ?? cancel.error)} />}

      <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md">
        <h3 className="font-title-lg text-title-lg text-on-surface">{m.offersTitle}</h3>
        {offers.length === 0 ? (
          <EmptyState icon="hourglass_top" title={m.noOffers} />
        ) : (
          <ul className="space-y-space-sm">
            {offers.map((o) => (
              <OfferCard
                key={o.id}
                offer={o}
                isBest={o.id === bestId}
                busy={approvingId === o.id}
                disabled={approve.isPending}
                onApprove={(id) => approve.mutate(id)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export const RequestOffers: React.FC = () => {
  const { data, isLoading, isError, error, refetch } = useDoctorRequests();
  const [selectedId, select] = useSelectedRequestId();
  const items = (data?.items ?? []).filter((r) => ACTIVE_STATUSES.includes(r.status));

  return (
    <PageContainer>
      <PageHeading
        title={m.title}
        subtitle={m.subtitle}
        action={
          <Link to="/doctor/new-request" className={btnPrimary}>
            <span className="material-symbols-outlined text-[20px]">add</span>
            {m.newRequest}
          </Link>
        }
      />
      <div className="grid lg:grid-cols-[22rem_1fr] gap-gutter">
        <RequestListPanel
          title={m.listTitle}
          items={items}
          selectedId={selectedId}
          onSelect={select}
          isLoading={isLoading}
          error={isError ? errorText(c.errors, error) : null}
          onRetry={() => void refetch()}
          emptyTitle={m.emptyListTitle}
          emptyBody={m.emptyListBody}
        />
        <section>
          {selectedId ? (
            <OffersDetail key={selectedId} requestId={selectedId} />
          ) : (
            <EmptyState icon="touch_app" title={m.pickTitle} body={m.pickBody} />
          )}
        </section>
      </div>
    </PageContainer>
  );
};