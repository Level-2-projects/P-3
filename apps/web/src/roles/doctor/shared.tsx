import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge } from '../../general/components/clinical';
import { EmptyState, ErrorAlert, ListSkeleton } from '../../general/components/states';
import { componentLabel } from '../../general/constants/blood';
import { formatDateTime } from '../../general/utils/formatters';
import {
  requestsApi,
  type DoctorRequestDetail,
  type DoctorRequestSummary,
  type PaginatedResponse,
  type RequestStatus,
} from '../../lib/api';
import enMessages from '../../../messages/en/doctor.json';

const c = enMessages.Doctor.common;

export const ACTIVE_STATUSES: readonly RequestStatus[] = ['Open', 'Covered', 'InFulfilment'];
export const RECEIVING_STATUSES: readonly RequestStatus[] = [
  'InFulfilment',
  'CancelRequested',
  'PartiallyCompleted',
  'Completed',
];

/* ---------- data hooks (one cache shared by Home / Offers / Receipts) ---------- */

const sortNewest = (d: PaginatedResponse<DoctorRequestSummary>): PaginatedResponse<DoctorRequestSummary> => ({
  ...d,
  items: [...d.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
});

export function useDoctorRequests() {
  return useQuery({
    queryKey: ['requests', 'doctor'],
    queryFn: ({ signal }) =>
      requestsApi.list<PaginatedResponse<DoctorRequestSummary>>({ limit: 100 }, signal),
    select: sortNewest,
    refetchInterval: 30_000,
  });
}

export function useRequestDetail(requestId: string) {
  return useQuery({
    queryKey: ['requests', 'detail', requestId],
    queryFn: ({ signal }) => requestsApi.getById<DoctorRequestDetail>(requestId, signal),
    refetchInterval: 15_000,
  });
}

export function useSelectedRequestId() {
  const [params, setParams] = useSearchParams();
  const id = params.get('request');
  const select = (next: string | null) => setParams(next ? { request: next } : {}, { replace: true });
  return [id, select] as const;
}

/* ---------- UI ---------- */

const RowBody: React.FC<{ r: DoctorRequestSummary }> = ({ r }) => (
  <>
    <div className="flex items-center gap-space-md">
      <span className="font-mono font-semibold text-primary-container bg-primary-fixed/40 w-12 h-12 rounded-full flex items-center justify-center shrink-0">
        {r.bloodGroup}
      </span>
      <div>
        <p className="font-title-md text-title-md text-on-surface">
          {componentLabel(r.component)} · <span className="font-mono">{r.units}</span> {c.units}
        </p>
        <p className="font-body-sm text-body-sm text-secondary">
          {r.reference && <span className="font-mono">{r.reference} · </span>}
          {formatDateTime(r.createdAt)}
        </p>
      </div>
    </div>
    <div className="flex items-center gap-space-sm">
      {r.priority === 'emergency' && (
        <span className="font-label-sm text-label-sm text-on-error-container bg-error-container px-space-sm py-0.5 rounded-full">
          {c.priority.emergency}
        </span>
      )}
      <StatusBadge status={r.status} />
    </div>
  </>
);

const ROW_CLS =
  'w-full text-start bg-surface-container-lowest p-space-md rounded-xl shadow-sm hover:shadow-md transition-all flex flex-wrap items-center justify-between gap-space-md';

/** Pass `to` for a link row, `onSelect` for a selectable row, neither for a static row. */
export const RequestRow: React.FC<{
  request: DoctorRequestSummary;
  to?: string;
  selected?: boolean;
  onSelect?: (id: string) => void;
}> = ({ request, to, selected = false, onSelect }) => {
  if (to) {
    return (
      <li>
        <Link to={to} className={ROW_CLS}>
          <RowBody r={request} />
        </Link>
      </li>
    );
  }
  if (onSelect) {
    return (
      <li>
        <button
          type="button"
          onClick={() => onSelect(request.id)}
          aria-current={selected ? 'true' : undefined}
          className={`${ROW_CLS} ${selected ? 'ring-2 ring-primary-container' : ''}`}
        >
          <RowBody r={request} />
        </button>
      </li>
    );
  }
  return (
    <li className={ROW_CLS}>
      <RowBody r={request} />
    </li>
  );
};

export const RequestListPanel: React.FC<{
  title: string;
  items: DoctorRequestSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  emptyTitle: string;
  emptyBody: string;
}> = ({ title, items, selectedId, onSelect, isLoading, error, onRetry, emptyTitle, emptyBody }) => (
  <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md self-start">
    <h2 className="font-title-lg text-title-lg text-on-surface">{title}</h2>
    {isLoading && <ListSkeleton />}
    {error && <ErrorAlert message={error} retryLabel={c.retry} onRetry={onRetry} />}
    {!isLoading && !error && items.length === 0 && <EmptyState icon="inbox" title={emptyTitle} body={emptyBody} />}
    {items.length > 0 && (
      <ul className="space-y-space-sm">
        {items.map((r) => (
          <RequestRow key={r.id} request={r} selected={r.id === selectedId} onSelect={onSelect} />
        ))}
      </ul>
    )}
  </section>
);

export const ProgressBar: React.FC<{ label: string; value: number; max: number }> = ({ label, value, max }) => {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between font-label-md text-label-md text-secondary mb-space-xs">
        <span>{label}</span>
        <span className="font-mono">
          {value}/{max}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="h-2 rounded-full bg-surface-container overflow-hidden"
      >
        <div className="h-full bg-primary-container transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const RequestSummaryCard: React.FC<{ request: DoctorRequestDetail; actions?: React.ReactNode }> = ({
  request: r,
  actions,
}) => (
  <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm space-y-space-md">
    <div className="flex flex-wrap items-center justify-between gap-space-md">
      <div className="flex items-center gap-space-md">
        <span className="font-mono text-title-lg font-semibold text-primary-container bg-primary-fixed/40 w-14 h-14 rounded-full flex items-center justify-center">
          {r.bloodGroup}
        </span>
        <div>
          <h2 className="font-title-lg text-title-lg text-on-surface">
            {componentLabel(r.component)} · <span className="font-mono">{r.units}</span> {c.units}
          </h2>
          <p className="font-body-sm text-body-sm text-secondary">
            {r.reference && <span className="font-mono">{r.reference} · </span>}
            {formatDateTime(r.createdAt)}
          </p>
        </div>
      </div>
      <StatusBadge status={r.status} />
    </div>
    <div className="grid sm:grid-cols-2 gap-space-md">
      <ProgressBar label={c.progress.approved} value={r.qtyrequestedApproved ?? 0} max={r.units} />
      <ProgressBar label={c.progress.received} value={r.qtyrequestedReceived ?? 0} max={r.units} />
    </div>
    {actions && <div className="flex flex-wrap gap-space-sm">{actions}</div>}
  </div>
);