    import React from 'react';
import { type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { Field, fieldA11y, inputCls } from '../../../general/components/form';
import { FormSection } from '../../../general/components/surface';
import enMessages from '../../../../messages/en/doctor.json';
import { type FormValues } from '../newRequest.schema';

const m = enMessages.Doctor.newRequest;

interface ExtraDetailsSectionProps {
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
}

export const ExtraDetails_newRequest: React.FC<ExtraDetailsSectionProps> = ({ register, errors }) => (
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
);