import { Link, NavLink, Outlet } from 'react-router-dom';
import { Home, MapPin, MessageCircle, Settings, ShieldCheck, ShoppingBasket, Store, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompareBasket } from '../context/CompareBasketContext';
import { t } from '../lib/i18n';
import { isModOrAdmin, isSellerUser } from '../lib/roles';
import { desktopNavClass, mobileNavClass } from '../lib/nav';
import { useUnreadChat } from '../hooks/useUnreadChat';
import { NotificationBell } from './NotificationBell';
import { AccountHeaderControl, BrandMarkLink, ThemeToggleButton } from './ShellControls';
import type { Currency } from '../types/api';

const CURRENCIES: Currency[] = ['USD', 'KHR'];

/** Consumer storefront shell used across catalog, nearby map, basket compare, chat, and account pages. */
export function Layout() {
  const { user, locale, currency, setCurrency } = useAuth();
  const { items: basketItems } = useCompareBasket();
  const chatUnread = useUnreadChat();

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <BrandMarkLink to="/" />

            <nav className="hidden items-center gap-1 md:flex">
              <NavLink to="/" end className={desktopNavClass}>
                {t(locale, 'catalog')}
              </NavLink>
              <NavLink to="/nearby" className={desktopNavClass}>
                {t(locale, 'nearby')}
              </NavLink>
              <NavLink to="/compare" className={desktopNavClass}>
                {t(locale, 'compare')}
              </NavLink>
              <NavLink to="/chat" className={desktopNavClass}>
                <span>{t(locale, 'chat')}</span>
                {chatUnread > 0 && (
                  <span className="tabular ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1A73E8] px-1 text-[10px] font-semibold text-white">
                    {chatUnread}
                  </span>
                )}
              </NavLink>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isSellerUser(user) && (
              <Link
                to="/merchant"
                className="hidden h-8 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)] md:inline-flex"
              >
                <Store className="h-3.5 w-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
                Seller Studio
              </Link>
            )}

            {isModOrAdmin(user) && (
              <Link
                to="/admin"
                className="hidden h-8 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-ink)] md:inline-flex"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
                {t(locale, 'admin')}
              </Link>
            )}

            <div className="flex h-8 items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 text-xs font-medium">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`tabular h-full rounded-full px-2.5 transition-colors ${
                    currency === c
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <ThemeToggleButton />

            <Link
              to="/compare"
              className="relative hidden h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] sm:inline-flex"
              aria-label={t(locale, 'compare')}
              title={t(locale, 'compare')}
            >
              <ShoppingBasket className="h-4 w-4" strokeWidth={1.5} />
              {basketItems.length > 0 && (
                <span className="tabular absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1A73E8] px-1 text-[11px] font-medium text-white">
                  {basketItems.length}
                </span>
              )}
            </Link>

            <NotificationBell />

            <Link
              to="/settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="h-4 w-4" strokeWidth={1.5} />
            </Link>

            <AccountHeaderControl />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-12">
        <Outlet />
      </main>

      <footer className="hidden border-t border-[var(--border-hairline)] bg-[var(--bg-card)] py-6 text-xs text-[var(--text-muted)] md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-4">
            <span className="font-medium text-[var(--text-primary)]">{t(locale, 'brand')}</span>
            <span>Phnom Penh &amp; Nationwide · Live USD and KHR market prices</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/merchant" className="font-medium text-[var(--accent-ink)] hover:underline">
              Sell on Cambodia Commerce
            </Link>
            {isModOrAdmin(user) && (
              <Link to="/admin" className="font-medium text-[var(--text-secondary)] hover:underline">
                Admin Console
              </Link>
            )}
          </div>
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
        <NavLink to="/compare" className={mobileNavClass}>
          <span className="relative">
            <ShoppingBasket className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            {basketItems.length > 0 && (
              <span className="tabular absolute -right-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#1A73E8] px-1 text-[9px] font-semibold text-white">
                {basketItems.length}
              </span>
            )}
          </span>
          <span className="truncate">{t(locale, 'compare')}</span>
        </NavLink>
        <NavLink to="/chat" className={mobileNavClass}>
          <span className="relative">
            <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            {chatUnread > 0 && (
              <span className="tabular absolute -right-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#1A73E8] px-1 text-[9px] font-semibold text-white">
                {chatUnread}
              </span>
            )}
          </span>
          <span className="truncate">{t(locale, 'chat')}</span>
        </NavLink>
        <NavLink to={user ? '/account' : '/settings'} className={mobileNavClass}>
          <UserIcon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span className="truncate">{user ? 'Account' : 'Settings'}</span>
        </NavLink>
      </nav>
    </div>
  );
}
