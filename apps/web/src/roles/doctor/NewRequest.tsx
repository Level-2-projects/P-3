import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../general/hooks/useAuth';
import { ChipRadio, Field, btnPrimary, btnSecondary, fieldA11y, inputCls } from '../../general/components/form';
import { ErrorAlert, PageContainer, PageHeading } from '../../general/components/states';
import {
  BLOOD_GROUPS,
  COMPONENTS,
  PRIORITIES,
  componentLabel,
  isBloodGroup,
  isComponent,
  isPriority,
  splitGroup,
} from '../../general/constants/blood';
import { errorText } from '../../lib/apiErrors';
import { formatDateTime } from '../../general/utils/formatters';
import {
  isApiError,
  newIdempotencyKey,
  requestsApi,
  type BloodGroup,
  type CreatedRequest,
  type JsonObject,
  type PatientLookupResult,
} from '../../lib/api';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Doctor.newRequest;
const c = enMessages.Pages.Doctor.common;
const e = m.errors;
const MAX_QTY = 20;

const digits = (s: string) =>
  s
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');

const schema = z.object({
  nationalId: z.string().refine((v) => digits(v).length === 14, e.nationalId),
  fullName: z
    .string()
    .refine((v) => v.trim().split(/\s+/).filter(Boolean).length >= 4, e.fullName),
  address: z.string().trim().min(5, e.address),
  component: z.string().refine((v) => isComponent(v), e.component),
  group: z.string().refine((v) => isBloodGroup(v), e.group),
  qty: z.string().refine((v) => /^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_QTY, e.qty),
  priority: z.string().refine((v) => isPriority(v), e.priority),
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

export const NewRequest: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [{ defaults, prefilled }] = useState(() => {
    const p = readPrefill(params);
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

  return (
    <PageContainer>
      <PageHeading title={m.title} subtitle={m.subtitle} />

      {prefilled && (
        <p role="status" className="font-body-sm text-body-sm text-on-secondary-container bg-secondary-container rounded-lg px-space-md py-space-sm">
          {m.prefilled}
        </p>
      )}

      <form onSubmit={submit(false)} noValidate className="space-y-space-lg">
        {/* Requester (read only) */}
        <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md">
          <h2 className="font-title-md text-title-md text-on-surface">{m.sections.requester}</h2>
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
        </section>

        {/* Patient */}
        <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md">
          <h2 className="font-title-md text-title-md text-on-surface">{m.sections.patient}</h2>
          <div className="grid md:grid-cols-2 gap-space-md">
            <Field label={m.fields.nationalId} htmlFor="nationalId" required hint={m.fields.nationalIdHint} error={errors.nationalId?.message}>
              <input
                {...register('nationalId')}
                {...fieldA11y('nationalId', !!errors.nationalId)}
                className={`${inputCls} font-mono`}
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                maxLength={20}
              />
            </Field>
            <div className="flex items-end pb-1 font-body-sm text-body-sm" aria-live="polite">
              {lookup.isPending && <span className="text-secondary">{m.lookup.searching}</span>}
              {known && <span className="text-success">{m.lookup.known}</span>}
              {lookup.data && !known && <span className="text-warning">{m.lookup.new}</span>}
              {lookup.isError && <span className="text-warning">{m.lookup.failed}</span>}
            </div>
            <Field label={m.fields.fullName} htmlFor="fullName" required error={errors.fullName?.message}>
              <input {...register('fullName')} {...fieldA11y('fullName', !!errors.fullName)} className={inputCls} readOnly={known} autoComplete="off" />
            </Field>
            <Field label={m.fields.address} htmlFor="address" required error={errors.address?.message}>
              <input {...register('address')} {...fieldA11y('address', !!errors.address)} className={inputCls} readOnly={known} autoComplete="off" />
            </Field>
          </div>
        </section>

        {/* Blood */}
        <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-lg">
          <h2 className="font-title-md text-title-md text-on-surface">{m.sections.blood}</h2>

          <div className="grid md:grid-cols-2 gap-space-md">
            <Field label={m.fields.component} htmlFor="component" required error={errors.component?.message}>
              <select {...register('component')} {...fieldA11y('component', !!errors.component)} className={inputCls}>
                {COMPONENTS.map((v) => (
                  <option key={v} value={v}>{componentLabel(v)}</option>
                ))}
              </select>
            </Field>
            <Field label={m.fields.qty} htmlFor="qty" required error={errors.qty?.message}>
              <input {...register('qty')} {...fieldA11y('qty', !!errors.qty)} className={`${inputCls} font-mono`} inputMode="numeric" maxLength={2} />
            </Field>
          </div>

          <fieldset className="space-y-space-xs">
            <legend className="font-label-md text-label-md text-on-surface">
              {m.fields.group} <span className="text-error">*</span>
            </legend>
            <div className="grid grid-cols-4 gap-space-sm">
              {BLOOD_GROUPS.map((g) => (
                <ChipRadio key={g} value={g} label={g} mono inputProps={register('group')} />
              ))}
            </div>
            {errors.group && <p role="alert" className="font-body-sm text-body-sm text-error">{errors.group.message}</p>}
          </fieldset>

          <fieldset className="space-y-space-xs">
            <legend className="font-label-md text-label-md text-on-surface">
              {m.fields.priority} <span className="text-error">*</span>
            </legend>
            <div className="grid grid-cols-3 gap-space-sm">
              {PRIORITIES.map((p) => (
                <ChipRadio key={p} value={p} label={c.priority[p]} tone={p === 'emergency' ? 'danger' : 'default'} inputProps={register('priority')} />
              ))}
            </div>
          </fieldset>
        </section>

        {/* Extra */}
        <section className="bg-surface-container-low rounded-xl p-space-lg space-y-space-md">
          <h2 className="font-title-md text-title-md text-on-surface">{m.sections.extra}</h2>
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
        </section>

        {create.isError && <ErrorAlert message={errorText(c.errors, create.error)} />}

        <div className="sticky bottom-0 -mx-margin px-margin py-space-md bg-surface/95 backdrop-blur border-t border-outline-variant/40 flex flex-wrap justify-end gap-space-sm">
          <button type="button" disabled={create.isPending} onClick={submit(true)} className={btnSecondary}>
            <span className="material-symbols-outlined text-[20px]">print</span>
            {m.actions.submitPrint}
          </button>
          <button type="submit" disabled={create.isPending} className={btnPrimary}>
            <span className="material-symbols-outlined text-[20px]">send</span>
            {create.isPending ? m.actions.submitting : m.actions.submit}
          </button>
        </div>
      </form>
    </PageContainer>
  );
};