import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Field, btnPrimary, btnSecondary, fieldA11y, inputCls } from '../../general/components/form';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeading } from '../../general/components/states';
import { ConfirmModal, DataTable, Modal, Pill, SectionCard, Segmented, type Column } from '../../general/components/surface';
import { BLOOD_GROUPS, COMPONENTS, componentLabel } from '../../general/constants/blood';
import { errorMessage } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import {
  bankApi, inventoryApi,
  type PaginatedResponse, type StockUnit, type UnitStatus,
} from '../../lib/api';
import { countOf, useBankAction, useExpiredUnits, useExpiringUnits } from './hooks';
import { BankLayout, DaysLeft, UnitStatusPill, useUnitDrawer } from './shared';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Bank;
const iv = m.inventory;
type Tab = 'stock' | 'expiry' | 'evaluation' | 'temperature';
const TABS: Tab[] = ['stock', 'expiry', 'evaluation', 'temperature'];
const STATUSES: UnitStatus[] = ['Quarantined', 'Blocked', 'Released', 'Reserved', 'Issued', 'InTransit', 'Received', 'Returned', 'Recalled', 'Expired', 'Discarded'];

const unitCols = (open: (c: string) => void, extra?: Column<StockUnit>): Column<StockUnit>[] => [
  {
    key: 'unit', header: iv.cols.unit,
    cell: (u) => <button type="button" onClick={(e) => { e.stopPropagation(); open(u.unitNumber); }} className="font-mono text-label-md text-primary hover:underline">{u.unitNumber}</button>,
  },
  { key: 'group', header: iv.cols.group, cell: (u) => <span className="font-mono font-semibold">{u.bloodGroup}</span> },
  { key: 'component', header: iv.cols.component, cell: (u) => componentLabel(u.component) },
  { key: 'status', header: iv.cols.status, cell: (u) => <UnitStatusPill status={u.status} /> },
  {
    key: 'expiry', header: iv.cols.expiry,
    cell: (u) => (
      <div className="flex flex-wrap items-center gap-space-sm">
        <span className="font-body-sm text-body-sm whitespace-nowrap">{formatDateTime(u.expiryAt)}</span>
        <DaysLeft iso={u.expiryAt} />
      </div>
    ),
  },
  ...(extra ? [extra] : []),
];

const selectCls = 'h-11 px-space-md rounded-lg border border-outline-variant bg-surface-container-lowest font-body-md text-body-md';

