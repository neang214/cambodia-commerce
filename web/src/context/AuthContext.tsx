import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  api,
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
  loginWithPassword: (identifier: { phone?: string; email?: string }, password: string) => Promise<void>;
  loginWithOtp: (identifier: { phone?: string; email?: string }, code: string) => Promise<void>;
  register: (input: {
    phone?: string;
    email?: string;
    code?: string;
    displayName: string;
    password: string;
    locale?: Locale;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCALE_KEY = 'cc_locale';
const CURRENCY_KEY = 'cc_currency';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [locale, setLocaleState] = useState<Locale>(() => (localStorage.getItem(LOCALE_KEY) as Locale) || 'EN');
  const [currency, setCurrencyState] = useState<Currency>(
    () => (localStorage.getItem(CURRENCY_KEY) as Currency) || 'USD',
  );

  const loadMe = useCallback(async () => {
    try {
      const me = await api<MeResponse>('/me');
      setUser(me);
      setLocaleState(me.locale);
      setCurrencyState(me.preferredCurrency);
    } catch {
      setUser(null);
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
        setUser(null);
      }
    });
  }, []);

  const applyAuth = useCallback(
    async (res: AuthResponse) => {
      setAuthTokens(res.accessToken, res.refreshToken);
      await loadMe();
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
      await applyAuth(res);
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
      await applyAuth(res);
    },
    [applyAuth],
  );

  const register = useCallback(
    async (input: {
      phone?: string;
      email?: string;
      code?: string;
      displayName: string;
      password: string;
      locale?: Locale;
    }) => {
      const res = await api<AuthResponse>('/auth/register', {
        method: 'POST',
        body: input,
        auth: false,
      });
      await applyAuth(res);
    },
    [applyAuth],
  );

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
      logout,
      refreshUser: loadMe,
    }),
    [user, loading, locale, currency, setLocale, setCurrency, loginWithPassword, loginWithOtp, register, logout, loadMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
