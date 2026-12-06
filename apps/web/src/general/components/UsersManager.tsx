import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { Field, btnPrimary, btnSecondary, fieldA11y, inputCls } from './form';
import { ConfirmModal, DataTable, Modal, Pill, SearchInput, SectionCard, StatTile, Avatar, type Tone } from './surface';
import { ErrorAlert } from './states';
import { CENTER_ROLES, LICENSE_ROLES, ROLES, ROLE_META } from '../constants/roles';
import { errorMessage } from '../../lib/apiErrors';
import { adminApi, identityApi, type AdminUser, type JsonObject, type UserRole } from '../../lib/api';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Admin.users;
const e = m.errors;
const STATUS_TONE: Record<AdminUser['status'], Tone> = { active: 'success', suspended: 'neutral', locked: 'warning' };

const generatePassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const a = new Uint32Array(16);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => chars[n % chars.length]).join('');
};

const schema = z
  .object({
    name: z.string().trim().min(3, e.name),
    email: z.string().trim().email(e.email),
    role: z.string().min(1, e.role),
    institutionId: z.string(),
    centerId: z.string(),
    licenseNo: z.string().trim(),
    password: z.string().min(12, e.password),
  })
  .superRefine((v, ctx) => {
    const role = v.role as UserRole;
    if (role !== 'system_admin' && !v.institutionId) ctx.addIssue({ code: 'custom', path: ['institutionId'], message: e.institution });
    if (CENTER_ROLES.includes(role) && !v.centerId) ctx.addIssue({ code: 'custom', path: ['centerId'], message: e.center });
    if (LICENSE_ROLES.includes(role) && v.licenseNo.length < 3) ctx.addIssue({ code: 'custom', path: ['licenseNo'], message: e.license });
  });
type FormValues = z.infer<typeof schema>;

