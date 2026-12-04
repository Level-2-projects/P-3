import { isApiError } from './api';

export function errorText(dict: Record<string, string>, err: unknown): string {
  if (isApiError(err)) return dict[err.code] ?? dict[`HTTP_${err.status}`] ?? dict.UNKNOWN;
  return dict.UNKNOWN;
}