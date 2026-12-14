import { action, apiRequest, lookup, pageParams, read, seg } from './client';
import type {
  IdentifierLookupInput,
  JsonObject,
  MutationOptions,
  PaginatedResponse,
  PaginationParams,
} from './types';

export const requestsApi = {
  create: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/requests', body, opts),

  list: <T = PaginatedResponse<unknown>>(
    params?: PaginationParams & { status?: string },
    signal?: AbortSignal,
  ) => read<T>('/requests', { ...params, ...pageParams(params) }, signal),

  getById: <T = unknown>(requestId: string, signal?: AbortSignal) =>
    read<T>(`/requests/${seg(requestId, 'requestId')}`, undefined, signal),

  lookupPatient: <T = unknown>(input: IdentifierLookupInput, signal?: AbortSignal) =>
    lookup<T>('/patients/lookup', input, signal),

  getRequestForm: <T = unknown>(requestId: string, signal?: AbortSignal) =>
    read<T>(`/requests/${seg(requestId, 'requestId')}/form`, undefined, signal),

  cancel: <T = unknown>(requestId: string, body?: JsonObject, opts?: MutationOptions) =>
    action<T>(`/requests/${seg(requestId, 'requestId')}/cancel`, body, opts),

  getInbox: <T = PaginatedResponse<unknown>>(params?: PaginationParams, signal?: AbortSignal) =>
    read<T>('/inbox/requests', pageParams(params), signal),

  createOffer: <T = unknown>(requestId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/requests/${seg(requestId, 'requestId')}/offers`, body, opts),

  approveOffer: <T = unknown>(offerId: string, body?: JsonObject, opts?: MutationOptions) =>
    action<T>(`/offers/${seg(offerId, 'offerId')}/approve`, body, opts),

  verifyPaperForm: <T = unknown>(offerId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/offers/${seg(offerId, 'offerId')}/paper-verification`, body, opts),

  recordPatientSample: <T = unknown>(offerId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/offers/${seg(offerId, 'offerId')}/patient-sample`, body, opts),

  getPatientIdentity: <T = unknown>(offerId: string, signal?: AbortSignal) =>
    apiRequest<T>(`/offers/${seg(offerId, 'offerId')}/patient-identity`, { signal, retries: 0 }),

  recordTyping: <T = unknown>(sampleId: string, body: JsonObject, opts?: MutationOptions) =>
  action<T>(`/samples/${seg(sampleId, 'sampleId')}/typing`,
    { ...body, rh: body.rh === '+' ? 'positive' : 'negative' }, opts),

  reviewTyping: <T = unknown>(typingId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/typing/${seg(typingId, 'typingId')}/review`, body, opts),

  recordCrossmatch: <T = unknown>(reservationId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/reservations/${seg(reservationId, 'reservationId')}/crossmatch`, body, opts),

  reviewCrossmatch: <T = unknown>(crossmatchId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/crossmatch/${seg(crossmatchId, 'crossmatchId')}/review`, body, opts),
  
};