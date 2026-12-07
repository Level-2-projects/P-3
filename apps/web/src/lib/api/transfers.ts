import { action, read, seg } from './client';
import type { JsonObject, MutationOptions } from './types';

export const transfersApi = {
  issue: <T = unknown>(offerId: string, body?: JsonObject, opts?: MutationOptions) =>
    action<T>(`/offers/${seg(offerId, 'offerId')}/issue`, body, opts),

  dispatch: <T = unknown>(offerId: string, body?: JsonObject, opts?: MutationOptions) =>
    action<T>(`/offers/${seg(offerId, 'offerId')}/dispatch`, body, opts),

  handover: <T = unknown>(offerId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/offers/${seg(offerId, 'offerId')}/handover`, body, opts),

  receiveItem: <T = unknown>(transferItemId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/transfer-items/${seg(transferItemId, 'transferItemId')}/receive`, body, opts),

  returnItem: <T = unknown>(transferItemId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/transfer-items/${seg(transferItemId, 'transferItemId')}/return`, body, opts),

  recallDonation: <T = unknown>(donationId: string, body: { reason: string }, opts?: MutationOptions) =>
    action<T>(`/donations/${seg(donationId, 'donationId')}/recall`, body, opts),
};

export const documentsApi = {
  getDocument: <T = unknown>(docType: string, entityId: string, signal?: AbortSignal) =>
    read<T>(`/documents/${seg(docType, 'docType')}/${seg(entityId, 'entityId')}`, undefined, signal),
};