import type { ReactNode } from 'react';
import { Globe, Sliders } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { formatDistance } from '../../lib/format';
import type { Currency, Locale } from '../../types/api';

interface SegmentedControlProps<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  renderLabel: (option: T) => ReactNode;
  buttonClassName?: string;
}

function SegmentedControl<T extends string>({ options, value, onChange, renderLabel, buttonClassName = '' }: SegmentedControlProps<T>) {
  return (
    <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          className={`flex-1 rounded-lg py-1.5 ${buttonClassName ? `${buttonClassName} ` : ''}transition ${
            value === option ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          {renderLabel(option)}
        </button>
      ))}
    </div>
  );
}

const LOCALES: readonly Locale[] = ['EN', 'KM', 'ZH'];
const CURRENCIES: readonly Currency[] = ['USD', 'KHR'];
const DENSITIES = ['comfortable', 'compact'] as const;
const RADII = [2000, 5000, 10000, 25000];

export function DisplaySettingsSection() {
  const { locale, currency, setLocale, setCurrency } = useAuth();
  const { density, showSecondaryCurrency, defaultRadiusM, setDensity, setShowSecondaryCurrency, setDefaultRadiusM } = usePreferences();

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
        <Sliders className="h-4 w-4 text-emerald-600" />
        Display &amp; Controls
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <Globe className="h-3.5 w-3.5 text-slate-400" />
            Language
          </label>
          <SegmentedControl
            options={LOCALES}
            value={locale}
            onChange={setLocale}
            renderLabel={(l) => (l === 'EN' ? 'English' : l === 'KM' ? 'ខ្មែរ' : '中文')}
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <label className="text-xs font-medium text-slate-700">Primary Currency</label>
          <SegmentedControl
            options={CURRENCIES}
            value={currency}
            onChange={setCurrency}
            renderLabel={(c) => (c === 'USD' ? 'USD ($)' : 'KHR (៛)')}
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <label className="text-xs font-medium text-slate-700">Card Density</label>
          <SegmentedControl options={DENSITIES} value={density} onChange={setDensity} renderLabel={(d) => d} buttonClassName="capitalize" />
        </div>

        <div className="min-w-0 space-y-1.5">
          <label className="text-xs font-medium text-slate-700">Default Nearby Radius</label>
          <select
            value={defaultRadiusM}
            onChange={(e) => setDefaultRadiusM(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            {RADII.map((m) => (
              <option key={m} value={m}>
                {formatDistance(m)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm">
        <div className="min-w-0">
          <div className="font-medium text-slate-900">Show secondary currency</div>
          <div className="text-xs text-slate-500">Display both USD and KHR prices side by side on cards</div>
        </div>
        <input
          type="checkbox"
          checked={showSecondaryCurrency}
          onChange={(e) => setShowSecondaryCurrency(e.target.checked)}
          className="h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600"
        />
      </label>
    </section>
  );
}
