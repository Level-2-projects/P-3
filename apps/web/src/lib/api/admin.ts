import { read, seg } from './client';
import type {
  AdminCenter, AdminInstitution, AdminUser, KbAdminArticle, KbStatus,
  PaginatedResponse, PolicyDraft,
} from './types';

const ALL = { limit: 100 };

/** These GET lists are NOT in SAD 10.3 yet. The backend must add them. */
export const adminApi = {
  listInstitutions: (signal?: AbortSignal) => read<PaginatedResponse<AdminInstitution>>('/institutions', ALL, signal),
  listCenters: (signal?: AbortSignal) => read<PaginatedResponse<AdminCenter>>('/centers', ALL, signal),
  listUsers: (signal?: AbortSignal) => read<PaginatedResponse<AdminUser>>('/users', ALL, signal),
  listPolicyDrafts: (signal?: AbortSignal) => read<PaginatedResponse<PolicyDraft>>('/policy/drafts', ALL, signal),
  listKb: (status: KbStatus, signal?: AbortSignal) => read<PaginatedResponse<KbAdminArticle>>('/kb', { ...ALL, status }, signal),
  getCenterLicenses: (centerId: string, signal?: AbortSignal) =>
    read<AdminCenter['licenses']>(`/centers/${seg(centerId, 'centerId')}/licenses`, undefined, signal),
};