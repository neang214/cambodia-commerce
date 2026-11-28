import { Link, NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Home, MapPin, MessageCircle, Settings, Store } from 'lucide-react';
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
    `relative inline-flex items-center py-4 text-[13px] font-medium transition-colors ${
      isActive
        ? 'text-[#181614] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[#B84A27]'
        : 'text-[#6B6258] hover:text-[#181614]'
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
      isActive ? 'text-[#B84A27]' : 'text-[#6B6258] hover:text-[#181614]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F4] text-[#181614]">
      <header className="sticky top-0 z-30 border-b border-[#E4DDD0] bg-[#FAF8F4]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-8">
            <Link to="/" className="flex min-w-0 items-center gap-2.5 py-3">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-[#B84A27]">
                <rect x="2" y="2" width="20" height="20" rx="3" stroke="currentColor" strokeWidth="1.75" />
                <path d="M7 15.5L10.5 9L13.5 13.5L17 8.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
              </svg>
              <span className="font-display truncate text-lg font-medium tracking-tight text-[#181614] sm:text-xl">
                {t(locale, 'brand')}
              </span>
            </Link>

            <nav className="hidden items-center gap-6 md:flex">
              <NavLink to="/" end className={navClass}>
                Index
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
            <div className="flex rounded-md border border-[#E4DDD0] bg-[#F3EFE7] p-0.5 text-[11px] font-medium">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`tabular rounded-[4px] px-2 py-1 transition-colors ${
                    currency === c ? 'bg-white text-[#181614] shadow-2xs' : 'text-[#6B6258] hover:text-[#181614]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {user && (
              <Link
                to="/settings#notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4DDD0] bg-white text-[#6B6258] transition-colors hover:border-[#C8BFB0] hover:text-[#181614]"
                aria-label="Notifications"
              >
                <Bell className="h-3.5 w-3.5" />
                {unread > 0 && (
                  <span className="tabular absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B84A27] px-1 text-[10px] font-semibold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
            )}

            <Link
              to="/settings"
              className="hidden h-8 items-center gap-1.5 rounded-md border border-[#E4DDD0] bg-white px-2.5 text-xs font-medium text-[#181614] transition-colors hover:border-[#C8BFB0] md:inline-flex"
              aria-label="Settings"
            >
              <Settings className="h-3.5 w-3.5 text-[#6B6258]" />
              <span className="max-w-28 truncate">{user ? user.displayName : 'Settings'}</span>
            </Link>

            {!user && (
              <Link
                to="/auth"
                className="inline-flex h-8 items-center rounded-md bg-[#181614] px-3.5 text-xs font-medium text-[#FAF8F4] transition-colors hover:bg-[#312D29]"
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

      <footer className="hidden border-t border-[#E4DDD0] bg-[#F3EFE7]/60 py-6 text-xs text-[#6B6258] md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6">
          <span className="font-display text-sm text-[#181614]">{t(locale, 'brand')}</span>
          <span>Phnom Penh &amp; Nationwide · Live USD / KHR market prices</span>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[#E4DDD0] bg-[#FAF8F4]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <NavLink to="/" end className={mobileNavClass}>
          <Home className="h-4 w-4 shrink-0" />
          <span className="truncate">Index</span>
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
