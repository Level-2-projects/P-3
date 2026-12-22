import React, { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Field, btnPrimary, btnSecondary, fieldA11y, inputCls } from '../../../general/components/form';
import { ErrorAlert } from '../../../general/components/states';
import { SectionCard } from '../../../general/components/surface';
import { useIdempotentMutation } from '../../../general/hooks/useIdempotentMutation';
import { formatDateTime } from '../../../general/utils/formatters';
import { errorMessage } from '../../../lib/apiErrors';
import { donorsApi, type DonorLookupResult } from '../../../lib/api';
import { digits, donorSchema, type DonorValues } from '../schema';
import en from '../../../../messages/en/nurse.json';

const m = en.Nurse.intake.identify;

export const IdentifyStep: React.FC<{ onStarted: (visitId: string) => void }> = ({ onStarted }) => {
  const { register, handleSubmit, watch, getValues, formState: { errors } } = useForm<DonorValues>({
    resolver: zodResolver(donorSchema),
    defaultValues: { nationalId: '', fullName: '', address: '', phone: '', birthDate: '', sex: '' },
  });
  const nid = digits(watch('nationalId'));
  const lookup = useMutation({ mutationFn: (nationalId: string) => donorsApi.lookupByNationalId<DonorLookupResult>({ nationalId }) });
  /** Keeps a created donor, so a failed visit call never registers the same person twice. */
  const createdId = useRef<string | null>(null);
  const { mutate, reset } = lookup;

  useEffect(() => {
    createdId.current = null;
    if (nid.length === 14) mutate(nid);
    else reset();
  }, [nid, mutate, reset]);

  // Ignore an answer that belongs to a previously typed ID.
  const data = lookup.variables === nid ? lookup.data : undefined;
  const deferred = !!data && (data.fitness === 'deferred_perm' || (!!data.deferredUntil && Date.parse(data.deferredUntil) > Date.now()));

  const start = useIdempotentMutation(
    async (values: DonorValues | null, key) => {
      let donorId = data?.donorId ?? createdId.current;
      if (!donorId && values) {
        const donor = await donorsApi.create<{ id: string }>(
          { ...values, nationalId: nid, fullName: values.fullName.trim() },
          { idempotencyKey: `${key}-donor` },
        );
        donorId = createdId.current = donor.id;
      }
      return donorsApi.createVisit<{ id: string }>({ donorId }, { idempotencyKey: `${key}-visit` });
    },
    { onSuccess: (visit) => onStarted(visit.id) },
  );

  const input = (name: keyof DonorValues, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} htmlFor={name} required error={errors[name]?.message}>
      <input {...register(name)} {...fieldA11y(name, !!errors[name])} className={inputCls} autoComplete="off" {...extra} />
    </Field>
  );
  const isNew = !!data && !data.donorId && !deferred;

  return (
    <SectionCard title={m.title} icon="person_search">
      <form noValidate onSubmit={handleSubmit(() => start.mutate(getValues()))} className="space-y-space-md">
        <Field label={m.nationalId} htmlFor="nationalId" required hint={m.nationalIdHint} error={errors.nationalId?.message}>
          <input {...register('nationalId')} {...fieldA11y('nationalId', !!errors.nationalId)} className={`${inputCls} font-mono`} inputMode="numeric" maxLength={14} autoComplete="off" autoFocus />
        </Field>
        <p role="status" className="font-body-sm text-body-sm text-secondary">
          {lookup.isPending ? m.lookup.searching : data ? (data.donorId ? m.lookup.known : m.lookup.new) : ''}
        </p>

        {lookup.isError && (
          <ErrorAlert message={`${m.lookup.failed} ${errorMessage(lookup.error)}`} retryLabel={m.lookup.again} onRetry={() => mutate(nid)} />
        )}
        {data?.donorId && (
          <p className="font-body-md text-body-md text-on-surface">
            <strong>{data.fullName}</strong>. {m.lastDonation}: {data.lastDonationAt ? formatDateTime(data.lastDonationAt) : m.never}
          </p>
        )}
        {deferred && (
          <p role="alert" className="rounded-lg bg-error-container text-on-error-container px-space-md py-space-sm">
            {m.deferred} {data?.deferredUntil ? formatDateTime(data.deferredUntil) : '—'}
          </p>
        )}

        {isNew && (
          <div className="grid md:grid-cols-2 gap-space-md">
            {input('fullName', m.fullName)}
            {input('address', m.address)}
            {input('phone', m.phone, { inputMode: 'tel', maxLength: 11 })}
            {input('birthDate', m.birthDate, { type: 'date', max: new Date().toISOString().slice(0, 10) })}
            <Field label={m.sex} htmlFor="sex" required error={errors.sex?.message}>
              <select {...register('sex')} {...fieldA11y('sex', !!errors.sex)} className={inputCls}>
                <option value="">{m.sexSelect}</option>
                <option value="male">{m.sexOptions.male}</option>
                <option value="female">{m.sexOptions.female}</option>
              </select>
            </Field>
          </div>
        )}

        {start.isError && <ErrorAlert message={errorMessage(start.error)} />}
        {isNew && <button type="submit" disabled={start.isPending} className={btnPrimary}>{start.isPending ? m.working : m.register}</button>}
        {data?.donorId && !deferred && (
          <button type="button" disabled={start.isPending} onClick={() => start.mutate(null)} className={btnSecondary}>
            {start.isPending ? m.working : m.start}
          </button>
        )}
      </form>
    </SectionCard>
  );
};
