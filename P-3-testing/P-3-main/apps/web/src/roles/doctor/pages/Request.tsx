import React, { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../../general/hooks/useAuth';
import { btnPrimary, btnSecondary } from '../../../general/components/form';
import { ErrorAlert, PageContainer, PageHeading } from '../../../general/components/states';
import { Pill } from '../../../general/components/surface';
import { componentLabel, isBloodGroup, isComponent, isPriority } from '../../../general/constants/blood';
import { errorText } from '../../../lib/apiErrors';
import { formatDateTime } from '../../../general/utils/formatters';
import { type RequestPriority } from '../../../lib/api';
import enMessages from '../../../../messages/en/doctor.json';
import { readAssistantPrefill } from '../../../general/assistant/prefill';
import { MAX_QTY, PRIORITY_UI, schema, type FormValues } from '../newRequest.schema';
import { usePatientLookup } from '../hooks/usePatientLookup';
import { useCreateBloodRequest } from '../hooks/useCreateBloodRequest';
import { Requester_newRequest } from '../components/Requester_newRequest';
import { Patient_newRequest } from '../components/Patient_newRequest';
import { BloodDetails_newRequest } from '../components/BloodDetails_newRequest';
import { ExtraDetails_newRequest } from '../components/ExtraDetails_newRequest';

const m = enMessages.Doctor.newRequest;
const c = enMessages.Doctor.common;
const s = m.summary;

/** Values coming from the assistant's open_request_form card. Defaults only: validated against allow-lists. */
function readPrefill(params: URLSearchParams): Partial<FormValues> {
  const out: Partial<FormValues> = {};
  const component = params.get('component');
  const group = params.get('group')?.replace(' ', "POSITIVE"); // "+" arrives as a space in query strings
  const qtyrequested = params.get('qtyrequested');
  const priority = params.get('priority');
  if (component && isComponent(component)) out.component = component;
  if (group && isBloodGroup(group)) out.group = group;
  if (qtyrequested && /^\d{1,2}$/.test(qtyrequested) && Number(qtyrequested) >= 1 && Number(qtyrequested) <= MAX_QTY) out.qtyrequested = qtyrequested;
  if (priority && isPriority(priority)) out.priority = priority;
  return out;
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
  const [params] = useSearchParams();
  const location = useLocation();
  const [{ defaults, prefilled }] = useState(() => {
    const a = readAssistantPrefill(location.state);
    const p: Partial<FormValues> = a
      ? { component: a.component, group: a.group, qtyrequested: String(a.qtyrequested), priority: a.priority }
      : readPrefill(params);
    return {
      prefilled: Object.keys(p).length > 0,
      defaults: {
        nationalId: '', fullName: '', address: '', component: 'red_cells', group: '', qtyrequested: '1',
        priority: 'urgent', hb: '', indication: '', indicationNote: '', ...p,
      } as FormValues,
    };
  });
  const [now] = useState(() => formatDateTime(new Date().toISOString()));

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  const { lookup, nid, known } = usePatientLookup(watch('nationalId'), setValue);
  const { create, submit } = useCreateBloodRequest(handleSubmit);

  /* ---- live summary ---- */
  const w = watch();
  const priority = (isPriority(w.priority) ? w.priority : 'urgent') as RequestPriority;
  const qtyrequestedNum = Number(w.qtyrequested) || 0;
  const bump = (d: number) => setValue('qtyrequested', String(Math.min(MAX_QTY, Math.max(1, (qtyrequestedNum || 1) + d))), { shouldValidate: true });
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
            <Requester_newRequest
              hospital={user?.institutionName ?? '—'}
              doctor={user?.name ?? '—'}
              dateTime={now}
            />


            <Patient_newRequest
              register={register}
              errors={errors}
              lookup={lookup}
              known={known}
            />

            <BloodDetails_newRequest
              register={register}
              errors={errors}
              qtyrequestedNum={qtyrequestedNum}
              bump={bump}
            />

            <ExtraDetails_newRequest
              register={register}
              errors={errors}
            />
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
                <p className="font-mono text-body-md">× {qtyrequestedNum || '—'}</p>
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