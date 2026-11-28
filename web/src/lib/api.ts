import type { AuthResponse } from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const ACCESS_KEY = 'cc_access_token';
const REFRESH_KEY = 'cc_refresh_token';
const SESSION_KEY = 'cc_guest_session_id';

let accessToken: string | null = sessionStorage.getItem(ACCESS_KEY);
let refreshPromise: Promise<string | null> | null = null;
const authListeners = new Set<(token: string | null) => void>();

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function getGuestSessionId(): string {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id || !/^[\w-]{8,64}$/.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function hasRefreshToken(): boolean {
  return Boolean(localStorage.getItem(REFRESH_KEY));
}

export function setAuthTokens(access: string | null, refresh?: string | null) {
  accessToken = access;
  if (access) sessionStorage.setItem(ACCESS_KEY, access);
  else sessionStorage.removeItem(ACCESS_KEY);
  if (refresh !== undefined) {
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
    else localStorage.removeItem(REFRESH_KEY);
  }
  authListeners.forEach((fn) => fn(access));
}

export function clearAuthTokens() {
  setAuthTokens(null, null);
}

export function onAccessTokenChange(listener: (token: string | null) => void): () => void {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

/**
 * Single-flight refresh: refresh tokens on this API are single use, so concurrent
 * 401s must share one refresh request to avoid triggering reuse revocation.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-session-id': getGuestSessionId() },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        // Only clear tokens when the server explicitly rejects the token, not on 502/503 cold starts.
        if (res.status === 401 || res.status === 403) clearAuthTokens();
        return null;
      }
      const data = (await res.json()) as AuthResponse;
      setAuthTokens(data.accessToken, data.refreshToken);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  form?: FormData;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
  retryOn401?: boolean;
};

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = `${API_BASE}/api/v1${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

export async function api<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, form, query, auth = true, retryOn401 = true } = opts;
  const headers: Record<string, string> = { 'x-session-id': getGuestSessionId() };
  if (body !== undefined && !form) headers['content-type'] = 'application/json';
  if (auth && accessToken) headers.authorization = `Bearer ${accessToken}`;

  const res = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });

  if (res.status === 401 && auth && retryOn401 && hasRefreshToken()) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return api<T>(path, { ...opts, retryOn401: false });
    }
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error;
    throw new ApiError(res.status, err?.code ?? 'REQUEST_FAILED', err?.message ?? res.statusText, err?.details);
  }
  return data as T;
}

export async function uploadMedia(file: File, visibility: 'PUBLIC' | 'PRIVATE' = 'PUBLIC') {
  const form = new FormData();
  form.append('file', file);
  form.append('visibility', visibility);
  return api<{ id: string; url: string; visibility: string }>('/media', { method: 'POST', form });
}

export async function registerImageUrl(url: string, visibility: 'PUBLIC' | 'PRIVATE' = 'PUBLIC') {
  return api<{ id: string; url: string; visibility: string }>('/media', {
    method: 'POST',
    body: { url, visibility },
  });
}
