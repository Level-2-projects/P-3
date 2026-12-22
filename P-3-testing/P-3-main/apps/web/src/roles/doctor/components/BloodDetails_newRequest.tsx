import React from 'react';
import { type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { Field, fieldA11y, inputCls } from '../../../general/components/form';
import { FormSection } from '../../../general/components/surface';
import { BLOOD_GROUPS, COMPONENTS, PRIORITIES, componentLabel } from '../../../general/constants/blood';
import enMessages from '../../../../messages/en/doctor.json';
import { MAX_QTY, PRIORITY_UI, type FormValues } from '../newRequest.schema';

const m = enMessages.Doctor.newRequest;
const c = enMessages.Doctor.common;

interface BloodDetailsSectionProps {
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
  qtyrequestedNum: number;
  bump: (delta: number) => void;
}

export const BloodDetails_newRequest: React.FC<BloodDetailsSectionProps> = ({ register, errors, qtyrequestedNum, bump }) => (
  <FormSection step={3} icon="water_drop" title={m.sections.blood}>
    <div className="grid md:grid-cols-2 gap-space-md">
      <Field label={m.fields.component} htmlFor="component" required error={errors.component?.message}>
        <select {...register('component')} {...fieldA11y('component', !!errors.component)} className={inputCls}>
          {COMPONENTS.map((v) => (
            <option key={v} value={v}>{componentLabel(v)}</option>
          ))}
        </select>
      </Field>
      <Field label={m.fields.qtyrequested} htmlFor="qtyrequested" required error={errors.qtyrequested?.message}>
        <div className="flex items-stretch gap-space-xs">
          <button type="button" onClick={() => bump(-1)} disabled={qtyrequestedNum <= 1} aria-label={m.qtyrequested.decrease} className="w-11 h-11 rounded-lg bg-surface-container hover:bg-surface-container-high disabled:opacity-40">
            <span className="material-symbols-outlined text-[20px]">remove</span>
          </button>
          <input {...register('qtyrequested')} {...fieldA11y('qtyrequested', !!errors.qtyrequested)} className={`${inputCls} font-mono text-center text-title-md`} inputMode="numeric" maxLength={2} />
          <button type="button" onClick={() => bump(1)} disabled={qtyrequestedNum >= MAX_QTY} aria-label={m.qtyrequested.increase} className="w-11 h-11 rounded-lg bg-surface-container hover:bg-surface-container-high disabled:opacity-40">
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
);