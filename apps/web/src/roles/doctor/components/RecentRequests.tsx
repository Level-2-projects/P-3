import React from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../../general/components/clinical';
import { formatDateTime } from '../../../general/utils/formatters';
import { isApiError, type DoctorRequestSummary } from '../../../lib/api';
import enMessages from '../../../../messages/en/doctor.json';

const m = enMessages.Doctor.senderHome;
const RECENT_COUNT = 5;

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

interface RecentRequestsSectionProps {
  items: readonly DoctorRequestSummary[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  onRefresh: () => void;
}

export const RecentRequestsSection: React.FC<RecentRequestsSectionProps> = ({
  items,
  isLoading,
  isError,
  error,
  isFetching,
  onRefresh,
}) => {
  const recent = items.slice(0, RECENT_COUNT);

  return (
    <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md">
      <div className="flex items-center justify-between gap-space-md">
        <h2 className="font-title-lg text-title-lg text-on-surface">{m.recent.title}</h2>
        <button
          type="button"
          onClick={onRefresh}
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
            onClick={onRefresh}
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
  );
};