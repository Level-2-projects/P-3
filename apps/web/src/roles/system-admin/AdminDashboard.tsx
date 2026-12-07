import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../general/hooks/useAuth';
import { EmptyState, ListSkeleton } from '../../general/components/states';
import { Hero, Pill, SectionCard, StatTile, type Tone } from '../../general/components/surface';
import { formatDateTime } from '../../general/utils/formatters';
import { auditApi, type AuditEvent, type PaginatedResponse } from '../../lib/api';
import { AdminLayout } from './AdminLayout';
import { useInstitutions, useKb, usePolicyDrafts, useUsers } from './hooks';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Admin.dashboard;
const a = enMessages.Pages.Admin.audit;
const TONE: Record<AuditEvent['outcome'], Tone> = { success: 'success', denied: 'danger', failure: 'warning' };

const QUICK = [
  { to: '/system-admin/institutions', icon: 'domain_add', label: m.quick.institution },
  { to: '/system-admin/users', icon: 'person_add', label: m.quick.user },
  { to: '/system-admin/policies', icon: 'edit_note', label: m.quick.policy },
  { to: '/system-admin/content-review', icon: 'post_add', label: m.quick.article },
];

const RowLink: React.FC<{ to: string; title: string; meta: string; icon: string }> = ({ to, title, meta, icon }) => (
  <li>
    <Link to={to} className="flex items-center gap-space-md p-space-md rounded-xl hover:bg-surface-container-low transition-colors">
      <span className="material-symbols-outlined text-[22px] w-10 h-10 rounded-lg bg-primary-fixed/50 text-primary-container flex items-center justify-center">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-label-lg text-label-lg text-on-surface truncate">{title}</p>
        <p className="font-body-sm text-body-sm text-secondary truncate">{meta}</p>
      </div>
      <span className="material-symbols-outlined text-[20px] text-outline">chevron_right</span>
    </Link>
  </li>
);

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const drafts = usePolicyDrafts();
  const kb = useKb('pending');
  const inst = useInstitutions();
  const users = useUsers();
  const audit = useQuery({
    queryKey: ['admin', 'audit', 'recent'],
    queryFn: ({ signal }) => auditApi.list<PaginatedResponse<AuditEvent>>({ limit: 8 }, signal),
    refetchInterval: 30_000,
  });

  const openDrafts = (drafts.data ?? []).filter((d) => d.status === 'draft' || d.status === 'pending');
  const pendingKb = kb.data ?? [];
  const v = (loading: boolean, n: number) => (loading ? '—' : n);

  return (
    <AdminLayout>
      <Hero eyebrow={m.badge} title={`${m.welcome}${user?.name ? `, ${user.name.split(' ')[0]}` : ''}`} subtitle={m.subtitle}>
        <div className="flex flex-wrap gap-space-sm">
          {QUICK.map((q) => (
            <Link key={q.to} to={q.to} className="inline-flex items-center gap-space-xs bg-on-primary/15 hover:bg-on-primary/25 backdrop-blur px-space-md py-space-sm rounded-lg font-label-lg text-label-lg transition-all">
              <span className="material-symbols-outlined text-[20px]">{q.icon}</span>
              {q.label}
            </Link>
          ))}
        </div>
      </Hero>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter">
        <StatTile icon="policy" label={m.stats.policies} value={v(drafts.isLoading, openDrafts.length)} tone="warning" to="/system-admin/policies" />
        <StatTile icon="menu_book" label={m.stats.content} value={v(kb.isLoading, pendingKb.length)} tone="warning" to="/system-admin/content-review" />
        <StatTile icon="domain" label={m.stats.institutions} value={v(inst.isLoading, inst.data?.length ?? 0)} to="/system-admin/institutions" />
        <StatTile icon="group" label={m.stats.users} value={v(users.isLoading, users.data?.filter((u) => u.status === 'active').length ?? 0)} tone="success" to="/system-admin/users" />
      </div>

      <div className="grid lg:grid-cols-2 gap-gutter">
        <SectionCard title={m.panels.policies} icon="policy" action={<Link to="/system-admin/policies" className="font-label-lg text-label-lg text-primary hover:underline">{m.viewAll}</Link>}>
          {drafts.isLoading ? <ListSkeleton rows={2} /> : openDrafts.length === 0 ? (
            <EmptyState icon="task_alt" title={m.allClear} />
          ) : (
            <ul>{openDrafts.slice(0, 4).map((d) => <RowLink key={d.id} to="/system-admin/policies" icon="edit_note" title={`v${d.versionNo} · ${d.changes.map((c) => c.code).join(', ')}`} meta={d.changeReason} />)}</ul>
          )}
        </SectionCard>

        <SectionCard title={m.panels.content} icon="menu_book" action={<Link to="/system-admin/content-review" className="font-label-lg text-label-lg text-primary hover:underline">{m.viewAll}</Link>}>
          {kb.isLoading ? <ListSkeleton rows={2} /> : pendingKb.length === 0 ? (
            <EmptyState icon="task_alt" title={m.allClear} />
          ) : (
            <ul>{pendingKb.slice(0, 4).map((k) => <RowLink key={k.id} to="/system-admin/content-review" icon="article" title={k.question} meta={k.authorName ?? ''} />)}</ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title={m.panels.activity} icon="history" flush action={<Link to="/system-admin/audit-logs" className="font-label-lg text-label-lg text-primary hover:underline">{m.viewAll}</Link>}>
        {audit.isLoading ? (
          <div className="p-space-lg"><ListSkeleton rows={3} /></div>
        ) : (audit.data?.items ?? []).length === 0 ? (
          <div className="p-space-lg"><EmptyState icon="manage_search" title={a.emptyTitle} /></div>
        ) : (
          <ul className="divide-y divide-outline-variant/30">
            {audit.data!.items.map((ev) => (
              <li key={ev.id} className="flex flex-wrap items-center justify-between gap-space-md px-space-lg py-space-md">
                <div className="flex items-center gap-space-md min-w-0">
                  <Pill tone={TONE[ev.outcome]}>{a.outcome[ev.outcome]}</Pill>
                  <span className="font-mono text-label-md truncate">{ev.action}</span>
                  <span className="font-body-sm text-body-sm text-secondary">{ev.entityType}</span>
                </div>
                <span className="font-body-sm text-body-sm text-outline">{formatDateTime(ev.eventAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </AdminLayout>
  );
};