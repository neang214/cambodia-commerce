import { Link, NavLink, Outlet } from 'react-router-dom';
import { Home, MapPin, MessageCircle, Store, LogIn, LogOut, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { t } from '../lib/i18n';
import type { Currency, Locale } from '../types/api';

const LOCALES: Locale[] = ['EN', 'KM', 'ZH'];
const CURRENCIES: Currency[] = ['USD', 'KHR'];

export function Layout() {
  const { user, locale, currency, setLocale, setCurrency, logout } = useAuth();

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition ${
      isActive ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3">
          <Link to="/" className="flex min-w-0 items-center gap-2 text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <span className="truncate">{t(locale, 'brand')}</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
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
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`rounded-md px-2 py-1 transition ${
                    currency === c ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {c === 'USD' ? '$' : '៛'}
                </button>
              ))}
            </div>

            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-xs font-medium text-slate-700 sm:px-2"
            >
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>

            {user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="hidden max-w-28 truncate text-sm font-medium text-slate-700 sm:inline">
                  {user.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title={t(locale, 'signOut')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:px-3"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t(locale, 'signOut')}</span>
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 sm:px-3"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{t(locale, 'signIn')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-20 md:pb-6">
        <Outlet />
      </main>

      <footer className="hidden border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 md:block">
        Cambodia Commerce · USD &amp; KHR Price Comparison · Phnom Penh &amp; Nationwide
      </footer>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
      >
        <NavLink to="/" end className={mobileNavClass}>
          <Home className="h-5 w-5" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/nearby" className={mobileNavClass}>
          <MapPin className="h-5 w-5" />
          <span>{t(locale, 'nearby')}</span>
        </NavLink>
        <NavLink to="/chat" className={mobileNavClass}>
          <MessageCircle className="h-5 w-5" />
          <span>{t(locale, 'chat')}</span>
        </NavLink>
        <NavLink to="/merchant" className={mobileNavClass}>
          <Store className="h-5 w-5" />
          <span>{t(locale, 'merchant')}</span>
        </NavLink>
      </nav>
    </div>
  );
}
