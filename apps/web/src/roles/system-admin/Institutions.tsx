import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Field, btnPrimary, btnSecondary, fieldA11y, inputCls } from '../../general/components/form';
import { ErrorAlert, PageHeading } from '../../general/components/states';
import { DataTable, Modal, Pill, Segmented, SearchInput, SectionCard } from '../../general/components/surface';
import { errorMessage } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import { identityApi, type AdminCenter, type AdminInstitution, type CenterLicense, type LicenseActivity } from '../../lib/api';
import { AdminLayout } from './AdminLayout';
import { useCenters, useInstitutions } from './hooks';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Admin.institutions;
const cm = enMessages.Pages.Admin.common;
const e = m.errors;

const GOVERNORATES = ['Cairo', 'Giza', 'Alexandria', 'Qalyubia', 'Port Said', 'Suez', 'Damietta', 'Dakahlia', 'Sharqia', 'Gharbia', 'Monufia', 'Kafr El Sheikh', 'Beheira', 'Ismailia', 'Fayoum', 'Beni Suef', 'Minya', 'Assiut', 'Sohag', 'Qena', 'Luxor', 'Aswan', 'Red Sea', 'New Valley', 'Matrouh', 'North Sinai', 'South Sinai'];
const KINDS = ['hospital', 'university', 'health_body'] as const;
const ACTIVITIES: readonly LicenseActivity[] = ['collect', 'test', 'store', 'issue'];
const num = (s: string) => s.trim() !== '' && Number.isFinite(Number(s));

const isValid = (l: CenterLicense) => Date.parse(l.validFrom) <= Date.now() && Date.parse(l.validTo) >= Date.now();

/* ---------------- Create institution ---------------- */
const instSchema = z.object({
  name: z.string().trim().min(3, e.name),
  kind: z.string().refine((v) => (KINDS as readonly string[]).includes(v), e.kind),
  governorate: z.string().refine((v) => GOVERNORATES.includes(v), e.governorate),
});
type InstValues = z.infer<typeof instSchema>;

const InstitutionModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<InstValues>({
    resolver: zodResolver(instSchema),
    defaultValues: { name: '', kind: 'hospital', governorate: '' },
  });
  const create = useMutation({
    mutationFn: (v: InstValues) => identityApi.createInstitution({ name: v.name.trim(), kind: v.kind, governorate: v.governorate }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'institutions'] });
      reset();
      onClose();
    },
  });
  const close = () => { create.reset(); onClose(); };
  return (
    <Modal
      open={open}
      title={m.form.institutionTitle}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{cm.cancel}</button>
          <button type="submit" form="create-institution" disabled={create.isPending} className={btnPrimary}>{create.isPending ? cm.saving : cm.save}</button>
        </>
      }
    >
      <form id="create-institution" noValidate onSubmit={handleSubmit((v) => create.mutate(v))} className="space-y-space-md">
        <Field label={m.form.name} htmlFor="i-name" required error={errors.name?.message}>
          <input {...register('name')} {...fieldA11y('i-name', !!errors.name)} className={inputCls} autoFocus autoComplete="off" />
        </Field>
        <div className="grid sm:grid-cols-2 gap-space-md">
          <Field label={m.form.kind} htmlFor="i-kind" required error={errors.kind?.message}>
            <select {...register('kind')} {...fieldA11y('i-kind', !!errors.kind)} className={inputCls}>
              {KINDS.map((k) => <option key={k} value={k}>{m.kind[k]}</option>)}
            </select>
          </Field>
          <Field label={m.form.governorate} htmlFor="i-gov" required error={errors.governorate?.message}>
            <select {...register('governorate')} {...fieldA11y('i-gov', !!errors.governorate)} className={inputCls}>
              <option value="">{m.form.select}</option>
              {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </Field>
        </div>
        {create.isError && <ErrorAlert message={errorMessage(create.error)} />}
      </form>
    </Modal>
  );
};

