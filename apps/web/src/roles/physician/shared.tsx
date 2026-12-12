import React from 'react';
import { EmptyState, ErrorAlert, ListSkeleton, PageContainer } from '../../general/components/states';
import { SectionCard, SubNav } from '../../general/components/surface';
import { errorMessage } from '../../lib/apiErrors';
import en from '../../../messages/en/physician.json';

const m = en.Physician;
const NAV = [
  { to: '/physician/decisions', label: m.nav.decisions, icon: 'how_to_reg' },
  { to: '/physician/release', label: m.nav.release, icon: 'verified' },
];

export const PhysicianLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <PageContainer><SubNav items={NAV} />{children}</PageContainer>
);

interface Props<T> {
  title: string; emptyTitle: string; emptyBody: string; pickTitle: string; pickBody: string;
  query: { data?: T[]; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  selectedId: string | null;
  onSelect: (id: string) => void;
  row: (item: T) => React.ReactNode;
  detail: (item: T) => React.ReactNode;
}

export function QueueView<T extends { id: string }>({ query: q, selectedId, onSelect, row, detail, ...t }: Props<T>) {
  const items = q.data ?? [];
  const selected = items.find((i) => i.id === selectedId);
  return (
    <div className="grid lg:grid-cols-[22rem_1fr] gap-gutter items-start">
      <SectionCard title={t.title} icon="list_alt">
        {q.isLoading ? <ListSkeleton /> : q.isError ? (
          <ErrorAlert message={errorMessage(q.error)} retryLabel={m.common.retry} onRetry={() => void q.refetch()} />
        ) : items.length === 0 ? <EmptyState icon="task_alt" title={t.emptyTitle} body={t.emptyBody} /> : (
          <ul className="space-y-space-sm">
            {items.map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => onSelect(i.id)} aria-current={i.id === selectedId ? 'true' : undefined}
                  className={`w-full text-start p-space-md rounded-xl border ${i.id === selectedId ? 'border-primary-container bg-primary-fixed/30' : 'border-outline-variant/40 hover:bg-surface-container-low'}`}>
                  {row(i)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      {/* key resets form state when the selection changes */}
      <section key={selected?.id}>{selected ? detail(selected) : <EmptyState icon="touch_app" title={t.pickTitle} body={t.pickBody} />}</section>
    </div>
  );
}
