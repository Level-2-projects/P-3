import { pageParams, read } from './client';
import type { BankOffer, PaginatedResponse, PaginationParams, TemperatureLog } from './types';

/** NOT in SAD 10.3 yet. The backend must add both. */
export const bankApi = {
  listOffers: (signal?: AbortSignal) =>
    read<PaginatedResponse<BankOffer>>('/offers', pageParams({ limit: 100 }), signal),
  listTemperatureLogs: (params?: PaginationParams, signal?: AbortSignal) =>
    read<PaginatedResponse<TemperatureLog>>('/temperature-logs', pageParams(params ?? { limit: 20 }), signal),
};