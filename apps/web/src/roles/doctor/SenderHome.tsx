import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge } from '../../general/components/clinical';
import { formatDateTime } from '../../general/utils/formatters';
import {
  isApiError,
  requestsApi,
  type DoctorRequestSummary,
  type PaginatedResponse,
  type RequestStatus,
} from '../../lib/api';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Doctor.senderHome;
const RECENT_COUNT = 5;
const FETCH_LIMIT = 100;
const REFETCH_MS = 30_000;
const ACTIVE_STATUSES: readonly RequestStatus[] = ['Open', 'Covered', 'InFulfilment'];

const COMPONENT_LABELS: Record<string, string> = {
  red_cells: 'Red Cells',
  plasma: 'Plasma',
  platelets: 'Platelets',
  cryo: 'Cryoprecipitate',
  whole_blood: 'Whole Blood',
};

function errorText(err: unknown): string {
  const dict = m.errors as Record<string, string>;
  if (isApiError(err)) return dict[err.code] ?? dict[`HTTP_${err.status}`] ?? dict.UNKNOWN;
  return dict.UNKNOWN;
}

const StatCard: React.FC<{ icon: string; label: string; value: number; tone?: 'default' | 'warn' | 'ok' }> = ({
  icon,
  label,
  value,
  tone = 'default',
}) => {
  const toneCls =
    tone === 'warn'
      ? 'text-amber-700 bg-amber-50'
      : tone === 'ok'
        ? 'text-emerald-700 bg-emerald-50'
        : 'text-primary-container bg-primary-fixed/40';
  return (
    <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm hover:shadow-md transition-all flex items-center gap-space-md">
      <span className={`material-symbols-outlined text-[24px] w-12 h-12 rounded-full flex items-center justify-center ${toneCls}`}>
        {icon}
      </span>
      <div>
        <p className="font-mono text-headline-sm font-semibold text-on-surface">{value}</p>
        <p className="font-label-md text-label-md text-secondary">{label}</p>
      </div>
    </div>
  );
};

