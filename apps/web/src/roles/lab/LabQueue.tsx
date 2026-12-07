import React from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { Pill, SectionCard, StatTile } from '../../general/components/surface';
import { UnitStatusPill } from '../../general/components/widgets';
import { componentLabel } from '../../general/constants/blood';
import { errorMessage } from '../../lib/apiErrors';
import type { LabUnit } from '../../lib/api';
import { awaitingReview, pendingOrders, useLabCrossmatches, useLabTyping, useLabUnits } from './hooks';
import { LabLayout } from './shared';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Lab;
const q = m.queue;

const QueueRow: React.FC<{ to: string; unit: LabUnit; meta: string }> = ({ to, unit, meta }) => (
  <li>
    <Link to={to} className="flex items-center gap-space-md p-space-md rounded-xl hover:bg-surface-container-low transition-colors">
      <span className="material-symbols-outlined text-[22px] w-10 h-10 rounded-lg bg-primary-fixed/50 text-primary-container flex items-center justify-center">science</span>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-label-lg font-semibold text-on-surface truncate">{unit.unitNumber}</p>
        <p className="font-body-sm text-body-sm text-secondary truncate">{componentLabel(unit.component)} · {meta}</p>
      </div>
      <UnitStatusPill status={unit.status} />
    </Link>
  </li>
);

const CountRow: React.FC<{ to: string; icon: string; label: string; count: number | string }> = ({ to, icon, label, count }) => (
  <li>
    <Link to={to} className="flex items-center gap-space-md p-space-md rounded-xl hover:bg-surface-container-low transition-colors">
      <span className="material-symbols-outlined text-[22px] w-10 h-10 rounded-lg bg-primary-fixed/50 text-primary-container flex items-center justify-center">{icon}</span>
      <span className="flex-1 font-label-lg text-label-lg text-on-surface">{label}</span>
      <Pill tone={count === 0 ? 'success' : 'warning'}>{count}</Pill>
    </Link>
  </li>
);

export const LabQueue: React.FC = () => {
  const units = useLabUnits();
  const typing = useLabTyping();
  const xm = useLabCrossmatches();

  const all = units.data ?? [];
  const entry = all.filter((u) => pendingOrders(u).length > 0);
  const review = all.filter((u) => awaitingReview(u).length > 0);
  const typingTodo = (typing.data ?? []).filter((s) => s.status !== 'reviewed').length;
  const xmTodo = (xm.data ?? []).filter((x) => !x.crossmatch?.reviewed).length;
  const v = (loading: boolean, n: number) => (loading ? '—' : n);

  return (
    <LabLayout>
      <PageHeading icon="biotech" badge={q.badge} title={q.title} subtitle={q.subtitle} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter">
        <StatTile icon="science" label={q.stats.entry} value={v(units.isLoading, entry.length)} tone="warning" to="/lab/results" />
        <StatTile icon="rule" label={q.stats.review} value={v(units.isLoading, review.length)} tone="warning" to="/lab/results?tab=review" />
        <StatTile icon="bloodtype" label={q.stats.typing} value={v(typing.isLoading, typingTodo)} to="/lab/crossmatch" />
        <StatTile icon="compare_arrows" label={q.stats.crossmatch} value={v(xm.isLoading, xmTodo)} to="/lab/crossmatch?tab=crossmatch" />
      </div>

      {units.isError && <ErrorAlert message={errorMessage(units.error)} retryLabel={m.common.retry} onRetry={() => void units.refetch()} />}

      <div className="grid lg:grid-cols-2 gap-gutter items-start">
        <SectionCard title={q.panels.entry} icon="science" action={<Link to="/lab/results" className="font-label-lg text-label-lg text-primary hover:underline">{q.viewAll}</Link>}>
          {units.isLoading ? <ListSkeleton rows={3} /> : entry.length === 0 ? (
            <EmptyState icon="task_alt" title={q.nothing} />
          ) : (
            <ul>{entry.slice(0, 6).map((u) => <QueueRow key={u.id} unit={u} to={`/lab/results?unit=${encodeURIComponent(u.unitNumber)}`} meta={q.testsLeft.replace('{n}', String(pendingOrders(u).length))} />)}</ul>
          )}
        </SectionCard>

        <SectionCard title={q.panels.review} icon="rule" action={<Link to="/lab/results?tab=review" className="font-label-lg text-label-lg text-primary hover:underline">{q.viewAll}</Link>}>
          {units.isLoading ? <ListSkeleton rows={3} /> : review.length === 0 ? (
            <EmptyState icon="task_alt" title={q.nothing} />
          ) : (
            <ul>{review.slice(0, 6).map((u) => <QueueRow key={u.id} unit={u} to={`/lab/results?tab=review&unit=${encodeURIComponent(u.unitNumber)}`} meta={q.toReview.replace('{n}', String(awaitingReview(u).length))} />)}</ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title={q.panels.bench} icon="compare_arrows">
        <ul>
          <CountRow to="/lab/crossmatch" icon="bloodtype" label={q.stats.typing} count={v(typing.isLoading, typingTodo)} />
          <CountRow to="/lab/crossmatch?tab=crossmatch" icon="compare_arrows" label={q.stats.crossmatch} count={v(xm.isLoading, xmTodo)} />
        </ul>
      </SectionCard>
    </LabLayout>
  );
};