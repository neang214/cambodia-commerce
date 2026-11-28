import { ChevronDown, Globe, Sliders } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreferences, type Density } from '../../context/PreferencesContext';
import { formatDistance } from '../../lib/format';
import type { Currency, Locale } from '../../types/api';

const RADII = [2000, 5000, 10000, 25000];

const selectClass =
  'w-full appearance-none rounded-lg border border-zinc-200 bg-white py-2 pl-3 pr-9 text-sm font-medium text-zinc-900 transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15';

export function DisplaySettingsSection() {
  const { locale, currency, setLocale, setCurrency } = useAuth();
  const { density, showSecondaryCurrency, defaultRadiusM, setDensity, setShowSecondaryCurrency, setDefaultRadiusM } = usePreferences();

  return (
    <section className="space-y-5 rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6">
      <div className="flex items-center gap-2 border-b border-zinc-100 pb-3.5">
        <Sliders className="h-4 w-4 text-teal-700" />
        <h2 className="text-sm font-semibold text-zinc-900">Display &amp; Regional Controls</h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <label htmlFor="pref-locale" className="flex items-center gap-1.5 text-xs font-medium text-zinc-600">
            <Globe className="h-3.5 w-3.5 text-zinc-400" />
            Language
          </label>
          <div className="relative">
            <select id="pref-locale" value={locale} onChange={(e) => setLocale(e.target.value as Locale)} className={selectClass}>
              <option value="EN">English</option>
              <option value="KM">ខ្មែរ (Khmer)</option>
              <option value="ZH">中文 (Chinese)</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="pref-currency" className="block text-xs font-medium text-zinc-600">
            Primary Currency
          </label>
          <div className="relative">
            <select id="pref-currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className={selectClass}>
              <option value="USD">US Dollar (USD $)</option>
              <option value="KHR">Cambodian Riel (KHR ៛)</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="pref-density" className="block text-xs font-medium text-zinc-600">
            Catalog Density
          </label>
          <div className="relative">
            <select id="pref-density" value={density} onChange={(e) => setDensity(e.target.value as Density)} className={selectClass}>
              <option value="comfortable">Comfortable (larger cards)</option>
              <option value="compact">Compact (more items per row)</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label htmlFor="pref-radius" className="block text-xs font-medium text-zinc-600">
            Default Nearby Search Radius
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
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-100 bg-zinc-50/70 px-4 py-3.5">
        <div className="min-w-0">
          <div className="text-sm font-medium text-zinc-900">Show secondary currency</div>
          <div className="text-xs text-zinc-500">Show both USD and KHR prices together on product and shop cards</div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showSecondaryCurrency}
          onClick={() => setShowSecondaryCurrency(!showSecondaryCurrency)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
            showSecondaryCurrency ? 'bg-teal-700' : 'bg-zinc-300'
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
