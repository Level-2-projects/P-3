import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  requestsApi,
  type DoctorRequestSummary,
  type PaginatedResponse,
} from '../../../lib/api';
import enMessages from '../../../../messages/en/doctor.json';
import { StatsSection } from '../components/state';
import { RecentRequestsSection } from '../components/RecentRequests';

const m = enMessages.Doctor.senderHome;
const FETCH_LIMIT = 100;
const REFETCH_MS = 30_000;

export const SenderHome: React.FC = () => {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['requests', 'doctor-home'],
    queryFn: ({ signal }) =>
      requestsApi.list<PaginatedResponse<DoctorRequestSummary>>({ limit: FETCH_LIMIT }, signal),
    refetchInterval: REFETCH_MS,
  });

  const items = data?.items ?? [];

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

      <StatsSection items={items} isLoading={isLoading} isError={isError} />

      <RecentRequestsSection
        items={items}
        isLoading={isLoading}
        isError={isError}
        error={error}
        isFetching={isFetching}
        onRefresh={() => void refetch()}
      />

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