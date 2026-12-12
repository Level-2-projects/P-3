import type {
  ApiErrorBody,
  ErrorCode,
  HttpMethod,
  MutationOptions,
  PaginationParams,
  RequestOptions,
} from './types';

type EnvMap = Record<string, string | undefined>;
const env = import.meta.env as unknown as EnvMap;

function normalizeBase(raw: string | undefined, fallback: string, name: string): string {
  const value = (raw ?? '').trim() || fallback;
  const isRelative = value.startsWith('/') && !value.startsWith('//');
  const isHttps = value.startsWith('https://');
  const isLocalHttp = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(value);
  if (!isRelative && !isHttps && !isLocalHttp) {
    throw new Error(`[api] ${name} must be a same-origin path or an https URL, got "${value}"`);
  }
  return value.replace(/\/+$/, '');
}

export const API_BASE_URL = normalizeBase(env.VITE_API_BASE_URL, '/api/v1', 'VITE_API_BASE_URL');
export const BOT_BASE_URL = normalizeBase(env.VITE_BOT_BASE_URL, '/bot', 'VITE_BOT_BASE_URL');

export const DEFAULT_TIMEOUT_MS = 15_000;
export const BOT_TIMEOUT_MS = 30_000;
const MAX_PAGE_LIMIT = 100;
const MAX_RETRIES = 2;
const MAX_RETRY_AFTER_MS = 5_000;

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(params: {
    message: string;
    status: number;
    code?: ErrorCode;
    details?: unknown;
    requestId?: string;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code ?? `HTTP_${params.status}`;
    this.details = params.details;
    this.requestId = params.requestId;
  }

  get isBadRequest() { return this.status === 400; }
  get isUnauthorized() { return this.status === 401; }
  get isForbidden() { return this.status === 403; }
  get isNotFound() { return this.status === 404; }
  get isConflict() { return this.status === 409; }
  get isBusinessRule() { return this.status === 422; }
  get isRateLimited() { return this.status === 429; }
  get isNetwork() { return this.code === 'NETWORK_ERROR' || this.code === 'TIMEOUT'; }
  get isAborted() { return this.code === 'ABORTED'; }

  get i18nKey(): string {
    return `errors.${this.code}`;
  }

  toJSON() {
    return {
      name: this.name,
      status: this.status,
      code: this.code,
      requestId: this.requestId,
    };
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

let csrfToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
let unauthorizedFired = false;

export function setCsrfToken(token: string | null | undefined): void {
  csrfToken = token || null;
}

export function clearCsrfToken(): void {
  csrfToken = null;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function notifyUnauthorized(): void {
  clearCsrfToken();
  if (!unauthorizedHandler || unauthorizedFired) return;
  unauthorizedFired = true;
  queueMicrotask(() => {
    try {
      unauthorizedHandler?.();
    } finally {
      setTimeout(() => {
        unauthorizedFired = false;
      }, 1_000);
    }
  });
}

export function newIdempotencyKey(): string {
  return createRequestId();
}

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function seg(value: string, label = 'id'): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 128) {
    throw new ApiError({ message: `Invalid ${label}`, status: 400, code: 'CLIENT_VALIDATION' });
  }
  if (value === '.' || value === '..') {
    throw new ApiError({ message: `Invalid ${label}`, status: 400, code: 'CLIENT_VALIDATION' });
  }
  return encodeURIComponent(value);
}

const FORBIDDEN_QUERY_KEY = /national|phone|identifier|nid|ssn/i;

function buildUrl(baseUrl: string, path: string, params?: RequestOptions['params']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;
  if (!params) return url;

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (FORBIDDEN_QUERY_KEY.test(key)) {
      throw new ApiError({
        message: `Query parameter "${key}" is not allowed: identifiers must go in the request body`,
        status: 400,
        code: 'CLIENT_VALIDATION',
      });
    }
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `${url}?${query}` : url;
}

export function pageParams(p?: PaginationParams): Record<string, string | number | undefined> | undefined {
  if (!p) return undefined;
  const limit =
    p.limit === undefined ? undefined : Math.min(Math.max(Math.trunc(p.limit) || 1, 1), MAX_PAGE_LIMIT);
  return { limit, cursor: p.cursor };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError({ message: 'Request aborted', status: 0, code: 'ABORTED' }));
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ApiError({ message: 'Request aborted', status: 0, code: 'ABORTED' }));
    };
    timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function retryDelay(attempt: number, response?: Response): number {
  const retryAfter = response?.headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    }
  }
  return 300 * 2 ** attempt + Math.random() * 150;
}

function defaultMessage(status: number): string {
  return `Request failed with status ${status}`;
}

interface RawResult {
  response: Response;
  payload: unknown;
  contentType: string;
}

