import { Link, NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Home, LogIn, MapPin, MessageCircle, Settings, ShoppingBag, Store } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { t } from '../lib/i18n';
import type { Currency } from '../types/api';

const CURRENCIES: Currency[] = ['USD', 'KHR'];

export function Layout() {
  const { user, locale, currency, setCurrency } = useAuth();

  const notifications = useQuery({
    queryKey: ['me', 'notifications', 'badge'],
    queryFn: () => api<{ unreadCount: number }>('/me/notifications', { query: { limit: 1 } }),
    enabled: Boolean(user),
    refetchInterval: 60_000,
  });

  const unread = notifications.data?.unreadCount ?? 0;

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition ${
      isActive ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-xs">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                {t(locale, 'brand')}
              </div>
              <div className="hidden truncate text-[10px] font-medium text-slate-500 sm:block">
                Verified Local Prices · USD &amp; KHR
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navClass}>
              <Home className="h-4 w-4" />
              Catalog
            </NavLink>
            <NavLink to="/nearby" className={navClass}>
              <MapPin className="h-4 w-4" />
              {t(locale, 'nearby')}
            </NavLink>
            <NavLink to="/chat" className={navClass}>
              <MessageCircle className="h-4 w-4" />
              {t(locale, 'chat')}
            </NavLink>
            <NavLink to="/merchant" className={navClass}>
              <Store className="h-4 w-4" />
              {t(locale, 'merchant')}
            </NavLink>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs font-semibold">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`rounded-lg px-2 py-1 transition ${
                    currency === c ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {c === 'USD' ? '$' : '៛'}
                </button>
              ))}
            </div>

            {user && (
              <Link
                to="/settings#notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
            )}

            <Link
              to="/settings"
              className="hidden h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 md:inline-flex"
              aria-label="Settings"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="max-w-24 truncate">{user ? user.displayName : 'Settings'}</span>
            </Link>

            {!user && (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{t(locale, 'signIn')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-3 py-5 pb-24 sm:px-4 sm:py-6 md:pb-8">
        <Outlet />
      </main>

      <footer className="hidden border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 md:block">
        Cambodia Commerce · Real-Time Price Comparison · Phnom Penh &amp; Nationwide
      </footer>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <NavLink to="/" end className={mobileNavClass}>
          <Home className="h-5 w-5 shrink-0" />
          <span className="truncate">Home</span>
        </NavLink>
        <NavLink to="/nearby" className={mobileNavClass}>
          <MapPin className="h-5 w-5 shrink-0" />
          <span className="truncate">{t(locale, 'nearby')}</span>
        </NavLink>
        <NavLink to="/chat" className={mobileNavClass}>
          <MessageCircle className="h-5 w-5 shrink-0" />
          <span className="truncate">{t(locale, 'chat')}</span>
        </NavLink>
        <NavLink to="/merchant" className={mobileNavClass}>
          <Store className="h-5 w-5 shrink-0" />
          <span className="truncate">{t(locale, 'merchant')}</span>
        </NavLink>
        <NavLink to="/settings" className={mobileNavClass}>
          <Settings className="h-5 w-5 shrink-0" />
          <span className="truncate">Settings</span>
        </NavLink>
      </nav>
    </div>
  );
}
