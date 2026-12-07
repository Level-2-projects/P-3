import { action, apiRequest, pageParams, read, seg } from './client';
import type { JsonObject, MutationOptions, PaginatedResponse, PaginationParams } from './types';

export const policyApi = {
  getActive: <T = unknown>(signal?: AbortSignal) => read<T>('/policy/active', undefined, signal),

  createDraft: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/policy/drafts', body, opts),

  approveDraft: <T = unknown>(draftId: string, body?: JsonObject, opts?: MutationOptions) =>
    action<T>(`/policy/drafts/${seg(draftId, 'draftId')}/approve`, body, opts),

  signoffDraft: <T = unknown>(draftId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/policy/drafts/${seg(draftId, 'draftId')}/signoff`, body, opts),
};

export const auditApi = {
  list: <T = PaginatedResponse<unknown>>(
    params?: PaginationParams & {
      entityType?: string;
      entityId?: string;
      actorId?: string;
      from?: string;
      to?: string;
    },
    signal?: AbortSignal,
  ) => read<T>('/audit', { ...params, ...pageParams(params) }, signal),
};