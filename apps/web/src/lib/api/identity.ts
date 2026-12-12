import {
  action,
  apiRequest,
  clearCsrfToken,
  patch,
  seg,
  setCsrfToken,
} from './client';
import type { JsonObject, LoginInput, MutationOptions, SessionUser } from './types';

interface SessionEnvelope {
  user: SessionUser;
  csrfToken?: string;
}

export const identityApi = {
  async login(input: LoginInput, signal?: AbortSignal): Promise<{ user: SessionUser }> {
    const res = await apiRequest<SessionEnvelope>('/auth/login', {
      method: 'POST',
      body: input,
      signal,
      retries: 0,
      skipUnauthorizedHandler: true,
    });
    setCsrfToken(res.csrfToken);
    return { user: res.user };
  },

  async logout(signal?: AbortSignal): Promise<void> {
    try {
      await apiRequest<void>('/auth/logout', {
        method: 'POST',
        signal,
        retries: 0,
        skipUnauthorizedHandler: true,
      });
    } finally {
      clearCsrfToken();
    }
  },

  async me(signal?: AbortSignal): Promise<SessionUser> {
    const res = await apiRequest<SessionUser & { csrfToken?: string }>('/me', {
      signal,
      skipUnauthorizedHandler: true,
    });
    const { csrfToken: token, ...user } = res;
    if (token) setCsrfToken(token);
    return user;
  },

  createInstitution: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/institutions', body, opts),

  createCenter: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/centers', body, opts),

  addCenterLicense: <T = unknown>(centerId: string, body: JsonObject, opts?: MutationOptions) =>
    action<T>(`/centers/${seg(centerId, 'centerId')}/licenses`, body, opts),

  createUser: <T = unknown>(body: JsonObject, opts?: MutationOptions) =>
    action<T>('/users', body, opts),

  updateUserStatus: <T = unknown>(userId: string, body: { status: string }, signal?: AbortSignal) =>
    patch<T>(`/users/${seg(userId, 'userId')}/status`, body, signal),
};


