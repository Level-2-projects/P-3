import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Field, btnPrimary, fieldA11y, inputCls } from '../../../general/components/form';
import { ErrorAlert } from '../../../general/components/states';
import { SectionCard } from '../../../general/components/surface';
import { useIdempotentMutation } from '../../../general/hooks/useIdempotentMutation';
import { errorMessage } from '../../../lib/apiErrors';
import { donorsApi } from '../../../lib/api';
import { assessmentSchema, type AssessmentValues } from '../schema';
import en from '../../../../messages/en/nurse.json';

const m = en.Nurse.intake.assessment;
const FIELDS = Object.keys(m.fields) as (keyof AssessmentValues)[];


export const AssessmentStep: React.FC<{ visitId: string; onDone: () => void }> = ({ visitId, onDone }) => {

  const { register, handleSubmit, formState: { errors } } = useForm<AssessmentValues>({
    resolver: zodResolver(assessmentSchema),
    defaultValues: { weight: '', hb: '', systolic: '', diastolic: '', pulse: '', temperature: '' },
  });
  const save = useIdempotentMutation(
    (v: AssessmentValues, key) =>
      donorsApi.recordAssessment(visitId, {
        questionnaireVersion: '1.0',
        answers: [],
        weightKg: Number(v.weight), hbGdl: Number(v.hb), systolic: Number(v.systolic),
        diastolic: Number(v.diastolic), pulse: Number(v.pulse), temperatureC: Number(v.temperature),
      }, { idempotencyKey: key }),
    { onSuccess: onDone },
  );
  return (

    <SectionCard title={m.title} icon="monitor_heart">
      <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-space-md">
        <p className="font-body-sm text-body-sm text-secondary">{m.hint}</p>
        <div className="grid md:grid-cols-2 gap-space-md">
          {FIELDS.map((f) => (
            <Field key={f} label={m.fields[f]} htmlFor={f} required error={errors[f]?.message}>
              <input {...register(f)} {...fieldA11y(f, !!errors[f])} className={`${inputCls} font-mono`} inputMode="decimal" autoComplete="off" />
            </Field>
          ))}
        </div>
        {save.isError && <ErrorAlert message={errorMessage(save.error)} />}
        <button type="submit" disabled={save.isPending} className={btnPrimary}>{save.isPending ? m.submitting : m.submit}</button>
      </form>
    </SectionCard>
  );
};
