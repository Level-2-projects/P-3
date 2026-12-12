import React from 'react';
import { type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { type UseMutationResult } from '@tanstack/react-query';
import { Field, fieldA11y, inputCls } from '../../../general/components/form';
import { FormSection, Pill } from '../../../general/components/surface';
import { type PatientLookupResult } from '../../../lib/api';
import enMessages from '../../../../messages/en/doctor.json';
import { type FormValues } from '../newRequest.schema';

const m = enMessages.Doctor.newRequest;

interface PatientSectionProps {
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
  lookup: UseMutationResult<PatientLookupResult, Error, string, unknown>;
  known: boolean;
}

export const Patient_newRequest: React.FC<PatientSectionProps> = ({ register, errors, lookup, known }) => (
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
);