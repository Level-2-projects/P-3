import React from 'react';
import { Field, inputCls } from '../../../general/components/form';
import { FormSection } from '../../../general/components/surface';
import enMessages from '../../../../messages/en/doctor.json';

const m = enMessages.Doctor.newRequest;

interface RequesterSectionProps {
  hospital: string;
  doctor: string;
  dateTime: string;
}

export const Requester_newRequest: React.FC<RequesterSectionProps> = ({ hospital, doctor, dateTime }) => (
  <FormSection step={1} icon="badge" title={m.sections.requester}>
    <div className="grid md:grid-cols-3 gap-space-md">
      {[
        [m.fields.hospital, hospital],
        [m.fields.doctor, doctor],
        [m.fields.dateTime, dateTime],
      ].map(([label, value]) => (
        <Field key={label} label={label} htmlFor={`ro-${label}`}>
          <input id={`ro-${label}`} className={inputCls} readOnly tabIndex={-1} value={value} />
        </Field>
      ))}
    </div>
  </FormSection>
);