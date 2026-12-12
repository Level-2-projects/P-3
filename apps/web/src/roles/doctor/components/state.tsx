import React from 'react';
import type { RequestStatus } from '../../../lib/api';
import enMessages from '../../../../messages/en/doctor.json';

const m = enMessages.Doctor.senderHome;
const ACTIVE_STATUSES: readonly RequestStatus[] = ['Open', 'Covered', 'InFulfilment'];

interface StatsSectionProps {
  items: readonly { status: RequestStatus }[];
  isLoading: boolean;
  isError: boolean;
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

export const StatsSection: React.FC<StatsSectionProps> = ({ items, isLoading, isError }) => {
  const count = (pred: (s: RequestStatus) => boolean) => items.filter((r) => pred(r.status)).length;
  const stats = {
    active: count((s) => ACTIVE_STATUSES.includes(s)),
    awaiting: count((s) => s === 'Open'),
    offered: count((s) => s === 'Covered' || s === 'InFulfilment'),
    fulfilled: count((s) => s === 'Completed'),
  };

  return (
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
  );
};