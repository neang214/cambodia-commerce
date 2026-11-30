import { ChevronDown, Globe, Monitor, Moon, Sliders, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreferences, type Density, type ThemeMode } from '../../context/PreferencesContext';
import { formatDistance } from '../../lib/format';
import type { Currency, Locale } from '../../types/api';

const RADII = [2000, 5000, 10000, 25000];
const THEMES: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

const selectClass =
  'w-full appearance-none rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] py-2 pl-3 pr-9 text-sm font-medium text-[var(--text-primary)] transition-colors focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none';

export function DisplaySettingsSection() {
  const { locale, currency, setLocale, setCurrency } = useAuth();
  const { density, showSecondaryCurrency, defaultRadiusM, theme, setDensity, setShowSecondaryCurrency, setDefaultRadiusM, setTheme } =
    usePreferences();

  return (
    <section className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-4">
        <Sliders className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Display &amp; regional preferences</h2>
      </div>

      {/* Appearance Theme */}
      <div className="space-y-2">
        <span className="block text-xs font-medium text-[var(--text-secondary)]">Appearance</span>
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-1">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              className={`flex h-9 items-center justify-center gap-2 rounded-md text-xs font-medium transition-colors ${
                theme === value
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <label htmlFor="pref-locale" className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Globe className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            Language
          </label>
          <div className="relative">
            <select id="pref-locale" value={locale} onChange={(e) => setLocale(e.target.value as Locale)} className={selectClass}>
              <option value="EN">English</option>
              <option value="KM">ខ្មែរ (Khmer)</option>
              <option value="ZH">中文 (Chinese)</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.5}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="pref-currency" className="block text-xs font-medium text-[var(--text-secondary)]">
            Primary currency
          </label>
          <div className="relative">
            <select id="pref-currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className={selectClass}>
              <option value="USD">US Dollar (USD $)</option>
              <option value="KHR">Cambodian Riel (KHR ៛)</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.5}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="pref-density" className="block text-xs font-medium text-[var(--text-secondary)]">
            Catalog density
          </label>
          <div className="relative">
            <select id="pref-density" value={density} onChange={(e) => setDensity(e.target.value as Density)} className={selectClass}>
              <option value="comfortable">Comfortable (larger cards)</option>
              <option value="compact">Compact (more items per row)</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.5}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="pref-radius" className="block text-xs font-medium text-[var(--text-secondary)]">
            Default nearby radius
          </label>
          <div className="relative">
            <select
              id="pref-radius"
              value={defaultRadiusM}
              onChange={(e) => setDefaultRadiusM(Number(e.target.value))}
              className={selectClass}
            >
              {RADII.map((m) => (
                <option key={m} value={m}>
                  Within {formatDistance(m)}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.5}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-4 py-3">
        <div className="min-w-0">
          <div className="text-sm font-medium text-[var(--text-primary)]">Show secondary currency</div>
          <div className="text-xs text-[var(--text-muted)]">Display both USD and KHR prices together on product and shop cards</div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showSecondaryCurrency}
          onClick={() => setShowSecondaryCurrency(!showSecondaryCurrency)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
            showSecondaryCurrency ? 'bg-[#0F766E]' : 'bg-zinc-400/50 dark:bg-zinc-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
              showSecondaryCurrency ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </section>
  );
}