async function fetchOnce(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  callerSignal: AbortSignal | undefined,
  requestId: string,
): Promise<RawResult> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onCallerAbort = () => controller.abort();

  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const contentType = response.headers.get('content-type') || '';

    let payload: unknown = null;
    if (response.status !== 204 && response.status !== 205) {
      const text = await response.text();
      if (text) {
        if (contentType.includes('json')) {
          try {
            payload = JSON.parse(text);
          } catch {
            payload = undefined;
          }
        } else {
          payload = text.length > 0 ? '__non_json__' : null;
        }
      }
    }
    return { response, payload, contentType };
  } catch (err) {
    if (callerSignal?.aborted) {
      throw new ApiError({ message: 'Request aborted', status: 0, code: 'ABORTED', requestId });
    }
    if (timedOut) {
      throw new ApiError({ message: 'Request timed out', status: 0, code: 'TIMEOUT', requestId });
    }
    if (err instanceof ApiError) throw err;
    throw new ApiError({ message: 'Network error', status: 0, code: 'NETWORK_ERROR', requestId });
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', onCallerAbort);
  }
}

export async function send<T>(baseUrl: string, path: string, options: RequestOptions<T>): Promise<T> {
  const {
    method = 'GET' as HttpMethod,
    body,
    params,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    idempotencyKey,
    skipUnauthorizedHandler = false,
    schema,
  } = options;

  const url = buildUrl(baseUrl, path, params);
  const requestId = createRequestId();

  const headers = new Headers({
    Accept: 'application/json',
    'X-Request-Id': requestId,
  });
  const isApi = baseUrl === API_BASE_URL;
  let serializedBody: string | undefined;
  if (body !== undefined) {
    serializedBody = JSON.stringify(body);
    headers.set('Content-Type', 'application/json');
  }
  if (isApi && method !== 'GET' && csrfToken) {
    headers.set('X-CSRF-Token', csrfToken);
  }
  if (method === 'POST' && idempotencyKey) {
    headers.set('Idempotency-Key', idempotencyKey);
  }

  const init: RequestInit = {
    method,
    headers,
    body: serializedBody,
    credentials: isApi ? 'same-origin' : 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'same-origin',
  };

  const maxRetries = options.retries ?? (method === 'GET' || idempotencyKey ? MAX_RETRIES : 0);
  const retryableStatuses = new Set([502, 503, 504, ...(method === 'GET' ? [429] : [])]);

  let result: RawResult | undefined;
  for (let attempt = 0; ; attempt++) {
    try {
      result = await fetchOnce(url, init, timeoutMs, signal, requestId);
    } catch (err) {
      const retriable = isApiError(err) && err.isNetwork;
      if (retriable && attempt < maxRetries) {
        await sleep(retryDelay(attempt), signal);
        continue;
      }
      throw err;
    }
    if (retryableStatuses.has(result.response.status) && attempt < maxRetries) {
      await sleep(retryDelay(attempt, result.response), signal);
      continue;
    }
    break;
  }

  const { response, payload, contentType } = result;
  const serverRequestId = response.headers.get('x-request-id') || requestId;

  const rotated = response.headers.get('x-csrf-token');
  if (rotated) setCsrfToken(rotated);

  if (!response.ok) {
    if (response.status === 401 && !skipUnauthorizedHandler) notifyUnauthorized();

    const errObj = (
      payload && typeof payload === 'object' ? (payload as ApiErrorBody).error : undefined
    ) as ApiErrorBody['error'];

    throw new ApiError({
      message: errObj?.message || defaultMessage(response.status),
      status: response.status,
      code: errObj?.code,
      details: errObj?.details,
      requestId: errObj?.request_id || serverRequestId,
    });
  }

  if (payload === '__non_json__' || (payload === undefined && contentType.includes('json'))) {
    throw new ApiError({
      message: 'Unexpected response format',
      status: response.status,
      code: 'INVALID_RESPONSE',
      requestId: serverRequestId,
    });
  }

  if (schema) {
    try {
      return schema.parse(payload);
    } catch {
      throw new ApiError({
        message: 'Response did not match the expected shape',
        status: response.status,
        code: 'INVALID_RESPONSE',
        requestId: serverRequestId,
      });
    }
  }

  return payload as T;
}

export function apiRequest<T = unknown>(path: string, options: RequestOptions<T> = {}): Promise<T> {
  return send<T>(API_BASE_URL, path, options);
}

export function read<T>(path: string, params?: RequestOptions['params'], signal?: AbortSignal) {
  return apiRequest<T>(path, { params, signal });
}

export function action<T>(path: string, body?: unknown, opts?: MutationOptions) {
  return apiRequest<T>(path, {
    method: 'POST',
    body,
    signal: opts?.signal,
    idempotencyKey: opts?.idempotencyKey ?? newIdempotencyKey(),
  });
}

export function lookup<T>(path: string, body: unknown, signal?: AbortSignal) {
  return apiRequest<T>(path, { method: 'POST', body, signal, retries: 0 });
}

export function patch<T>(path: string, body: unknown, signal?: AbortSignal) {
  return apiRequest<T>(path, { method: 'PATCH', body, signal });
}