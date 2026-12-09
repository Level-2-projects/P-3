import React, { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Field, btnPrimary, btnSecondary, inputCls } from '../../general/components/form';
import { ErrorAlert, PageHeading } from '../../general/components/states';
import { DataTable, Modal, Pill, SectionCard, type Tone } from '../../general/components/surface';
import { ROLE_META } from '../../general/constants/roles';
import { errorMessage } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import { auditApi, type AuditEvent, type PaginatedResponse, type UserRole } from '../../lib/api';
import { AdminLayout } from './AdminLayout';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Admin.audit;
const cm = enMessages.Pages.Admin.common;
const ENTITY_TYPES = ['unit', 'donor', 'visit', 'donation', 'request', 'offer', 'user', 'policy', 'kb_article', 'institution', 'center'];
const TONE: Record<AuditEvent['outcome'], Tone> = { success: 'success', denied: 'danger', failure: 'warning' };
const ICON: Record<AuditEvent['outcome'], string> = { success: 'check_circle', denied: 'block', failure: 'error' };

interface Filters { entityType: string; entityId: string; actorId: string; from: string; to: string }
const EMPTY: Filters = { entityType: '', entityId: '', actorId: '', from: '', to: '' };

export const AuditLogs: React.FC = () => {
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [deniedOnly, setDeniedOnly] = useState(false);
  const [selected, setSelected] = useState<AuditEvent | null>(null);

  const q = useInfiniteQuery({
    queryKey: ['admin', 'audit', applied],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      auditApi.list<PaginatedResponse<AuditEvent>>(
        {
          limit: 25,
          cursor: pageParam,
          entityType: applied.entityType || undefined,
          entityId: applied.entityId.trim() || undefined,
          actorId: applied.actorId.trim() || undefined,
          from: applied.from ? `${applied.from}T00:00:00Z` : undefined,
          to: applied.to ? `${applied.to}T23:59:59Z` : undefined,
        },
        signal,
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const all = (q.data?.pages ?? [])
    .flatMap((p) => (Array.isArray(p?.items) ? p.items : []))
    .filter((r): r is AuditEvent => Boolean(r));

  const rows = deniedOnly ? all.filter((r) => r.outcome === 'denied') : all;
  const set = (k: keyof Filters) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDraft((d) => ({ ...d, [k]: ev.target.value }));
  const roleLabel = (r?: string | null) => (r && r in ROLE_META ? ROLE_META[r as UserRole].label : r ?? '—');

  return (
    <AdminLayout>
      <PageHeading icon="history" badge={m.badge} title={m.title} subtitle={m.subtitle} />

      <SectionCard title={m.filtersTitle} icon="filter_alt">
        <form
          onSubmit={(ev) => { ev.preventDefault(); setApplied(draft); }}
          className="grid sm:grid-cols-2 lg:grid-cols-5 gap-space-md items-end"
        >
          <Field label={m.filters.entityType} htmlFor="f-type">
            <select id="f-type" value={draft.entityType} onChange={set('entityType')} className={inputCls}>
              <option value="">{m.entityAll}</option>
              {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label={m.filters.entityId} htmlFor="f-eid">
            <input id="f-eid" value={draft.entityId} onChange={set('entityId')} className={`${inputCls} font-mono`} autoComplete="off" />
          </Field>
          <Field label={m.filters.actorId} htmlFor="f-actor">
            <input id="f-actor" value={draft.actorId} onChange={set('actorId')} className={`${inputCls} font-mono`} autoComplete="off" />
          </Field>
          <Field label={m.filters.from} htmlFor="f-from">
            <input id="f-from" type="date" value={draft.from} onChange={set('from')} className={inputCls} />
          </Field>
          <Field label={m.filters.to} htmlFor="f-to">
            <input id="f-to" type="date" value={draft.to} onChange={set('to')} className={inputCls} />
          </Field>
          <div className="flex flex-wrap gap-space-sm lg:col-span-5">
            <button type="submit" className={btnPrimary}><span className="material-symbols-outlined text-[20px]">search</span>{m.filters.apply}</button>
            <button type="button" onClick={() => { setDraft(EMPTY); setApplied(EMPTY); }} className={btnSecondary}>{m.filters.reset}</button>
            <label className="inline-flex items-center gap-space-xs font-label-md text-label-md text-secondary ms-auto cursor-pointer">
              <input type="checkbox" checked={deniedOnly} onChange={(ev) => setDeniedOnly(ev.target.checked)} className="accent-primary-container w-4 h-4" />
              {m.filters.deniedOnly}
            </label>
          </div>
        </form>
      </SectionCard>

      <SectionCard title={m.title} icon="list_alt" flush action={<span className="font-body-sm text-body-sm text-secondary">{rows.length} {m.loaded}</span>}>
        {q.isError ? (
          <div className="p-space-lg"><ErrorAlert message={errorMessage(q.error)} retryLabel={cm.retry} onRetry={() => void q.refetch()} /></div>
        ) : (
          <DataTable
            loading={q.isLoading}
            rows={rows}
            rowKey={(r) => r.id}
            onRowClick={setSelected}
            emptyIcon="manage_search"
            emptyTitle={m.emptyTitle}
            emptyBody={m.emptyBody}
            columns={[
              { key: 'time', header: m.cols.time, cell: (r) => <span className="font-body-sm text-body-sm whitespace-nowrap">{formatDateTime(r.eventAt)}</span> },
              { key: 'actor', header: m.cols.actor, cell: (r) => <span className="font-body-sm text-body-sm">{roleLabel(r.actorRole)}</span> },
              { key: 'action', header: m.cols.action, cell: (r) => <span className="font-mono text-label-md">{r.action}</span> },
              { key: 'entity', header: m.cols.entity, cell: (r) => <span className="font-body-sm text-body-sm text-secondary">{r.entityType}{r.entityId && <span className="font-mono"> · {r.entityId.slice(0, 8)}</span>}</span> },
              { key: 'outcome', header: m.cols.outcome, cell: (r) => <Pill tone={TONE[r.outcome]} icon={ICON[r.outcome]}>{m.outcome[r.outcome]}</Pill> },
            ]}
          />
        )}
        {q.hasNextPage && (
          <div className="p-space-lg text-center border-t border-outline-variant/30">
            <button type="button" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} className={btnSecondary}>
              {q.isFetchingNextPage ? '…' : cm.loadMore}
            </button>
          </div>
        )}
      </SectionCard>

      <Modal open={!!selected} placement="end" title={m.detail.title} subtitle={selected?.action} onClose={() => setSelected(null)}>
        {selected && (
          <>
            <Pill tone={TONE[selected.outcome]} icon={ICON[selected.outcome]}>{m.outcome[selected.outcome]}</Pill>
            <dl className="grid grid-cols-[8rem_1fr] gap-x-space-md gap-y-space-sm font-body-sm text-body-sm">
              {[
                [m.detail.eventAt, formatDateTime(selected.eventAt)],
                [m.detail.recordedAt, formatDateTime(selected.recordedAt)],
                [m.detail.actor, `${roleLabel(selected.actorRole)}${selected.actorId ? ` · ${selected.actorId}` : ''}`],
                [m.cols.entity, `${selected.entityType}${selected.entityId ? ` · ${selected.entityId}` : ''}`],
                [m.detail.institution, selected.institutionId ?? '—'],
                [m.detail.center, selected.centerId ?? '—'],
                [m.detail.request, selected.requestId ?? '—'],
              ].map(([k, v]) => (
                <React.Fragment key={k}>
                  <dt className="text-outline">{k}</dt>
                  <dd className="font-mono text-on-surface break-all">{v}</dd>
                </React.Fragment>
              ))}
            </dl>
            <div>
              <h3 className="font-label-lg text-label-lg text-on-surface mb-space-xs">{m.detail.meta}</h3>
              {selected.meta && Object.keys(selected.meta).length > 0 ? (
                <pre className="bg-inverse-surface text-inverse-on-surface rounded-xl p-space-md overflow-x-auto font-mono text-[12px] leading-5">{JSON.stringify(selected.meta, null, 2)}</pre>
              ) : (
                <p className="font-body-sm text-body-sm text-secondary">{m.detail.noMeta}</p>
              )}
            </div>
          </>
        )}
      </Modal>
    </AdminLayout>
  );
};