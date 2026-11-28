import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, clearAuthTokens, getAccessToken, hasRefreshToken, setAuthTokens } from '../lib/api';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('api client auth & refresh', () => {
  beforeEach(() => {
    localStorage.clear();
    clearAuthTokens();
    vi.restoreAllMocks();
  });

  it('keeps access tokens in memory and never writes tokens to localStorage', () => {
    setAuthTokens('access-123');
    expect(getAccessToken()).toBe('access-123');
    expect(hasRefreshToken()).toBe(true);
    expect(localStorage.getItem('cc_access_token')).toBeNull();
    expect(localStorage.getItem('cc_refresh_token')).toBeNull();

    clearAuthTokens();
    expect(getAccessToken()).toBeNull();
    expect(hasRefreshToken()).toBe(false);
  });

  it('sends X-Client: web and credentials: include on /auth/* routes', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({ ok: true }));
    await api('/auth/login', { method: 'POST', body: { phone: '012345678', password: 'secret' }, auth: false });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/v1/auth/login');
    expect(init?.credentials).toBe('include');
    expect((init?.headers as Record<string, string>)['x-client']).toBe('web');
  });

  it('refreshes via httpOnly cookie on 401 and retries the request once', async () => {
    setAuthTokens('expired-token');
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }, 401))
      .mockResolvedValueOnce(jsonResponse({ accessToken: 'fresh-token', expiresIn: 900, user: {} }, 200))
      .mockResolvedValueOnce(jsonResponse({ id: 'u1' }, 200));

    const result = await api<{ id: string }>('/me');
    expect(result).toEqual({ id: 'u1' });
    expect(getAccessToken()).toBe('fresh-token');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]![0]).toBe('/api/v1/auth/refresh');
    expect(fetchMock.mock.calls[1]![1]?.credentials).toBe('include');
  });

  it('throws ApiError with server code and message on failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({ error: { code: 'NOT_FOUND', message: 'Product not found' } }, 404));

    await expect(api('/products/missing')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Product not found',
    } satisfies Partial<ApiError>);
  });
});