/* ---------------- Stock ---------------- */
const StockTab: React.FC = () => {
  const { openUnit } = useUnitDrawer();
  const [f, setF] = useState({ group: '', component: '', status: '' });
  const q = useInfiniteQuery({
    queryKey: ['bank', 'inventory', 'stock', f],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      inventoryApi.getStock<PaginatedResponse<StockUnit>>(
        { limit: 25, cursor: pageParam, group: f.group || undefined, component: f.component || undefined, status: f.status || undefined },
        signal,
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  const total = q.data?.pages[0]?.total;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  return (
    <SectionCard title={iv.tabs.stock} icon="inventory_2" flush action={total != null ? <span className="font-body-sm text-body-sm text-secondary">{total} {m.common.units}</span> : undefined}>
      <div className="flex flex-wrap gap-space-sm p-space-lg pb-space-md">
        <select aria-label={iv.stock.allGroups} value={f.group} onChange={set('group')} className={selectCls}>
          <option value="">{iv.stock.allGroups}</option>
          {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select aria-label={iv.stock.allComponents} value={f.component} onChange={set('component')} className={selectCls}>
          <option value="">{iv.stock.allComponents}</option>
          {COMPONENTS.map((c) => <option key={c} value={c}>{componentLabel(c)}</option>)}
        </select>
        <select aria-label={iv.stock.allStatuses} value={f.status} onChange={set('status')} className={selectCls}>
          <option value="">{iv.stock.allStatuses}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{m.unitStatus[s]}</option>)}
        </select>
      </div>
      {q.isError ? (
        <div className="p-space-lg pt-0"><ErrorAlert message={errorMessage(q.error)} retryLabel={m.common.retry} onRetry={() => void q.refetch()} /></div>
      ) : (
        <DataTable loading={q.isLoading} rows={rows} rowKey={(u) => u.id} onRowClick={(u) => openUnit(u.unitNumber)} columns={unitCols(openUnit)} emptyIcon="inventory_2" emptyTitle={iv.stock.emptyTitle} emptyBody={iv.stock.emptyBody} />
      )}
      {q.hasNextPage && (
        <div className="p-space-lg text-center border-t border-outline-variant/30">
          <button type="button" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} className={btnSecondary}>{q.isFetchingNextPage ? '…' : m.common.loadMore}</button>
        </div>
      )}
    </SectionCard>
  );
};

/* ---------------- Expiry + removal ---------------- */
const ExpiryTab: React.FC = () => {
  const { openUnit } = useUnitDrawer();
  const [days, setDays] = useState<3 | 7 | 14>(7);
  const [target, setTarget] = useState<StockUnit | null>(null);
  const expired = useExpiredUnits();
  const expiring = useExpiringUnits(days);
  const remove = useBankAction(
    (u: StockUnit) => inventoryApi.confirmRemoval(u.id, { reason: 'expired' }),
    () => setTarget(null),
  );
  const removeCol: Column<StockUnit> = {
    key: 'actions', header: '',
    cell: (u) => (
      <button type="button" onClick={(e) => { e.stopPropagation(); setTarget(u); }} className={`${btnSecondary} !py-1.5 !px-space-md`}>
        <span className="material-symbols-outlined text-[18px]">delete</span>{iv.expiry.remove}
      </button>
    ),
  };

  return (
    <div className="space-y-space-lg">
      <SectionCard title={iv.expiry.expiredTitle} icon="delete_sweep" flush action={<Pill tone={countOf(expired.data) ? 'danger' : 'success'}>{countOf(expired.data)}</Pill>}>
        {expired.isError ? (
          <div className="p-space-lg"><ErrorAlert message={errorMessage(expired.error)} retryLabel={m.common.retry} onRetry={() => void expired.refetch()} /></div>
        ) : (
          <DataTable loading={expired.isLoading} rows={expired.data?.items ?? []} rowKey={(u) => u.id} columns={unitCols(openUnit, removeCol)} emptyIcon="task_alt" emptyTitle={iv.expiry.emptyExpired} />
        )}
      </SectionCard>

      <SectionCard
        title={iv.expiry.expiringTitle}
        icon="hourglass_bottom"
        flush
        action={<Segmented value={String(days) as '3' | '7' | '14'} onChange={(v) => setDays(Number(v) as 3 | 7 | 14)} options={[{ value: '3', label: '3d' }, { value: '7', label: '7d' }, { value: '14', label: '14d' }]} />}
      >
        {expiring.isError ? (
          <div className="p-space-lg"><ErrorAlert message={errorMessage(expiring.error)} retryLabel={m.common.retry} onRetry={() => void expiring.refetch()} /></div>
        ) : (
          <DataTable loading={expiring.isLoading} rows={expiring.data?.items ?? []} rowKey={(u) => u.id} onRowClick={(u) => openUnit(u.unitNumber)} columns={unitCols(openUnit)} emptyIcon="task_alt" emptyTitle={iv.expiry.emptyExpiring} />
        )}
      </SectionCard>

      <ConfirmModal
        open={!!target}
        danger
        title={iv.expiry.confirmTitle}
        body={iv.expiry.confirmBody}
        confirmLabel={iv.expiry.confirmBtn}
        cancelLabel={m.common.cancel}
        busy={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
        onConfirm={() => target && remove.mutate(target)}
        onClose={() => { remove.reset(); setTarget(null); }}
      />
    </div>
  );
};

/* ---------------- Evaluation (Returned / Recalled) ---------------- */
/** BM may evaluate Returned (pass, fail) and discard Recalled. Other moves are physician-only (SAD 7.1 rows 16-19). */
const OUTCOMES: Partial<Record<UnitStatus, ('pass' | 'fail' | 'discard')[]>> = {
  Returned: ['pass', 'fail'],
  Recalled: ['discard'],
};

const EvaluateModal: React.FC<{ unit: StockUnit | null; onClose: () => void }> = ({ unit, onClose }) => {
  const options = (unit && OUTCOMES[unit.status]) ?? [];
  const [outcome, setOutcome] = useState<string>(options[0] ?? '');
  const [reason, setReason] = useState('');
  const evaluate = useBankAction(
    () => inventoryApi.evaluateUnit(unit!.id, { outcome, reason }),
    onClose,
  );
  const close = () => { evaluate.reset(); onClose(); };
  return (
    <Modal
      open={!!unit}
      title={iv.evaluation.modalTitle}
      subtitle={unit ? `${unit.unitNumber} · ${m.unitStatus[unit.status]}` : undefined}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{m.common.cancel}</button>
          <button type="button" disabled={!outcome || !reason || evaluate.isPending} onClick={() => evaluate.mutate()} className={btnPrimary}>
            {evaluate.isPending ? iv.evaluation.submitting : iv.evaluation.submit}
          </button>
        </>
      }
    >
      <Field label={iv.evaluation.outcome} htmlFor="e-outcome" required>
        <select id="e-outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} className={inputCls}>
          {options.map((o) => <option key={o} value={o}>{iv.evaluation.outcomes[o]}</option>)}
        </select>
      </Field>
      <Field label={iv.evaluation.reason} htmlFor="e-reason" required>
        <select id="e-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
          <option value="">{iv.evaluation.select}</option>
          {Object.entries(iv.evaluation.reasons).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </Field>
      {evaluate.isError && <ErrorAlert message={errorMessage(evaluate.error)} />}
    </Modal>
  );
};

const useStatus = (status: UnitStatus) =>
  useQuery({
    queryKey: ['bank', 'inventory', 'status', status],
    queryFn: ({ signal }) => inventoryApi.getStock<PaginatedResponse<StockUnit>>({ limit: 100, status }, signal),
    select: (d) => d.items,
    refetchInterval: 30_000,
  });

const EvaluationTab: React.FC = () => {
  const { openUnit } = useUnitDrawer();
  const [target, setTarget] = useState<StockUnit | null>(null);
  const returned = useStatus('Returned');
  const recalled = useStatus('Recalled');
  const rows = [...(returned.data ?? []), ...(recalled.data ?? [])];
  const loading = returned.isLoading || recalled.isLoading;
  const err = returned.error ?? recalled.error;

  const evalCol: Column<StockUnit> = {
    key: 'actions', header: '',
    cell: (u) => (
      <button type="button" disabled={!OUTCOMES[u.status]} onClick={(e) => { e.stopPropagation(); setTarget(u); }} className={`${btnSecondary} !py-1.5 !px-space-md`}>
        <span className="material-symbols-outlined text-[18px]">fact_check</span>{iv.evaluation.evaluate}
      </button>
    ),
  };

  return (
    <SectionCard title={iv.evaluation.title} icon="fact_check" flush>
      <p className="px-space-lg pt-space-lg font-body-sm text-body-sm text-secondary">{iv.evaluation.hint}</p>
      {err ? (
        <div className="p-space-lg"><ErrorAlert message={errorMessage(err)} /></div>
      ) : (
        <DataTable loading={loading} rows={rows} rowKey={(u) => u.id} onRowClick={(u) => openUnit(u.unitNumber)} columns={unitCols(openUnit, evalCol)} emptyIcon="task_alt" emptyTitle={iv.evaluation.emptyTitle} emptyBody={iv.evaluation.emptyBody} />
      )}
      <EvaluateModal key={target?.id ?? 'none'} unit={target} onClose={() => setTarget(null)} />
    </SectionCard>
  );
};

/* ---------------- Temperature log ---------------- */
const tempSchema = z.object({
  device: z.string().trim().min(2, iv.temperature.errors.device),
  value: z.string().refine((v) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= -50 && Number(v) <= 60, iv.temperature.errors.value),
  action: z.string().max(200, iv.temperature.errors.action),
});
type TempValues = z.infer<typeof tempSchema>;

const TemperatureTab: React.FC = () => {
  const logs = useQuery({ queryKey: ['bank', 'temperature'], queryFn: ({ signal }) => bankApi.listTemperatureLogs({ limit: 20 }, signal), select: (d) => d.items });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<TempValues>({ resolver: zodResolver(tempSchema), defaultValues: { device: '', value: '', action: '' } });
  const log = useBankAction(
    (v: TempValues) => inventoryApi.logTemperature({ deviceLabel: v.device.trim(), valueC: Number(v.value), actionTaken: v.action.trim() || undefined }),
    () => reset(),
  );

  return (
    <div className="grid lg:grid-cols-[22rem_1fr] gap-gutter items-start">
      <SectionCard title={iv.temperature.title} icon="thermostat">
        <form noValidate onSubmit={handleSubmit((v) => log.mutate(v))} className="space-y-space-md">
          <Field label={iv.temperature.device} htmlFor="t-device" required error={errors.device?.message}>
            <input {...register('device')} {...fieldA11y('t-device', !!errors.device)} className={inputCls} autoComplete="off" />
          </Field>
          <Field label={iv.temperature.value} htmlFor="t-value" required error={errors.value?.message}>
            <input {...register('value')} {...fieldA11y('t-value', !!errors.value)} className={`${inputCls} font-mono`} inputMode="decimal" />
          </Field>
          <Field label={iv.temperature.action} htmlFor="t-action" hint={iv.temperature.actionHint} error={errors.action?.message}>
            <input {...register('action')} {...fieldA11y('t-action', !!errors.action)} className={inputCls} autoComplete="off" />
          </Field>
          {log.isError && <ErrorAlert message={errorMessage(log.error)} />}
          <button type="submit" disabled={log.isPending} className={btnPrimary}>{log.isPending ? iv.temperature.submitting : iv.temperature.submit}</button>
        </form>
      </SectionCard>

      <SectionCard title={iv.temperature.recent} icon="history" flush>
        {logs.isError ? (
          <div className="p-space-lg"><ErrorAlert message={errorMessage(logs.error)} retryLabel={m.common.retry} onRetry={() => void logs.refetch()} /></div>
        ) : (
          <DataTable
            loading={logs.isLoading}
            rows={logs.data ?? []}
            rowKey={(l) => l.id}
            emptyIcon="thermostat"
            emptyTitle={iv.temperature.emptyTitle}
            emptyBody={iv.temperature.emptyBody}
            columns={[
              { key: 'time', header: iv.temperature.cols.time, cell: (l) => <span className="font-body-sm text-body-sm whitespace-nowrap">{formatDateTime(l.recordedAt)}</span> },
              { key: 'device', header: iv.temperature.cols.device, cell: (l) => l.deviceLabel },
              { key: 'value', header: iv.temperature.cols.value, cell: (l) => <span className="font-mono">{l.valueC} °C</span> },
              { key: 'status', header: iv.temperature.cols.status, cell: (l) => (l.deviation ? <Pill tone="danger" icon="warning">{iv.temperature.deviation}</Pill> : <Pill tone="success" icon="check_circle">{iv.temperature.ok}</Pill>) },
              { key: 'action', header: iv.temperature.cols.action, cell: (l) => <span className="text-secondary">{l.actionTaken ?? '—'}</span> },
            ]}
          />
        )}
      </SectionCard>
    </div>
  );
};

/* ---------------- Page ---------------- */
export const BankInventory: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : 'stock';
  const expired = useExpiredUnits();

  return (
    <BankLayout>
      <PageHeading icon="inventory_2" badge={iv.badge} title={iv.title} subtitle={iv.subtitle} />
      <div>
        <Segmented
          value={tab}
          onChange={(t) => setParams({ tab: t }, { replace: true })}
          options={[
            { value: 'stock', label: iv.tabs.stock },
            { value: 'expiry', label: iv.tabs.expiry, count: countOf(expired.data) },
            { value: 'evaluation', label: iv.tabs.evaluation },
            { value: 'temperature', label: iv.tabs.temperature },
          ]}
        />
      </div>
      {tab === 'stock' && <StockTab />}
      {tab === 'expiry' && <ExpiryTab />}
      {tab === 'evaluation' && <EvaluationTab />}
      {tab === 'temperature' && <TemperatureTab />}
    </BankLayout>
  );
};