/* ---------------- Create center ---------------- */
const centerSchema = z.object({
  name: z.string().trim().min(3, e.name),
  type: z.string().refine((v) => v === 'collection' || v === 'storage', e.type),
  institutionId: z.string(),
  lat: z.string().refine((v) => num(v) && Number(v) >= 22 && Number(v) <= 32, e.lat),
  lng: z.string().refine((v) => num(v) && Number(v) >= 24 && Number(v) <= 37, e.lng),
});
type CenterValues = z.infer<typeof centerSchema>;

const CenterModal: React.FC<{ open: boolean; onClose: () => void; institutions: AdminInstitution[] }> = ({ open, onClose, institutions }) => {
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<CenterValues>({
    resolver: zodResolver(centerSchema),
    defaultValues: { name: '', type: 'collection', institutionId: '', lat: '', lng: '' },
  });
  const create = useMutation({
    mutationFn: (v: CenterValues) =>
      identityApi.createCenter({ name: v.name.trim(), type: v.type, institutionId: v.institutionId || null, lat: Number(v.lat), lng: Number(v.lng) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'centers'] });
      reset();
      onClose();
    },
  });
  const close = () => { create.reset(); onClose(); };
  return (
    <Modal
      open={open}
      title={m.form.centerTitle}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{cm.cancel}</button>
          <button type="submit" form="create-center" disabled={create.isPending} className={btnPrimary}>{create.isPending ? cm.saving : cm.save}</button>
        </>
      }
    >
      <form id="create-center" noValidate onSubmit={handleSubmit((v) => create.mutate(v))} className="space-y-space-md">
        <Field label={m.form.name} htmlFor="c-name" required error={errors.name?.message}>
          <input {...register('name')} {...fieldA11y('c-name', !!errors.name)} className={inputCls} autoFocus autoComplete="off" />
        </Field>
        <div className="grid sm:grid-cols-2 gap-space-md">
          <Field label={m.form.type} htmlFor="c-type" required error={errors.type?.message}>
            <select {...register('type')} {...fieldA11y('c-type', !!errors.type)} className={inputCls}>
              <option value="collection">{m.centerType.collection}</option>
              <option value="storage">{m.centerType.storage}</option>
            </select>
          </Field>
          <Field label={m.form.institution} htmlFor="c-inst">
            <select {...register('institutionId')} id="c-inst" className={inputCls}>
              <option value="">{m.form.institutionNone}</option>
              {institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </Field>
          <Field label={m.form.lat} htmlFor="c-lat" required error={errors.lat?.message}>
            <input {...register('lat')} {...fieldA11y('c-lat', !!errors.lat)} className={`${inputCls} font-mono`} inputMode="decimal" />
          </Field>
          <Field label={m.form.lng} htmlFor="c-lng" required error={errors.lng?.message}>
            <input {...register('lng')} {...fieldA11y('c-lng', !!errors.lng)} className={`${inputCls} font-mono`} inputMode="decimal" />
          </Field>
        </div>
        {create.isError && <ErrorAlert message={errorMessage(create.error)} />}
      </form>
    </Modal>
  );
};

/* ---------------- Licenses ---------------- */
const licSchema = z
  .object({
    activity: z.string().refine((v) => (ACTIVITIES as readonly string[]).includes(v), e.activity),
    licenseNo: z.string().trim().min(3, e.number),
    validFrom: z.string().min(1, e.from),
    validTo: z.string().min(1, e.to),
  })
  .refine((v) => !v.validFrom || !v.validTo || v.validTo > v.validFrom, { path: ['validTo'], message: e.range });
type LicValues = z.infer<typeof licSchema>;

