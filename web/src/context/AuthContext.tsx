import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  api,
  ApiError,
  clearAuthTokens,
  getAccessToken,
  hasRefreshToken,
  onAccessTokenChange,
  refreshAccessToken,
  setAuthTokens,
} from '../lib/api';
import { connectSocket, disconnectSocket } from '../lib/socket';
import type { AuthResponse, Currency, Locale, MeResponse } from '../types/api';

interface AuthContextValue {
  user: MeResponse | null;
  loading: boolean;
  locale: Locale;
  currency: Currency;
  setLocale: (next: Locale) => void;
  setCurrency: (next: Currency) => void;
  loginWithPassword: (identifier: { phone?: string; email?: string }, password: string) => Promise<MeResponse | null>;
  loginWithOtp: (identifier: { phone?: string; email?: string }, code: string) => Promise<MeResponse | null>;
  register: (input: {
    phone?: string;
    email?: string;
    code?: string;
    displayName: string;
    password: string;
    locale?: Locale;
  }) => Promise<MeResponse | null>;
  resetPassword: (identifier: { phone?: string; email?: string }, code: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCALE_KEY = 'cc_locale';
const CURRENCY_KEY = 'cc_currency';
const USER_CACHE_KEY = 'cc_user_cache';

function readCachedUser(): MeResponse | null {
  if (!getAccessToken() && !hasRefreshToken()) return null;
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as MeResponse) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(u: MeResponse | null) {
  if (u) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(u));
  else localStorage.removeItem(USER_CACHE_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeResponse | null>(readCachedUser);
  const [loading, setLoading] = useState(() => !readCachedUser() && Boolean(getAccessToken() || hasRefreshToken()));
  const [locale, setLocaleState] = useState<Locale>(() => (localStorage.getItem(LOCALE_KEY) as Locale) || 'EN');
  const [currency, setCurrencyState] = useState<Currency>(() => (localStorage.getItem(CURRENCY_KEY) as Currency) || 'USD');

  const loadMe = useCallback(async (): Promise<MeResponse | null> => {
    try {
      const me = await api<MeResponse>('/me');
      setUser(me);
      writeCachedUser(me);
      setLocaleState(me.locale);
      setCurrencyState(me.preferredCurrency);
      return me;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        writeCachedUser(null);
        setUser(null);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const existing = getAccessToken();
      if (existing) {
        connectSocket(existing);
        await loadMe();
      } else if (hasRefreshToken()) {
        const token = await refreshAccessToken();
        if (token && active) {
          connectSocket(token);
          await loadMe();
        } else if (active) {
          writeCachedUser(null);
          setUser(null);
        }
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadMe]);

  useEffect(() => {
    return onAccessTokenChange((token) => {
      if (token) connectSocket(token);
      else {
        disconnectSocket();
        writeCachedUser(null);
        setUser(null);
      }
    });
  }, []);

  const applyAuth = useCallback(
    async (res: AuthResponse): Promise<MeResponse | null> => {
      setAuthTokens(res.accessToken, res.refreshToken);
      return loadMe();
    },
    [loadMe],
  );

  const loginWithPassword = useCallback(
    async (identifier: { phone?: string; email?: string }, password: string) => {
      const res = await api<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { ...identifier, password },
        auth: false,
      });
      return applyAuth(res);
    },
    [applyAuth],
  );

  const loginWithOtp = useCallback(
    async (identifier: { phone?: string; email?: string }, code: string) => {
      const res = await api<AuthResponse>('/auth/login/otp', {
        method: 'POST',
        body: { ...identifier, code },
        auth: false,
      });
      return applyAuth(res);
    },
    [applyAuth],
  );

  const register = useCallback(
    async (input: { phone?: string; email?: string; code?: string; displayName: string; password: string; locale?: Locale }) => {
      const res = await api<AuthResponse>('/auth/register', {
        method: 'POST',
        body: input,
        auth: false,
      });
      return applyAuth(res);
    },
    [applyAuth],
  );

  const resetPassword = useCallback(async (identifier: { phone?: string; email?: string }, code: string, password: string) => {
    await api('/auth/password/reset', {
      method: 'POST',
      body: { ...identifier, code, password },
      auth: false,
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST', body: {} });
    } catch {
      // ignore if session already ended
    } finally {
      clearAuthTokens();
      setUser(null);
    }
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      localStorage.setItem(LOCALE_KEY, next);
      if (user) void api('/me', { method: 'PATCH', body: { locale: next } }).catch(() => {});
    },
    [user],
  );

  const setCurrency = useCallback(
    (next: Currency) => {
      setCurrencyState(next);
      localStorage.setItem(CURRENCY_KEY, next);
      if (user) void api('/me', { method: 'PATCH', body: { preferredCurrency: next } }).catch(() => {});
    },
    [user],
  );

  const refreshUser = useCallback(async () => {
    await loadMe();
  }, [loadMe]);

  const value = useMemo(
    () => ({
      user,
      loading,
      locale,
      currency,
      setLocale,
      setCurrency,
      loginWithPassword,
      loginWithOtp,
      register,
      resetPassword,
      logout,
      refreshUser,
    }),
    [
      user,
      loading,
      locale,
      currency,
      setLocale,
      setCurrency,
      loginWithPassword,
      loginWithOtp,
      register,
      resetPassword,
      logout,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
