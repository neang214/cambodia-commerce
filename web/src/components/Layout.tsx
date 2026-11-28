import { Link, NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Home, MapPin, MessageCircle, Settings, Store } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { t } from '../lib/i18n';
import type { Currency } from '../types/api';

const CURRENCIES: Currency[] = ['USD', 'KHR'];

export function Layout() {
  const { user, loading, locale, currency, setCurrency } = useAuth();

  const notifications = useQuery({
    queryKey: ['me', 'notifications', 'badge'],
    queryFn: () => api<{ unreadCount: number }>('/me/notifications', { query: { limit: 1 } }),
    enabled: Boolean(user),
    refetchInterval: 60_000,
  });

  const unread = notifications.data?.unreadCount ?? 0;

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
      isActive ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-500 hover:bg-zinc-100/70 hover:text-zinc-900'
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
      isActive ? 'text-teal-700' : 'text-zinc-500 hover:text-zinc-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FA] text-zinc-900">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <Link to="/" className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 14L7.5 7.5L11 11.5L16.5 5.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="truncate text-[15px] font-bold tracking-tight text-zinc-900">{t(locale, 'brand')}</span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              <NavLink to="/" end className={navClass}>
                Catalog
              </NavLink>
              <NavLink to="/nearby" className={navClass}>
                {t(locale, 'nearby')}
              </NavLink>
              <NavLink to="/chat" className={navClass}>
                {t(locale, 'chat')}
              </NavLink>
              <NavLink to="/merchant" className={navClass}>
                {t(locale, 'merchant')}
              </NavLink>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="flex rounded-lg border border-zinc-200 bg-zinc-100/80 p-0.5 text-[11px] font-semibold">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`tabular rounded-md px-2 py-1 transition-all ${
                    currency === c ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {user && (
              <Link
                to="/settings#notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
                aria-label="Notifications"
              >
                <Bell className="h-3.5 w-3.5" />
                {unread > 0 && (
                  <span className="tabular absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-semibold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
            )}

            <Link
              to="/settings"
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 md:inline-flex"
              aria-label="Settings"
            >
              <Settings className="h-3.5 w-3.5 text-zinc-400" />
              <span className="max-w-28 truncate">{user ? user.displayName : 'Settings'}</span>
            </Link>

            {!user && !loading && (
              <Link
                to="/auth"
                className="inline-flex h-8 items-center rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800"
              >
                {t(locale, 'signIn')}
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-12">
        <Outlet />
      </main>

      <footer className="hidden border-t border-zinc-200/80 bg-white py-6 text-xs text-zinc-500 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6">
          <span className="font-semibold text-zinc-900">{t(locale, 'brand')}</span>
          <span>Phnom Penh &amp; Nationwide · Live USD / KHR market prices</span>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <NavLink to="/" end className={mobileNavClass}>
          <Home className="h-4 w-4 shrink-0" />
          <span className="truncate">Catalog</span>
        </NavLink>
        <NavLink to="/nearby" className={mobileNavClass}>
          <MapPin className="h-4 w-4 shrink-0" />
          <span className="truncate">{t(locale, 'nearby')}</span>
        </NavLink>
        <NavLink to="/chat" className={mobileNavClass}>
          <MessageCircle className="h-4 w-4 shrink-0" />
          <span className="truncate">{t(locale, 'chat')}</span>
        </NavLink>
        <NavLink to="/merchant" className={mobileNavClass}>
          <Store className="h-4 w-4 shrink-0" />
          <span className="truncate">{t(locale, 'merchant')}</span>
        </NavLink>
        <NavLink to="/settings" className={mobileNavClass}>
          <Settings className="h-4 w-4 shrink-0" />
          <span className="truncate">Settings</span>
        </NavLink>
      </nav>
    </div>
  );
}
