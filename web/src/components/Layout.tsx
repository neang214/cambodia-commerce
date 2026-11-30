import { Link, NavLink, Outlet } from 'react-router-dom';
import { Home, MapPin, MessageCircle, Moon, Settings, ShoppingBasket, Store, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompareBasket } from '../context/CompareBasketContext';
import { usePreferences } from '../context/PreferencesContext';
import { t } from '../lib/i18n';
import { NotificationBell } from './NotificationBell';
import type { Currency } from '../types/api';

const CURRENCIES: Currency[] = ['USD', 'KHR'];

export function Layout() {
  const { user, loading, locale, currency, setCurrency } = useAuth();
  const { items: basketItems } = useCompareBasket();
  const { resolvedTheme, setTheme } = usePreferences();

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium transition-colors ${
      isActive
        ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]/60 hover:text-[var(--text-primary)]'
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
      isActive ? 'text-[var(--accent-ink)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
    }`;

  const initials = user?.displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <Link to="/" className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F766E] text-white">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 14L7.5 8L11 11.5L16.5 5.5"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="truncate text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">{t(locale, 'brand')}</span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              <NavLink to="/" end className={navClass}>
                {t(locale, 'catalog')}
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
              {(user?.role === 'ADMIN' || user?.role === 'MODERATOR') && (
                <NavLink to="/admin" className={navClass}>
                  {t(locale, 'admin')}
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="flex h-8 items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 text-xs font-medium">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`tabular h-full rounded-md px-2 transition-colors ${
                    currency === c
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" strokeWidth={1.5} /> : <Moon className="h-4 w-4" strokeWidth={1.5} />}
            </button>

            <Link
              to="/compare"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              aria-label={t(locale, 'compare')}
              title={t(locale, 'compare')}
            >
              <ShoppingBasket className="h-4 w-4" strokeWidth={1.5} />
              {basketItems.length > 0 && (
                <span className="tabular absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-md bg-[#0F766E] px-1 text-[11px] font-medium text-white">
                  {basketItems.length}
                </span>
              )}
            </Link>

            <NotificationBell />

            <Link
              to="/settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="h-4 w-4" strokeWidth={1.5} />
            </Link>

            {user ? (
              <Link
                to="/account"
                className="hidden h-8 items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-1.5 pr-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] md:inline-flex"
                aria-label="Account"
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.displayName} className="h-5 w-5 rounded-full object-cover" />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0F766E] text-[11px] font-medium text-white">
                    {initials || 'U'}
                  </span>
                )}
                <span className="max-w-28 truncate">{user.displayName}</span>
              </Link>
            ) : (
              !loading && (
                <Link
                  to="/auth"
                  className="inline-flex h-8 items-center rounded-lg bg-[var(--text-primary)] px-3.5 text-xs font-medium text-[var(--bg-card)] transition-opacity hover:opacity-90"
                >
                  {t(locale, 'signIn')}
                </Link>
              )
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-12">
        <Outlet />
      </main>

      <footer className="hidden border-t border-[var(--border-hairline)] bg-[var(--bg-card)] py-6 text-xs text-[var(--text-muted)] md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6">
          <span className="font-medium text-[var(--text-primary)]">{t(locale, 'brand')}</span>
          <span>Phnom Penh &amp; Nationwide · Live USD and KHR market prices</span>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border-hairline)] bg-[var(--bg-card)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <NavLink to="/" end className={mobileNavClass}>
          <Home className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span className="truncate">Catalog</span>
        </NavLink>
        <NavLink to="/nearby" className={mobileNavClass}>
          <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span className="truncate">{t(locale, 'nearby')}</span>
        </NavLink>
        <NavLink to="/chat" className={mobileNavClass}>
          <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span className="truncate">{t(locale, 'chat')}</span>
        </NavLink>
        <NavLink to="/merchant" className={mobileNavClass}>
          <Store className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span className="truncate">{t(locale, 'merchant')}</span>
        </NavLink>
        <NavLink to={user ? '/account' : '/settings'} className={mobileNavClass}>
          <UserIcon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span className="truncate">{user ? 'Account' : 'Settings'}</span>
        </NavLink>
      </nav>
    </div>
  );
}