export const SenderHome: React.FC = () => {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['requests', 'doctor-home'],
    queryFn: ({ signal }) =>
      requestsApi.list<PaginatedResponse<DoctorRequestSummary>>({ limit: FETCH_LIMIT }, signal),
    refetchInterval: REFETCH_MS,
  });

  const items = data?.items ?? [];
  const count = (pred: (s: RequestStatus) => boolean) => items.filter((r) => pred(r.status)).length;
  const stats = {
    active: count((s) => ACTIVE_STATUSES.includes(s)),
    awaiting: count((s) => s === 'Open'),
    offered: count((s) => s === 'Covered' || s === 'InFulfilment'),
    fulfilled: count((s) => s === 'Completed'),
  };
  const recent = items.slice(0, RECENT_COUNT);

  return (
    <div className="max-w-7xl mx-auto px-margin py-space-xl space-y-space-xl">
      <div className="flex items-center justify-between gap-space-md">
        <div>
          <span className="inline-block text-xs font-bold text-primary bg-primary-fixed px-2.5 py-1 rounded-full mb-1">
            {m.badge}
          </span>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">{m.welcome}</h1>
          <p className="font-body-md text-body-md text-secondary">{m.subtitle}</p>
        </div>
        <Link
          to="/doctor/new-request"
          className="inline-flex items-center gap-space-xs bg-primary-container text-on-primary px-space-lg py-space-sm rounded-lg font-label-lg text-label-lg shadow-sm hover:bg-primary transition-all"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>{m.newRequest}</span>
        </Link>
      </div>

      {/* Stats */}
      <section aria-label={m.stats.title}>
        {isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-20 rounded-xl bg-surface-container animate-pulse" />
            ))}
          </div>
        ) : isError ? null : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter">
            <StatCard icon="pending_actions" label={m.stats.active} value={stats.active} />
            <StatCard icon="hourglass_top" label={m.stats.awaiting} value={stats.awaiting} tone="warn" />
            <StatCard icon="local_offer" label={m.stats.offered} value={stats.offered} />
            <StatCard icon="task_alt" label={m.stats.fulfilled} value={stats.fulfilled} tone="ok" />
          </div>
        )}
      </section>

      {/* Recent requests */}
      <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md">
        <div className="flex items-center justify-between gap-space-md">
          <h2 className="font-title-lg text-title-lg text-on-surface">{m.recent.title}</h2>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            aria-label={m.recent.refresh}
            className="bg-surface-container text-on-surface w-10 h-10 rounded-lg hover:bg-surface-container-high disabled:opacity-60"
          >
            <span className={`material-symbols-outlined text-[20px] ${isFetching ? 'animate-spin' : ''}`}>refresh</span>
          </button>
        </div>

        {isLoading && (
          <div className="space-y-space-sm" aria-busy="true">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="h-16 rounded-xl bg-surface-container animate-pulse" />
            ))}
          </div>
        )}

        {isError && (
          <div role="alert" className="bg-red-50 text-red-800 rounded-xl p-space-md flex flex-wrap items-center justify-between gap-space-md">
            <span className="font-body-md text-body-md">{errorText(error)}</span>
            <button
              type="button"
              onClick={() => void refetch()}
              className="bg-surface-container text-on-surface py-2 px-space-md rounded-lg font-label-lg text-label-lg hover:bg-surface-container-high"
            >
              {m.recent.retry}
            </button>
          </div>
        )}

        {!isLoading && !isError && recent.length === 0 && (
          <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center space-y-space-sm">
            <span className="material-symbols-outlined text-[40px] text-outline">inbox</span>
            <p className="font-title-md text-title-md text-on-surface">{m.recent.emptyTitle}</p>
            <p className="font-body-sm text-body-sm text-secondary">{m.recent.emptyBody}</p>
          </div>
        )}

        {recent.length > 0 && (
          <ul className="space-y-space-sm">
            {recent.map((r) => (
              <li
                key={r.id}
                className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm hover:shadow-md transition-all flex flex-wrap items-center justify-between gap-space-md"
              >
                <div className="flex items-center gap-space-md">
                  <span className="font-mono font-semibold text-primary-container bg-primary-fixed/40 w-12 h-12 rounded-full flex items-center justify-center">
                    {r.bloodGroup}
                  </span>
                  <div>
                    <p className="font-title-md text-title-md text-on-surface">
                      {COMPONENT_LABELS[r.component] ?? r.component} ·{' '}
                      <span className="font-mono">{r.units}</span> {m.recent.units}
                    </p>
                    <p className="font-body-sm text-body-sm text-secondary">
                      {r.reference && <span className="font-mono">{r.reference} · </span>}
                      {formatDateTime(r.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-space-sm">
                  {r.priority === 'emergency' && (
                    <span className="font-label-sm text-label-sm text-red-800 bg-red-50 px-space-sm py-0.5 rounded-full">
                      {m.priority.emergency}
                    </span>
                  )}
                  <StatusBadge status={r.status} />
                </div>
              </li>
            ))}
          </ul>
        )}

        {recent.length > 0 && (
          <div className="text-end">
            <Link to="/doctor/offers" className="font-label-lg text-label-lg text-primary hover:underline">
              {m.recent.viewAll}
            </Link>
          </div>
        )}
      </section>

      {/* Quick links */}
      <section className="grid md:grid-cols-2 gap-gutter-mobile md:gap-gutter">
        <Link
          to="/doctor/offers"
          className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm hover:shadow-md transition-all flex items-center gap-space-md"
        >
          <span className="material-symbols-outlined text-[24px] text-primary-container">local_offer</span>
          <div>
            <p className="font-title-md text-title-md text-on-surface">{m.links.offers}</p>
            <p className="font-body-sm text-body-sm text-secondary">{m.links.offersHint}</p>
          </div>
        </Link>
        <Link
          to="/doctor/receipts"
          className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm hover:shadow-md transition-all flex items-center gap-space-md"
        >
          <span className="material-symbols-outlined text-[24px] text-primary-container">receipt_long</span>
          <div>
            <p className="font-title-md text-title-md text-on-surface">{m.links.receipts}</p>
            <p className="font-body-sm text-body-sm text-secondary">{m.links.receiptsHint}</p>
          </div>
        </Link>
      </section>
    </div>
  );
};