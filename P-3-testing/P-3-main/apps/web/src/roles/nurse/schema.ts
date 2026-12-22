import { z } from 'zod';
import en from '../../../messages/en/nurse.json';
import { digits } from '../doctor/newRequest.schema';

const { identify, assessment } = en.Nurse.intake;
const ie = identify.errors;
const ae = assessment.errors;
export { digits };

export const donorSchema = z.object({
  nationalId: z.string().refine((v) => digits(v).length === 14, ie.nationalId),
  fullName: z.string().refine((v) => v.trim().split(/\s+/).length >= 4, ie.fullName),
  address: z.string().trim().min(5, ie.address),
  phone: z.string().regex(/^01[0125][0-9]{8}$/, ie.phone),
  birthDate: z.string().min(1, ie.birthDate),
  sex: z.string().refine((v) => v === 'male' || v === 'female', ie.sex),
});
export type DonorValues = z.infer<typeof donorSchema>;

const range = (min: number, max: number, msg: string) =>
  z.string().refine((v) => v.trim() !== '' && Number(v) >= min && Number(v) <= max, msg);

/** Plausibility limits only. Eligibility is the server's policy. */
export const assessmentSchema = z.object({
  weight: range(20, 250, ae.weight),
  hb: range(5, 25, ae.hb),
  systolic: range(60, 260, ae.systolic),
  diastolic: range(30, 160, ae.diastolic),
  pulse: range(30, 220, ae.pulse),
  temperature: range(30, 43, ae.temperature),
});
export type AssessmentValues = z.infer<typeof assessmentSchema>;