const LicensesModal: React.FC<{ center: AdminCenter | null; onClose: () => void }> = ({ center, onClose }) => {
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<LicValues>({
    resolver: zodResolver(licSchema),
    defaultValues: { activity: 'collect', licenseNo: '', validFrom: '', validTo: '' },
  });
  const add = useMutation({
    mutationFn: (v: LicValues) => identityApi.addCenterLicense(center!.id, v),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'centers'] });
      reset();
    },
  });
  const licenses = center?.licenses ?? [];
  const close = () => { add.reset(); onClose(); };
  return (
    <Modal open={!!center} placement="end" title={m.licenses.title} subtitle={center?.name} onClose={close}>
      {center?.type === 'collection' && !licenses.some((l) => l.activity === 'collect' && isValid(l)) && (
        <p role="status" className="font-body-sm text-body-sm text-warning bg-warning-container rounded-lg px-space-md py-space-sm">{m.licenses.collectNote}</p>
      )}
      {licenses.length === 0 ? (
        <p className="font-body-md text-body-md text-secondary">{m.licenses.none}</p>
      ) : (
        <ul className="space-y-space-sm">
          {licenses.map((l) => (
            <li key={`${l.activity}-${l.licenseNo}`} className="border border-outline-variant/40 rounded-xl p-space-md flex items-center justify-between gap-space-md">
              <div>
                <p className="font-label-lg text-label-lg text-on-surface">{m.activity[l.activity]}</p>
                <p className="font-mono text-body-sm text-secondary">{l.licenseNo}</p>
                <p className="font-body-sm text-body-sm text-outline">{formatDateTime(l.validFrom)} → {formatDateTime(l.validTo)}</p>
              </div>
              <Pill tone={isValid(l) ? 'success' : 'danger'} icon={isValid(l) ? 'verified' : 'event_busy'}>{isValid(l) ? m.licenses.valid : m.licenses.expired}</Pill>
            </li>
          ))}
        </ul>
      )}

      <form noValidate onSubmit={handleSubmit((v) => add.mutate(v))} className="border-t border-outline-variant/40 pt-space-md space-y-space-md">
        <h3 className="font-title-md text-title-md text-on-surface">{m.licenses.add}</h3>
        <div className="grid sm:grid-cols-2 gap-space-md">
          <Field label={m.licenses.activityLabel} htmlFor="l-act" required error={errors.activity?.message}>
            <select {...register('activity')} {...fieldA11y('l-act', !!errors.activity)} className={inputCls}>
              {ACTIVITIES.map((a) => <option key={a} value={a}>{m.activity[a]}</option>)}
            </select>
          </Field>
          <Field label={m.licenses.number} htmlFor="l-no" required error={errors.licenseNo?.message}>
            <input {...register('licenseNo')} {...fieldA11y('l-no', !!errors.licenseNo)} className={`${inputCls} font-mono`} autoComplete="off" />
          </Field>
          <Field label={m.licenses.validFrom} htmlFor="l-from" required error={errors.validFrom?.message}>
            <input type="date" {...register('validFrom')} {...fieldA11y('l-from', !!errors.validFrom)} className={inputCls} />
          </Field>
          <Field label={m.licenses.validTo} htmlFor="l-to" required error={errors.validTo?.message}>
            <input type="date" {...register('validTo')} {...fieldA11y('l-to', !!errors.validTo)} className={inputCls} />
          </Field>
        </div>
        {add.isError && <ErrorAlert message={errorMessage(add.error)} />}
        <button type="submit" disabled={add.isPending} className={btnPrimary}>{add.isPending ? m.licenses.adding : m.licenses.addBtn}</button>
      </form>
    </Modal>
  );
};

