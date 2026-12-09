import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../general/hooks/useAuth';
import { Field, btnPrimary, btnSecondary, fieldA11y, inputCls } from '../../general/components/form';
import { ErrorAlert, PageContainer, PageHeading } from '../../general/components/states';
import { Hero, FormSection, Pill, type Tone } from '../../general/components/surface';
import {
  BLOOD_GROUPS, COMPONENTS, PRIORITIES, componentLabel, isBloodGroup, isComponent, isPriority, splitGroup,
} from '../../general/constants/blood';
import { errorText } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import {
  isApiError, newIdempotencyKey, requestsApi,
  type BloodGroup, type CreatedRequest, type JsonObject, type PatientLookupResult, type RequestPriority,
} from '../../lib/api';
import enMessages from '../../../messages/en.json';
import { readAssistantPrefill } from '../../general/assistant/prefill';

const m = enMessages.Pages.Doctor.newRequest;
const c = enMessages.Pages.Doctor.common;
const e = m.errors;
const s = m.summary;
const MAX_QTY = 20;

const PRIORITY_UI: Record<RequestPriority, { icon: string; tone: Tone; checked: string }> = {
  routine: { icon: 'schedule', tone: 'neutral', checked: 'peer-checked:bg-secondary peer-checked:text-on-secondary peer-checked:border-secondary' },
  urgent: { icon: 'priority_high', tone: 'warning', checked: 'peer-checked:bg-warning peer-checked:text-on-primary peer-checked:border-warning' },
  emergency: { icon: 'emergency', tone: 'danger', checked: 'peer-checked:bg-error peer-checked:text-on-error peer-checked:border-error' },
};

const digits = (s: string) =>
  s
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');

const schema = z.object({
  nationalId: z.string().refine((v) => digits(v).length === 14, e.nationalId),
  fullName: z.string().refine((v) => v.trim().split(/\s+/).filter(Boolean).length >= 4, e.fullName),
  address: z.string().trim().min(5, e.address),
  component: z.string().refine((v) => isComponent(v), e.component),
  group: z.string().refine((v): boolean => isBloodGroup(v), e.group),
  qty: z.string().refine((v) => /^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_QTY, e.qty),
  priority: z.string().refine((v): boolean => isPriority(v), e.priority),
  hb: z.string().refine((v) => v === '' || (Number(v) >= 5 && Number(v) <= 25), e.hb), // plausibility 5-25 (Appendix A)
  indication: z.string(),
  indicationNote: z.string().max(300, e.note),
});
type FormValues = z.infer<typeof schema>;

/** Values coming from the assistant's open_request_form card. Defaults only: validated against allow-lists. */
function readPrefill(params: URLSearchParams): Partial<FormValues> {
  const out: Partial<FormValues> = {};
  const component = params.get('component');
  const group = params.get('group')?.replace(' ', '+'); // "+" arrives as a space in query strings
  const qty = params.get('qty');
  const priority = params.get('priority');
  if (component && isComponent(component)) out.component = component;
  if (group && isBloodGroup(group)) out.group = group;
  if (qty && /^\d{1,2}$/.test(qty) && Number(qty) >= 1 && Number(qty) <= MAX_QTY) out.qty = qty;
  if (priority && isPriority(priority)) out.priority = priority;
  return out;
}

function buildBody(v: FormValues): JsonObject {
  const { abo, rh } = splitGroup(v.group as BloodGroup);
  return {
    patient: { nationalId: digits(v.nationalId), fullName: v.fullName.trim(), address: v.address.trim() },
    component: v.component,
    abo,
    rh,
    qty: Number(v.qty),
    priority: v.priority,
    patientHb: v.hb ? Number(v.hb) : undefined,
    indication: [v.indication, v.indicationNote.trim()].filter(Boolean).join(' - ') || undefined,
  };
}

const SummaryRow: React.FC<{ icon: string; label: string; children: React.ReactNode }> = ({ icon, label, children }) => (
  <div className="flex items-start gap-space-md">
    <span className="material-symbols-outlined text-[20px] text-outline mt-0.5">{icon}</span>
    <div className="min-w-0">
      <p className="font-label-sm text-label-sm text-outline">{label}</p>
      <div className="font-body-md text-body-md text-on-surface break-words">{children}</div>
    </div>
  </div>
);


