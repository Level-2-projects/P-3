import { action, lookup, patch, seg } from './client';
import type { IdentifierLookupInput, JsonObject, MutationOptions } from './types';

export const donorsApi = {
  lookupByNationalId: <T = unknown>(input: IdentifierLookupInput, signal?: AbortSignal) =>
    lookup<T>('/donors/lookup', input, signal),

  create: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/donors', body, opts),

  update: <T = unknown>(donorId: string, body: JsonObject, signal?: AbortSignal) =>
    patch<T>(`/donors/${seg(donorId, 'donorId')}`, body, signal),

  createVisit: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/visits', body, opts),

  recordConsents: <T = unknown>(visitId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/visits/${seg(visitId, 'visitId')}/consents`, body, opts),

  recordAssessment: <T = unknown>(visitId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/visits/${seg(visitId, 'visitId')}/assessment`, body, opts),

  decideVisit: <T = unknown>(visitId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/visits/${seg(visitId, 'visitId')}/decision`, body, opts),

  recordCollection: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/donations', body, opts),
};