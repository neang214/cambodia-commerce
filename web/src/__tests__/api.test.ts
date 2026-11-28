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

  it('persists access and refresh tokens across page reloads and clears them on logout', () => {
    setAuthTokens('access-123', 'refresh-456');
    expect(getAccessToken()).toBe('access-123');
    expect(hasRefreshToken()).toBe(true);
    expect(localStorage.getItem('cc_access_token')).toBe('access-123');
    expect(localStorage.getItem('cc_refresh_token')).toBe('refresh-456');

    clearAuthTokens();
    expect(getAccessToken()).toBeNull();
    expect(hasRefreshToken()).toBe(false);
  });

  it('refreshes with the stored refresh token on 401 and retries the request once', async () => {
    setAuthTokens('expired-token', 'refresh-token-1');
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }, 401))
      .mockResolvedValueOnce(jsonResponse({ accessToken: 'fresh-token', refreshToken: 'refresh-token-2', expiresIn: 900, user: {} }, 200))
      .mockResolvedValueOnce(jsonResponse({ id: 'u1' }, 200));

    const result = await api<{ id: string }>('/me');
    expect(result).toEqual({ id: 'u1' });
    expect(getAccessToken()).toBe('fresh-token');
    expect(localStorage.getItem('cc_refresh_token')).toBe('refresh-token-2');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]![0]).toBe('/api/v1/auth/refresh');
    expect(fetchMock.mock.calls[1]![1]?.body).toBe(JSON.stringify({ refreshToken: 'refresh-token-1' }));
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
