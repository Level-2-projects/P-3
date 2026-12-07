import { pageParams, read } from './client';
import type { LabCrossmatchItem, LabTypingSample, LabUnit, PaginatedResponse } from './types';

/** NOT in SAD 10.3 yet. The backend must add all three. */
export const labApi = {
  listUnits: (signal?: AbortSignal) => read<PaginatedResponse<LabUnit>>('/lab/units', pageParams({ limit: 100 }), signal),
  listTyping: (signal?: AbortSignal) => read<PaginatedResponse<LabTypingSample>>('/lab/typing', pageParams({ limit: 100 }), signal),
  listCrossmatches: (signal?: AbortSignal) => read<PaginatedResponse<LabCrossmatchItem>>('/lab/crossmatches', pageParams({ limit: 100 }), signal),
};