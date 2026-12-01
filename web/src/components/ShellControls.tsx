import { Link } from 'react-router-dom';
import { ChevronDown, Globe, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { t } from '../lib/i18n';
import type { Currency, Locale } from '../types/api';

export function BrandMarkLink({ to = '/', badge }: { to?: string; badge?: string }) {
  const { locale } = useAuth();
  return (
    <Link to={to} className="flex min-w-0 items-center gap-2 sm:gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1A73E8] text-white">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M3.5 14L7.5 8L11 11.5L16.5 5.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)] sm:text-[15px]">{t(locale, 'brand')}</span>
      {badge && (
        <span className="hidden shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)] sm:inline-flex">
          {badge}
        </span>
      )}
    </Link>
  );
}

export function LocaleSelect() {
  const { locale, setLocale } = useAuth();
  return (
    <div className="relative">
      <Globe
        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
        strokeWidth={1.75}
      />
      <select
        aria-label="Language"
        title="Language"
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className="h-8 appearance-none rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-7 pr-6 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] focus:border-[var(--accent)] focus:outline-none"
      >
        <option value="EN">English</option>
        <option value="KM">ខ្មែរ</option>
        <option value="ZH">中文</option>
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
        strokeWidth={1.75}
      />
    </div>
  );
}

export function CurrencySelect() {
  const { currency, setCurrency } = useAuth();
  return (
    <div className="relative">
      <select
        aria-label="Display currency"
        title="Display currency"
        value={currency}
        onChange={(e) => setCurrency(e.target.value as Currency)}
        className="tabular h-8 appearance-none rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-3 pr-6 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] focus:border-[var(--accent)] focus:outline-none"
      >
        <option value="USD">USD $</option>
        <option value="KHR">KHR ៛</option>
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
        strokeWidth={1.75}
      />
    </div>
  );
}

export function ThemeToggleButton() {
  const { resolvedTheme, setTheme } = usePreferences();
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
    >
      {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" strokeWidth={1.5} /> : <Moon className="h-4 w-4" strokeWidth={1.5} />}
    </button>
  );
}

export function AccountHeaderControl({ signInRedirect }: { signInRedirect?: string }) {
  const { user, loading, locale } = useAuth();

  if (user) {
    const initials = user.displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

    return (
      <Link
        to="/account"
        className="inline-flex h-8 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] md:pr-3"
        aria-label="Account"
        title={user.displayName}
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={user.displayName} className="h-5 w-5 rounded-full object-cover" />
        ) : (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1A73E8] text-[11px] font-medium text-white">
            {initials || 'U'}
          </span>
        )}
        <span className="hidden max-w-28 truncate md:inline">{user.displayName}</span>
      </Link>
    );
  }

  if (loading) return null;

  const to = signInRedirect ? `/auth?redirect=${encodeURIComponent(signInRedirect)}` : '/auth';
  return (
    <Link
      to={to}
      className="inline-flex h-8 items-center rounded-full bg-[#1A73E8] px-4 text-xs font-medium text-white transition-colors hover:bg-[#1558D6]"
    >
      {t(locale, 'signIn')}
    </Link>
  );
}
