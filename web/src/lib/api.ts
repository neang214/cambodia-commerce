import type { AuthResponse } from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const ACCESS_KEY = 'cc_access_token';
const REFRESH_KEY = 'cc_refresh_token';
const SESSION_KEY = 'cc_guest_session_id';

let accessToken: string | null = typeof localStorage !== 'undefined' ? localStorage.getItem(ACCESS_KEY) : null;
let refreshPromise: Promise<string | null> | null = null;
const authListeners = new Set<(token: string | null) => void>();

// Sync token changes (refresh or logout) across open browser tabs.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === ACCESS_KEY) {
      accessToken = e.newValue;
      authListeners.forEach((fn) => fn(accessToken));
    }
  });
}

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
  if (access) localStorage.setItem(ACCESS_KEY, access);
  else localStorage.removeItem(ACCESS_KEY);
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

async function runLockedRefresh(staleAccessToken: string | null): Promise<string | null> {
  // Another tab may have already rotated the token while we waited for the lock.
  const latestAccess = localStorage.getItem(ACCESS_KEY);
  if (latestAccess && latestAccess !== staleAccessToken) {
    accessToken = latestAccess;
    authListeners.forEach((fn) => fn(accessToken));
    return latestAccess;
  }

  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-session-id': getGuestSessionId() },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) clearAuthTokens();
      return null;
    }
    const data = (await res.json()) as AuthResponse;
    setAuthTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch {
    return null;
  }
}

/**
 * Single-flight + cross-tab locked refresh: refresh tokens on this API are single use,
 * so concurrent requests (even across multiple open tabs) must share one rotation.
 */
export async function refreshAccessToken(staleAccessToken: string | null = accessToken): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  const exec = () =>
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('cc_auth_refresh', () => runLockedRefresh(staleAccessToken))
      : runLockedRefresh(staleAccessToken);

  refreshPromise = exec().finally(() => {
    refreshPromise = null;
  });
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
  const sentToken = auth ? accessToken : null;
  const headers: Record<string, string> = {};
  // Avoid triggering CORS preflight OPTIONS on simple public GET requests that don't track guest sessions.
  const needsSessionHeader = Boolean(sentToken) || method !== 'GET' || path.startsWith('/products/search') || path.startsWith('/listings/');
  if (needsSessionHeader) headers['x-session-id'] = getGuestSessionId();
  if (body !== undefined && !form) headers['content-type'] = 'application/json';
  if (sentToken) headers.authorization = `Bearer ${sentToken}`;

  const res = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });

  if (res.status === 401 && auth && retryOn401 && hasRefreshToken()) {
    const nextToken = await refreshAccessToken(sentToken);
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

export async function registerImageUrl(url: string) {
  return api<{ id: string; url: string; visibility: string }>('/media', {
    method: 'POST',
    body: { url, visibility: 'PUBLIC' },
  });
}
