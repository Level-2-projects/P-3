import { action, apiRequest, seg } from './client';
import type { JsonObject, KbArticle, MutationOptions, PublicCenter } from './types';

export const contentApi = {
  getPublishedKb: (signal?: AbortSignal) =>
    apiRequest<KbArticle[]>('/kb/published', { signal, skipUnauthorizedHandler: true }),

  createKb: <T = unknown>(body: JsonObject, opts?: MutationOptions) => action<T>('/kb', body, opts),

  submitKbForReview: <T = unknown>(kbId: string, opts?: MutationOptions) =>
    action<T>(`/kb/${seg(kbId, 'kbId')}/submit`, undefined, opts),

  reviewKb: <T = unknown>(kbId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/kb/${seg(kbId, 'kbId')}/review`, body, opts),
};

export const publicApi = {
  getCenters: (filters?: { governorate?: string; search?: string }, signal?: AbortSignal) =>
    apiRequest<PublicCenter[]>('/public/centers', {
      params: {
        governorate:
          filters?.governorate && filters.governorate !== 'all' ? filters.governorate : undefined,
        search: filters?.search?.trim().slice(0, 100),
      },
      signal,
      skipUnauthorizedHandler: true,
    }),
};