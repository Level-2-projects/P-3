import React from 'react';
import { Link } from 'react-router-dom';
import { btnSecondary } from '../../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageContainer, PageHeading } from '../../../general/components/states';
import { errorText } from '../../../lib/apiErrors';
import { type RequestOffer } from '../../../lib/api';
import {
  RECEIVING_STATUSES,
  RequestListPanel,
  RequestSummaryCard,
  useDoctorRequests,
  useRequestDetail,
  useSelectedRequestId,
} from '../shared';
import { UnitRow } from '../components/unitRow';
import enMessages from '../../../../messages/en/doctor.json';

const m = enMessages.Doctor.receipts;
const c = enMessages.Doctor.common;

const OfferUnits: React.FC<{ offer: RequestOffer }> = ({ offer }) => {
  const items = offer.transferItems ?? [];
  if (items.length === 0) return null;
  const hasReceipt = ['issued', 'dispatched', 'received'].includes(offer.status);
  return (
    <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md">
      <div className="flex flex-wrap items-center justify-between gap-space-md">
        <h3 className="font-title-md text-title-md text-on-surface">{m.from} {offer.centerName}</h3>
        {hasReceipt && (
          <Link to={`/doctor/print/receipt/${offer.id}`} className={btnSecondary}>
            <span className="material-symbols-outlined text-[20px]">receipt_long</span>
            {m.receiptForm}
          </Link>
        )}
      </div>
      <ul className="space-y-space-sm">
        {items.map((it) => (
          <UnitRow key={it.id} item={it} />
        ))}
      </ul>
    </section>
  );
};

const ReceiptsDetail: React.FC<{ requestId: string }> = ({ requestId }) => {
  const { data, isLoading, isError, error, refetch } = useRequestDetail(requestId);
  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError || !data) return <ErrorAlert message={errorText(c.errors, error)} retryLabel={c.retry} onRetry={() => void refetch()} />;

  const withUnits = (data.offers ?? []).filter((o) => (o.transferItems?.length ?? 0) > 0);
  return (
    <div className="space-y-space-md">
      <RequestSummaryCard request={data} />
      {data.status === 'CancelRequested' && (
        <p role="status" className="font-body-sm text-body-sm text-warning bg-warning-container rounded-lg px-space-md py-space-sm">
          {m.cancelRequestedNote}
        </p>
      )}
      {withUnits.length === 0 ? (
        <EmptyState icon="local_shipping" title={m.noUnits} />
      ) : (
        withUnits.map((o) => <OfferUnits key={o.id} offer={o} />)
      )}
    </div>
  );
};

export const DoctorReceipts: React.FC = () => {
  const { data, isLoading, isError, error, refetch } = useDoctorRequests();
  const [selectedId, select] = useSelectedRequestId();
  const items = (data?.items ?? []).filter((r) => RECEIVING_STATUSES.includes(r.status));

  return (
    <PageContainer>
      <PageHeading title={m.title} subtitle={m.subtitle} />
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
            <ReceiptsDetail key={selectedId} requestId={selectedId} />
          ) : (
            <EmptyState icon="touch_app" title={m.pickTitle} body={m.pickBody} />
          )}
        </section>
      </div>
    </PageContainer>
  );
};