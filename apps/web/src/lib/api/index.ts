export * from './types';
export * from './redact';
export {
  API_BASE_URL,
  BOT_BASE_URL,
  BOT_TIMEOUT_MS,
  DEFAULT_TIMEOUT_MS,
  ApiError,
  isApiError,
  setCsrfToken,
  clearCsrfToken,
  setUnauthorizedHandler,
  newIdempotencyKey,
  apiRequest,
} from './client';

export { identityApi } from './identity';
export { policyApi, auditApi } from './policy';
export { donorsApi } from './donors';
export { testingApi, inventoryApi } from './inventory';
export { requestsApi } from './requests';
export { transfersApi, documentsApi } from './transfers';
export { contentApi, publicApi } from './content';
export { assistantApi } from './assistant';

import { contentApi, publicApi } from './content';
export const getCenters = publicApi.getCenters;
export const getPublishedArticles = contentApi.getPublishedKb;
export { adminApi } from './admin';
export { bankApi } from './bank';
export { labApi } from './lab';