const CreateUserModal: React.FC<{ open: boolean; onClose: () => void; scope: 'system' | 'institution' }> = ({ open, onClose, scope }) => {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const fixedInstitution = scope === 'institution' ? me?.institutionId ?? '' : '';
  const institutions = useQuery({ queryKey: ['admin', 'institutions'], queryFn: ({ signal }) => adminApi.listInstitutions(signal), select: (d) => d.items, enabled: scope === 'system' && open });
  const centers = useQuery({ queryKey: ['admin', 'centers'], queryFn: ({ signal }) => adminApi.listCenters(signal), select: (d) => d.items, enabled: open });

  const { register, handleSubmit, watch, reset, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', role: '', institutionId: fixedInstitution, centerId: '', licenseNo: '', password: '' },
  });
  const role = watch('role') as UserRole | '';
  const institutionId = scope === 'institution' ? fixedInstitution : watch('institutionId');
  const needsCenter = !!role && CENTER_ROLES.includes(role);
  const needsLicense = !!role && LICENSE_ROLES.includes(role);
  const centerOptions = (centers.data ?? []).filter((c) => !institutionId || c.institutionId === institutionId);
  const roleOptions = ROLES.filter((r) => r !== 'system_admin' && (scope === 'system' || r !== 'facility_admin'));

  const create = useMutation({
    mutationFn: (v: FormValues) => {
      const body: JsonObject = {
        name: v.name.trim(),
        email: v.email.trim(),
        role: v.role,
        institutionId: v.institutionId || undefined,
        centerId: needsCenter ? v.centerId : undefined,
        professionalLicenseNo: needsLicense ? v.licenseNo : undefined,
        password: v.password,
      };
      return identityApi.createUser(body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      reset();
      onClose();
    },
  });
  const close = () => { create.reset(); onClose(); };

  return (
    <Modal
      open={open}
      title={m.form.title}
      subtitle={m.form.subtitle}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={btnSecondary}>{enMessages.Pages.Admin.common.cancel}</button>
          <button type="submit" form="create-user" disabled={create.isPending} className={btnPrimary}>
            {create.isPending ? m.form.submitting : m.form.submit}
          </button>
        </>
      }
    >
      <form id="create-user" noValidate onSubmit={handleSubmit((v) => create.mutate(v))} className="space-y-space-md">
        <div className="grid sm:grid-cols-2 gap-space-md">
          <Field label={m.form.name} htmlFor="u-name" required error={errors.name?.message}>
            <input {...register('name')} {...fieldA11y('u-name', !!errors.name)} className={inputCls} autoComplete="off" autoFocus />
          </Field>
          <Field label={m.form.email} htmlFor="u-email" required error={errors.email?.message}>
            <input {...register('email')} {...fieldA11y('u-email', !!errors.email)} type="email" className={inputCls} autoComplete="off" />
          </Field>
        </div>
        <Field label={m.form.role} htmlFor="u-role" required error={errors.role?.message}>
          <select {...register('role')} {...fieldA11y('u-role', !!errors.role)} className={inputCls}>
            <option value="">{m.form.roleSelect}</option>
            {roleOptions.map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}
          </select>
        </Field>
        {scope === 'system' && (
          <Field label={m.form.institution} htmlFor="u-inst" required error={errors.institutionId?.message}>
            <select {...register('institutionId', { onChange: () => setValue('centerId', '') })} {...fieldA11y('u-inst', !!errors.institutionId)} className={inputCls}>
              <option value="">{m.form.institutionSelect}</option>
              {(institutions.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </Field>
        )}
        {needsCenter && (
          <Field label={m.form.center} htmlFor="u-center" required error={errors.centerId?.message} hint={centerOptions.length === 0 ? m.noCenter : undefined}>
            <select {...register('centerId')} {...fieldA11y('u-center', !!errors.centerId)} className={inputCls}>
              <option value="">{m.form.centerSelect}</option>
              {centerOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )}
        {needsLicense && (
          <Field label={m.form.license} htmlFor="u-license" required hint={m.form.licenseHint} error={errors.licenseNo?.message}>
            <input {...register('licenseNo')} {...fieldA11y('u-license', !!errors.licenseNo)} className={`${inputCls} font-mono`} autoComplete="off" />
          </Field>
        )}
        <Field label={m.form.password} htmlFor="u-pass" required hint={m.form.passwordHint} error={errors.password?.message}>
          <div className="flex gap-space-sm">
            <input {...register('password')} {...fieldA11y('u-pass', !!errors.password)} className={`${inputCls} font-mono`} autoComplete="new-password" />
            <button type="button" onClick={() => setValue('password', generatePassword(), { shouldValidate: true })} className={btnSecondary}>
              <span className="material-symbols-outlined text-[20px]">autorenew</span>
              {m.form.generate}
            </button>
          </div>
        </Field>
        {create.isError && <ErrorAlert message={errorMessage(create.error)} />}
      </form>
    </Modal>
  );
};

export const UsersManager: React.FC<{ scope: 'system' | 'institution' }> = ({ scope }) => {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: ({ signal }) => adminApi.listUsers(signal),
    select: (d) => d.items,
  });
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const [target, setTarget] = useState<AdminUser | null>(null);

  const users = data ?? [];
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!role || u.role === role) &&
        (!status || u.status === status) &&
        (!needle || `${u.name ?? ''} ${u.email}`.toLowerCase().includes(needle)),
    );
  }, [users, q, role, status]);

  const toggle = useMutation({
    mutationFn: (u: AdminUser) => identityApi.updateUserStatus(u.id, { status: u.status === 'active' ? 'suspended' : 'active' }),
    onSuccess: async () => {
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
  const suspending = target?.status === 'active';

  return (
    <div className="space-y-space-lg">
      <div className="grid sm:grid-cols-3 gap-gutter-mobile md:gap-gutter">
        <StatTile icon="group" label={m.stats.total} value={isLoading ? '—' : users.length} />
        <StatTile icon="check_circle" label={m.stats.active} value={isLoading ? '—' : users.filter((u) => u.status === 'active').length} tone="success" />
        <StatTile icon="block" label={m.stats.suspended} value={isLoading ? '—' : users.filter((u) => u.status !== 'active').length} tone="warning" />
      </div>

      <SectionCard
        title={m.title}
        icon="badge"
        flush
        action={
          <button type="button" onClick={() => setCreating(true)} className={btnPrimary}>
            <span className="material-symbols-outlined text-[20px]">person_add</span>
            {m.newUser}
          </button>
        }
      >
        <div className="flex flex-wrap gap-space-sm p-space-lg pb-space-md">
          <div className="flex-1 min-w-56"><SearchInput value={q} onChange={setQ} placeholder={m.search} /></div>
          <select aria-label={m.filterRole} value={role} onChange={(ev) => setRole(ev.target.value)} className="h-11 px-space-md rounded-lg border border-outline-variant bg-surface-container-lowest font-body-md text-body-md">
            <option value="">{m.filterRole}</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}
          </select>
          <select aria-label={m.filterStatus} value={status} onChange={(ev) => setStatus(ev.target.value)} className="h-11 px-space-md rounded-lg border border-outline-variant bg-surface-container-lowest font-body-md text-body-md">
            <option value="">{m.filterStatus}</option>
            {(['active', 'suspended', 'locked'] as const).map((s) => <option key={s} value={s}>{m.status[s]}</option>)}
          </select>
        </div>

        {isError ? (
          <div className="p-space-lg pt-0"><ErrorAlert message={errorMessage(error)} retryLabel={enMessages.Pages.Admin.common.retry} onRetry={() => void refetch()} /></div>
        ) : (
          <DataTable
            loading={isLoading}
            rows={rows}
            rowKey={(u) => u.id}
            emptyIcon="group_off"
            emptyTitle={m.emptyTitle}
            emptyBody={m.emptyBody}
            columns={[
              {
                key: 'user', header: m.cols.user,
                cell: (u) => (
                  <div className="flex items-center gap-space-md">
                    <Avatar name={u.name ?? u.email} size="sm" />
                    <div className="min-w-0">
                      <p className="font-label-lg text-label-lg text-on-surface truncate">{u.name ?? '—'}{u.id === me?.id && <span className="text-outline"> ({m.you})</span>}</p>
                      <p className="font-body-sm text-body-sm text-secondary truncate">{u.email}</p>
                    </div>
                  </div>
                ),
              },
              { key: 'role', header: m.cols.role, cell: (u) => <Pill tone="info" icon={ROLE_META[u.role].icon}>{ROLE_META[u.role].label}</Pill> },
              {
                key: 'scope', header: m.cols.scope,
                cell: (u) => (
                  <div className="font-body-sm text-body-sm">
                    <p className="text-on-surface">{u.institutionName ?? '—'}</p>
                    {u.centerName && <p className="text-secondary">{u.centerName}</p>}
                  </div>
                ),
              },
              { key: 'license', header: m.cols.license, cell: (u) => <span className="font-mono text-body-sm">{u.professionalLicenseNo ?? '—'}</span> },
              { key: 'status', header: m.cols.status, cell: (u) => <Pill tone={STATUS_TONE[u.status]}>{m.status[u.status]}</Pill> },
              {
                key: 'actions', header: m.cols.actions,
                cell: (u) => (
                  <button
                    type="button"
                    disabled={u.id === me?.id}
                    onClick={() => setTarget(u)}
                    className={`${btnSecondary} !py-1.5 !px-space-md`}
                  >
                    {u.status === 'active' ? m.suspend : m.activate}
                  </button>
                ),
              },
            ]}
          />
        )}
      </SectionCard>

      <CreateUserModal open={creating} onClose={() => setCreating(false)} scope={scope} />

      <ConfirmModal
        open={!!target}
        danger={suspending}
        title={suspending ? m.confirm.suspendTitle : m.confirm.activateTitle}
        body={suspending ? m.confirm.suspendBody : m.confirm.activateBody}
        confirmLabel={suspending ? m.confirm.suspendBtn : m.confirm.activateBtn}
        cancelLabel={enMessages.Pages.Admin.common.cancel}
        busy={toggle.isPending}
        error={toggle.isError ? errorMessage(toggle.error) : null}
        onConfirm={() => target && toggle.mutate(target)}
        onClose={() => { toggle.reset(); setTarget(null); }}
      />
    </div>
  );
};