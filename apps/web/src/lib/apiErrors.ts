import { isApiError } from './api';
import enMessages from '../../messages/en/doctor.json';

export function errorText(dict: Record<string, string>, err: unknown): string {
  if (isApiError(err)) return dict[err.code] ?? dict[`HTTP_${err.status}`] ?? dict.UNKNOWN;
  return dict.UNKNOWN;
} 

const SHARED = enMessages.Doctor.common.errors as Record<string, string>;
export const errorMessage = (err: unknown) => errorText(SHARED, err);