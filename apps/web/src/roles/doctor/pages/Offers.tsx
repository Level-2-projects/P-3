import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { btnPrimary, btnSecondary } from '../../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageContainer, PageHeading } from '../../../general/components/states';
import { errorText } from '../../../lib/apiErrors';
import { requestsApi, type RequestStatus } from '../../../lib/api';
import {
  ACTIVE_STATUSES,
  RequestListPanel,
  RequestSummaryCard,
  useDoctorRequests,
  useRequestDetail,
  useSelectedRequestId,
} from '../shared';
import { OfferCard } from '../components/offCard';
import enMessages from '../../../../messages/en/doctor.json';

const m = enMessages.Doctor.requestOffers;
const c = enMessages.Doctor.common;
const CANCELLABLE: readonly RequestStatus[] = ['Open', 'Covered', 'InFulfilment'];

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