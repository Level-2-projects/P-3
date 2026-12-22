import { action, pageParams, read, seg } from './client';
import type { JsonObject, MutationOptions, PaginatedResponse, PaginationParams, ReleaseUnit } from './types';

export const testingApi = {
  /** NOT in SAD 10.3 yet. The backend must add it. */
  listReleaseQueue: (stage: 'release' | 'decision', signal?: AbortSignal) =>
    read<PaginatedResponse<ReleaseUnit>>('/release-queue', { stage, limit: 100 }, signal),

  getUnitByCode: <T = unknown>(code: string, signal?: AbortSignal) =>
    read<T>(`/units/${seg(code, 'unitCode')}`, undefined, signal),

  enterResult: <T = unknown>(unitId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/units/${seg(unitId, 'unitId')}/results`, body, opts),

  reviewResult: <T = unknown>(resultId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/results/${seg(resultId, 'resultId')}/review`, body, opts),

  approveAndRelease: <T = unknown>(unitId: string, body?: JsonObject, opts?: MutationOptions) =>
    action<T>(`/units/${seg(unitId, 'unitId')}/approve-and-release`, body, opts),

  decideUnit: <T = unknown>(unitId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/units/${seg(unitId, 'unitId')}/decisions`, body, opts),
};

export const inventoryApi = {
  getStock: <T = PaginatedResponse<unknown>>(
    params?: PaginationParams & {
      group?: string;
      component?: string;
      status?: string;
      expiring_within_days?: number;
    },
    signal?: AbortSignal,
  ) => read<T>('/inventory', { ...params, ...pageParams(params) }, signal),

  getExpired: <T = PaginatedResponse<unknown>>(params?: PaginationParams, signal?: AbortSignal) =>
    read<T>('/inventory/expired', pageParams(params), signal),

  confirmRemoval: <T = unknown>(unitId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/units/${seg(unitId, 'unitId')}/removal`, body, opts),

  evaluateUnit: <T = unknown>(unitId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/units/${seg(unitId, 'unitId')}/evaluation`, body, opts),

  getDonationUnits: <T = unknown>(donationId: string, signal?: AbortSignal) =>
    read<T>(`/donations/${seg(donationId, 'donationId')}/units`, undefined, signal),

  logTemperature: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/temperature-logs', body, opts),
};