/* ---------------- Page ---------------- */
export const Institutions: React.FC = () => {
  const [tab, setTab] = useState<'institutions' | 'centers'>('institutions');
  const [q, setQ] = useState('');
  const [newInst, setNewInst] = useState(false);
  const [newCenter, setNewCenter] = useState(false);
  const [licenseFor, setLicenseFor] = useState<string | null>(null);

  const inst = useInstitutions();
  const centers = useCenters();
  const needle = q.trim().toLowerCase();

  const instRows = useMemo(() => (inst.data ?? []).filter((i) => !needle || `${i.name} ${i.governorate}`.toLowerCase().includes(needle)), [inst.data, needle]);
  const centerRows = useMemo(() => (centers.data ?? []).filter((c) => !needle || `${c.name} ${c.institutionName ?? ''}`.toLowerCase().includes(needle)), [centers.data, needle]);
  const licenseCenter = (centers.data ?? []).find((c) => c.id === licenseFor) ?? null;

  return (
    <AdminLayout>
      <PageHeading
        icon="domain"
        badge={m.badge}
        title={m.title}
        subtitle={m.subtitle}
        action={
          <button type="button" className={btnPrimary} onClick={() => (tab === 'institutions' ? setNewInst(true) : setNewCenter(true))}>
            <span className="material-symbols-outlined text-[20px]">add</span>
            {tab === 'institutions' ? m.newInstitution : m.newCenter}
          </button>
        }
      />

      <SectionCard
        title={tab === 'institutions' ? m.tabs.institutions : m.tabs.centers}
        icon={tab === 'institutions' ? 'domain' : 'local_hospital'}
        flush
        action={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'institutions', label: m.tabs.institutions, count: inst.data?.length },
              { value: 'centers', label: m.tabs.centers, count: centers.data?.length },
            ]}
          />
        }
      >
        <div className="p-space-lg pb-space-md max-w-md"><SearchInput value={q} onChange={setQ} placeholder={m.search} /></div>

        {tab === 'institutions' ? (
          inst.isError ? (
            <div className="p-space-lg pt-0"><ErrorAlert message={errorMessage(inst.error)} retryLabel={cm.retry} onRetry={() => void inst.refetch()} /></div>
          ) : (
            <DataTable
              loading={inst.isLoading}
              rows={instRows}
              rowKey={(i) => i.id}
              emptyIcon="domain_disabled"
              emptyTitle={m.emptyTitle}
              emptyBody={m.emptyBody}
              columns={[
                { key: 'name', header: m.cols.name, cell: (i) => <span className="font-label-lg text-label-lg">{i.name}</span> },
                { key: 'kind', header: m.cols.kind, cell: (i) => <Pill tone="info">{m.kind[i.kind]}</Pill> },
                { key: 'gov', header: m.cols.governorate, cell: (i) => i.governorate },
                { key: 'centers', header: m.cols.centers, cell: (i) => <span className="font-mono">{i.centersCount ?? '—'}</span> },
                { key: 'status', header: m.cols.status, cell: (i) => <Pill tone={i.status === 'active' ? 'success' : 'neutral'}>{i.status === 'active' ? cm.active : cm.suspended}</Pill> },
              ]}
            />
          )
        ) : centers.isError ? (
          <div className="p-space-lg pt-0"><ErrorAlert message={errorMessage(centers.error)} retryLabel={cm.retry} onRetry={() => void centers.refetch()} /></div>
        ) : (
          <DataTable
            loading={centers.isLoading}
            rows={centerRows}
            rowKey={(c) => c.id}
            emptyIcon="local_hospital"
            emptyTitle={m.centersEmptyTitle}
            emptyBody={m.centersEmptyBody}
            columns={[
              { key: 'name', header: m.cols.name, cell: (c) => <span className="font-label-lg text-label-lg">{c.name}</span> },
              { key: 'type', header: m.cols.type, cell: (c) => <Pill tone="primary">{m.centerType[c.type]}</Pill> },
              { key: 'inst', header: m.cols.institution, cell: (c) => c.institutionName ?? <span className="text-outline">{m.standalone}</span> },
              {
                key: 'lic', header: m.cols.licenses,
                cell: (c) => (
                  <div className="flex flex-wrap gap-space-xs">
                    {(c.licenses ?? []).length === 0 && <span className="text-outline">—</span>}
                    {(c.licenses ?? []).map((l) => (
                      <Pill key={l.activity} tone={isValid(l) ? 'success' : 'danger'}>{m.activity[l.activity]}</Pill>
                    ))}
                  </div>
                ),
              },
              {
                key: 'actions', header: m.cols.actions,
                cell: (c) => (
                  <button type="button" onClick={() => setLicenseFor(c.id)} className={`${btnSecondary} !py-1.5 !px-space-md`}>
                    <span className="material-symbols-outlined text-[18px]">verified</span>
                    {m.manageLicenses}
                  </button>
                ),
              },
            ]}
          />
        )}
      </SectionCard>

      <InstitutionModal open={newInst} onClose={() => setNewInst(false)} />
      <CenterModal open={newCenter} onClose={() => setNewCenter(false)} institutions={inst.data ?? []} />
      <LicensesModal center={licenseCenter} onClose={() => setLicenseFor(null)} />
    </AdminLayout>
  );
};