export const NewRequest: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const location = useLocation();
  const [{ defaults, prefilled }] = useState(() => {
    const a = readAssistantPrefill(location.state);
    const p: Partial<FormValues> = a
      ? { component: a.component, group: a.group, qty: String(a.qty), priority: a.priority }
      : readPrefill(params);
    return {
      prefilled: Object.keys(p).length > 0,
      defaults: {
        nationalId: '', fullName: '', address: '', component: 'red_cells', group: '', qty: '1',
        priority: 'urgent', hb: '', indication: '', indicationNote: '', ...p,
      } as FormValues,
    };
  });
  const [now] = useState(() => formatDateTime(new Date().toISOString()));

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  /* ---- patient lookup (POST, identifier in the body only) ---- */
  const lookup = useMutation({
    mutationFn: (nationalId: string) => requestsApi.lookupPatient<PatientLookupResult>({ nationalId }),
    onSuccess: (res) => {
      if (!res.found) return;
      setValue('fullName', res.fullName ?? '', { shouldValidate: true });
      setValue('address', res.address ?? '', { shouldValidate: true });
      autofilled.current = true;
    },
  });
  const lastLookup = useRef('');
  const autofilled = useRef(false);
  const nid = digits(watch('nationalId') ?? '');

  useEffect(() => {
    if (nid.length !== 14) {
      if (lastLookup.current) {
        lastLookup.current = '';
        lookup.reset();
        if (autofilled.current) {
          setValue('fullName', '');
          setValue('address', '');
          autofilled.current = false;
        }
      }
      return;
    }
    if (nid === lastLookup.current) return;
    lastLookup.current = nid;
    lookup.mutate(nid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nid]);

  const known = lookup.data?.found === true;

  /* ---- submit ---- */
  const keyRef = useRef(newIdempotencyKey());
  const create = useMutation({
    mutationFn: ({ v }: { v: FormValues; print: boolean }) =>
      requestsApi.create<CreatedRequest>(buildBody(v), { idempotencyKey: keyRef.current }),
    onSuccess: async (res, { print }) => {
      await queryClient.invalidateQueries({ queryKey: ['requests'] });
      navigate(print ? `/doctor/print/request/${res.id}` : `/doctor/offers?request=${res.id}`);
    },
    onError: (err) => {
      // a refused body must not be replayed under the same idempotency key
      if (!isApiError(err) || !err.isNetwork) keyRef.current = newIdempotencyKey();
    },
  });
  const submit = (print: boolean) => handleSubmit((v) => create.mutate({ v, print }));

  /* ---- live summary ---- */
  const w = watch();
  const priority = (isPriority(w.priority) ? w.priority : 'urgent') as RequestPriority;
  const qtyNum = Number(w.qty) || 0;
  const bump = (d: number) => setValue('qty', String(Math.min(MAX_QTY, Math.max(1, (qtyNum || 1) + d))), { shouldValidate: true });
  const checks = [
    { ok: nid.length === 14, label: s.nid },
    { ok: w.fullName.trim().split(/\s+/).filter(Boolean).length >= 4, label: s.name },
    { ok: w.address.trim().length >= 5, label: s.address },
    { ok: isBloodGroup(w.group), label: s.group },
  ];
  const ready = checks.every((x) => x.ok);

  return (
    <PageContainer>
      <PageHeading icon="bloodtype" title={m.title} subtitle={m.subtitle} />

      {prefilled && (
        <p role="status" className="flex items-center gap-space-sm font-body-sm text-body-sm text-on-secondary-container bg-secondary-container rounded-xl px-space-md py-space-sm">
          <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
          {m.prefilled}
        </p>
      )}

      <form onSubmit={submit(false)} noValidate className="space-y-space-lg">
        <div className="grid xl:grid-cols-[1fr_22rem] gap-gutter items-start">
          <div className="space-y-space-lg">
            {/* 1. Requester (read only) */}
            <FormSection step={1} icon="badge" title={m.sections.requester}>
              <div className="grid md:grid-cols-3 gap-space-md">
                {[
                  [m.fields.hospital, user?.institutionName ?? '—'],
                  [m.fields.doctor, user?.name ?? '—'],
                  [m.fields.dateTime, now],
                ].map(([label, value]) => (
                  <Field key={label} label={label} htmlFor={`ro-${label}`}>
                    <input id={`ro-${label}`} className={inputCls} readOnly tabIndex={-1} value={value} />
                  </Field>
                ))}
              </div>
            </FormSection>

            {/* 2. Patient */}
            <FormSection step={2} icon="person" title={m.sections.patient}>
              <div className="grid md:grid-cols-2 gap-space-md">
                <Field label={m.fields.nationalId} htmlFor="nationalId" required hint={m.fields.nationalIdHint} error={errors.nationalId?.message}>
                  <input
                    {...register('nationalId')}
                    {...fieldA11y('nationalId', !!errors.nationalId)}
                    className={`${inputCls} font-mono tracking-wider`}
                    inputMode="numeric"
                    autoComplete="off"
                    autoFocus
                    maxLength={20}
                  />
                </Field>
                <div className="flex items-center md:pt-6" aria-live="polite">
                  {lookup.isPending && <Pill icon="progress_activity">{m.lookup.searching}</Pill>}
                  {known && <Pill tone="success" icon="verified_user">{m.lookup.known}</Pill>}
                  {lookup.data && !known && <Pill tone="warning" icon="person_add">{m.lookup.new}</Pill>}
                  {lookup.isError && <Pill tone="warning" icon="error">{m.lookup.failed}</Pill>}
                </div>
                <Field label={m.fields.fullName} htmlFor="fullName" required error={errors.fullName?.message}>
                  <input {...register('fullName')} {...fieldA11y('fullName', !!errors.fullName)} className={inputCls} readOnly={known} autoComplete="off" />
                </Field>
                <Field label={m.fields.address} htmlFor="address" required error={errors.address?.message}>
                  <input {...register('address')} {...fieldA11y('address', !!errors.address)} className={inputCls} readOnly={known} autoComplete="off" />
                </Field>
              </div>
            </FormSection>

            {/* 3. Blood */}
            <FormSection step={3} icon="water_drop" title={m.sections.blood}>
              <div className="grid md:grid-cols-2 gap-space-md">
                <Field label={m.fields.component} htmlFor="component" required error={errors.component?.message}>
                  <select {...register('component')} {...fieldA11y('component', !!errors.component)} className={inputCls}>
                    {COMPONENTS.map((v) => (
                      <option key={v} value={v}>{componentLabel(v)}</option>
                    ))}
                  </select>
                </Field>
                <Field label={m.fields.qty} htmlFor="qty" required error={errors.qty?.message}>
                  <div className="flex items-stretch gap-space-xs">
                    <button type="button" onClick={() => bump(-1)} disabled={qtyNum <= 1} aria-label={m.qty.decrease} className="w-11 h-11 rounded-lg bg-surface-container hover:bg-surface-container-high disabled:opacity-40">
                      <span className="material-symbols-outlined text-[20px]">remove</span>
                    </button>
                    <input {...register('qty')} {...fieldA11y('qty', !!errors.qty)} className={`${inputCls} font-mono text-center text-title-md`} inputMode="numeric" maxLength={2} />
                    <button type="button" onClick={() => bump(1)} disabled={qtyNum >= MAX_QTY} aria-label={m.qty.increase} className="w-11 h-11 rounded-lg bg-surface-container hover:bg-surface-container-high disabled:opacity-40">
                      <span className="material-symbols-outlined text-[20px]">add</span>
                    </button>
                  </div>
                </Field>
              </div>

              <fieldset className="space-y-space-sm">
                <legend className="font-label-md text-label-md text-on-surface">
                  {m.fields.group} <span className="text-error">*</span>
                </legend>
                <div className="grid grid-cols-4 gap-space-sm">
                  {BLOOD_GROUPS.map((g) => (
                    <label key={g} className="cursor-pointer">
                      <input type="radio" value={g} className="peer sr-only" {...register('group')} />
                      <span className="flex flex-col items-center justify-center h-16 rounded-xl border border-outline-variant bg-surface-container-lowest font-mono text-title-md font-semibold text-on-surface transition-all hover:border-primary-container hover:bg-primary-fixed/30 peer-checked:border-primary-container peer-checked:bg-gradient-to-br peer-checked:from-primary-container peer-checked:to-primary peer-checked:text-on-primary peer-checked:shadow-card peer-focus-visible:ring-2 peer-focus-visible:ring-primary-container/40">
                        <span className="material-symbols-outlined text-[14px] opacity-70">water_drop</span>
                        {g}
                      </span>
                    </label>
                  ))}
                </div>
                {errors.group && <p role="alert" className="font-body-sm text-body-sm text-error">{errors.group.message}</p>}
              </fieldset>

              <fieldset className="space-y-space-sm">
                <legend className="font-label-md text-label-md text-on-surface">
                  {m.fields.priority} <span className="text-error">*</span>
                </legend>
                <div className="grid grid-cols-3 gap-space-sm">
                  {PRIORITIES.map((p) => (
                    <label key={p} className="cursor-pointer">
                      <input type="radio" value={p} className="peer sr-only" {...register('priority')} />
                      <span className={`flex items-center justify-center gap-space-xs min-h-12 rounded-xl border border-outline-variant font-label-lg text-label-lg text-on-surface transition-all hover:bg-surface-container peer-focus-visible:ring-2 peer-focus-visible:ring-primary-container/40 ${PRIORITY_UI[p].checked}`}>
                        <span className="material-symbols-outlined text-[20px]">{PRIORITY_UI[p].icon}</span>
                        {c.priority[p]}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </FormSection>

            {/* 4. Extra */}
            <FormSection step={4} icon="clinical_notes" title={m.sections.extra}>
              <div className="grid md:grid-cols-2 gap-space-md">
                <Field label={m.fields.hb} htmlFor="hb" hint={m.fields.hbHint} error={errors.hb?.message}>
                  <input {...register('hb')} {...fieldA11y('hb', !!errors.hb)} className={`${inputCls} font-mono`} inputMode="decimal" />
                </Field>
                <Field label={m.fields.indication} htmlFor="indication">
                  <select {...register('indication')} id="indication" className={inputCls}>
                    <option value="">{m.fields.indicationNone}</option>
                    {m.indications.map((i) => (
                      <option key={i} value={i}>{i}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label={m.fields.indicationNote} htmlFor="indicationNote" error={errors.indicationNote?.message}>
                <textarea {...register('indicationNote')} {...fieldA11y('indicationNote', !!errors.indicationNote)} rows={2} className={`${inputCls} h-auto py-space-sm`} />
              </Field>
            </FormSection>
          </div>

          {/* Live summary */}
          <aside aria-label={s.title} className="xl:sticky xl:top-24 bg-surface-container-lowest rounded-xl shadow-card border border-outline-variant/30 overflow-hidden">
            <div className="bg-gradient-to-br from-primary-container via-primary to-inverse-surface text-on-primary p-space-lg flex items-center gap-space-md">
              <span className="font-mono text-headline-md font-bold w-16 h-16 rounded-2xl bg-on-primary/15 backdrop-blur flex items-center justify-center">
                {isBloodGroup(w.group) ? w.group : '?'}
              </span>
              <div>
                <p className="font-label-sm text-label-sm uppercase tracking-widest text-on-primary-container">{s.title}</p>
                <p className="font-title-lg text-title-lg">{componentLabel(w.component)}</p>
                <p className="font-mono text-body-md">× {qtyNum || '—'}</p>
              </div>
            </div>
            <div className="p-space-lg space-y-space-md">
              <SummaryRow icon="flag" label={m.fields.priority}>
                <Pill tone={PRIORITY_UI[priority].tone} icon={PRIORITY_UI[priority].icon}>{c.priority[priority]}</Pill>
              </SummaryRow>
              <SummaryRow icon="person" label={s.patient}>{w.fullName.trim() || <span className="text-outline">{s.notEntered}</span>}</SummaryRow>
              <SummaryRow icon="domain" label={m.fields.hospital}>{user?.institutionName ?? '—'}</SummaryRow>
              <SummaryRow icon="stethoscope" label={s.requestedBy}>{user?.name ?? '—'}</SummaryRow>
            </div>
            <div className="border-t border-outline-variant/40 p-space-lg space-y-space-sm bg-surface-container-low/60">
              <p className="font-label-md text-label-md text-secondary">{s.checklist}</p>
              <ul className="space-y-space-xs">
                {checks.map((x) => (
                  <li key={x.label} className={`flex items-center gap-space-sm font-body-sm text-body-sm ${x.ok ? 'text-success' : 'text-secondary'}`}>
                    <span className="material-symbols-outlined text-[18px]">{x.ok ? 'check_circle' : 'radio_button_unchecked'}</span>
                    {x.label}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        {create.isError && <ErrorAlert message={errorText(c.errors, create.error)} />}

        <div className="sticky bottom-0 -mx-margin px-margin py-space-md bg-surface/90 backdrop-blur-md border-t border-outline-variant/40 flex flex-wrap items-center justify-between gap-space-sm">
          <p className={`font-label-md text-label-md flex items-center gap-space-xs ${ready ? 'text-success' : 'text-secondary'}`}>
            <span className="material-symbols-outlined text-[18px]">{ready ? 'task_alt' : 'pending'}</span>
            {ready ? s.ready : `${checks.filter((x) => x.ok).length}/${checks.length}`}
          </p>
          <div className="flex flex-wrap gap-space-sm">
            <button type="button" disabled={create.isPending} onClick={submit(true)} className={btnSecondary}>
              <span className="material-symbols-outlined text-[20px]">print</span>
              {m.actions.submitPrint}
            </button>
            <button type="submit" disabled={create.isPending} className={`${btnPrimary} !px-space-xl`}>
              <span className="material-symbols-outlined text-[20px]">send</span>
              {create.isPending ? m.actions.submitting : m.actions.submit}
            </button>
          </div>
        </div>
      </form>
    </PageContainer>
  );
};