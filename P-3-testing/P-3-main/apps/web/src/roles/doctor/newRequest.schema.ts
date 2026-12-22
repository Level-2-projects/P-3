import { z } from 'zod';
import {
  isBloodGroup,
  isComponent,
  isPriority,
  splitGroup,
} from '../../general/constants/blood';
import { type Tone } from '../../general/components/surface';
import {
  type BloodGroup,
  type JsonObject,
  type RequestPriority,
} from '../../lib/api';
import enMessages from '../../../messages/en/doctor.json';

const m = enMessages.Doctor.newRequest;
const e = m.errors;
export const MAX_QTY = 20;

export const PRIORITY_UI: Record<RequestPriority, { icon: string; tone: Tone; checked: string }> = {
  routine: { icon: 'schedule', tone: 'neutral', checked: 'peer-checked:bg-secondary peer-checked:text-on-secondary peer-checked:border-secondary' },
  urgent: { icon: 'priority_high', tone: 'warning', checked: 'peer-checked:bg-warning peer-checked:text-on-primary peer-checked:border-warning' },
  emergency: { icon: 'emergency', tone: 'danger', checked: 'peer-checked:bg-error peer-checked:text-on-error peer-checked:border-error' },
};

export const digits = (s: string) =>
  s
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');

export const schema = z.object({
  nationalId: z.string().refine((v) => digits(v).length === 14, e.nationalId),
  fullName: z.string().refine((v) => v.trim().split(/\s+/).filter(Boolean).length >= 4, e.fullName),
  address: z.string().trim().min(5, e.address),
  component: z.string().refine((v) => isComponent(v), e.component),
  group: z.string().refine((v): boolean => isBloodGroup(v), e.group),
  qtyrequested: z.string().refine((v) => /^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_QTY, e.qtyrequested),
  priority: z.string().refine((v): boolean => isPriority(v), e.priority),
  hb: z.string().refine((v) => v === '' || (Number(v) >= 5 && Number(v) <= 25), e.hb),
  indication: z.string(),
  indicationNote: z.string().max(300, e.note),
});

export type FormValues = z.infer<typeof schema>;

export function buildBody(v: FormValues): JsonObject {
  const { abo, rh } = splitGroup(v.group as BloodGroup);
  return {
    patient: { nationalId: digits(v.nationalId), fullName: v.fullName.trim(), address: v.address.trim() },
    component: v.component,
    abo,
    rh,
    qtyrequestedRequested: Number(v.qtyrequested),
    priority: v.priority,
    patientHbGdl: v.hb ? Number(v.hb) : undefined,
    indication: [v.indication, v.indicationNote.trim()].filter(Boolean).join(' - ') || undefined,
  };
}