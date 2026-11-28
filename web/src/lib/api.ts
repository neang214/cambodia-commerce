import type { AuthResponse } from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const SIGNED_IN_KEY = 'cc_signed_in';
const SESSION_KEY = 'cc_guest_session_id';
const AUTH_CHANNEL = 'cc_auth';

/**
 * The access token lives only in memory. The refresh token is an httpOnly cookie set by
 * the API (sent because of `X-Client: web`), so scripts on the page can never read it.
 * `cc_signed_in` is a non-secret hint that tells us whether a refresh is worth trying.
 */
let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
const authListeners = new Set<(token: string | null) => void>();

// Tokens from older builds were kept in localStorage; never leave them readable by scripts.
if (typeof localStorage !== 'undefined') {
  localStorage.removeItem('cc_access_token');
  localStorage.removeItem('cc_refresh_token');
}

type AuthMessage = { type: 'token'; token: string | null };
const channel: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(AUTH_CHANNEL) : null;

function applyToken(token: string | null) {
  accessToken = token;
  authListeners.forEach((fn) => fn(token));
}

// Share token changes (refresh or logout) with other open tabs.
channel?.addEventListener('message', (e: MessageEvent<AuthMessage>) => {
  if (e.data?.type === 'token' && e.data.token !== accessToken) applyToken(e.data.token);
});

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

/** True when this browser has signed in before, so a cookie refresh may succeed. */
export function hasRefreshToken(): boolean {
  return localStorage.getItem(SIGNED_IN_KEY) === '1';
}

export function setAuthTokens(access: string | null) {
  if (access) localStorage.setItem(SIGNED_IN_KEY, '1');
  else localStorage.removeItem(SIGNED_IN_KEY);
  applyToken(access);
  channel?.postMessage({ type: 'token', token: access } satisfies AuthMessage);
}

export function clearAuthTokens() {
  setAuthTokens(null);
}

export function onAccessTokenChange(listener: (token: string | null) => void): () => void {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

async function runLockedRefresh(staleAccessToken: string | null): Promise<string | null> {
  // Another tab may have rotated the token (and broadcast it) while we waited for the lock.
  if (accessToken && accessToken !== staleAccessToken) return accessToken;
  if (!hasRefreshToken()) return null;

  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-client': 'web', 'x-session-id': getGuestSessionId() },
      body: '{}',
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) clearAuthTokens();
      return null;
    }
    const data = (await res.json()) as AuthResponse;
    setAuthTokens(data.accessToken);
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
  const headers: Record<string, string> = { 'x-session-id': getGuestSessionId(), 'x-client': 'web' };
  if (body !== undefined && !form) headers['content-type'] = 'application/json';
  if (sentToken) headers.authorization = `Bearer ${sentToken}`;

  const res = await fetch(buildUrl(path, query), {
    method,
    headers,
    // Auth endpoints set or clear the httpOnly refresh cookie.
    credentials: path.startsWith('/auth/') ? 'include' : 'same-origin',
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
