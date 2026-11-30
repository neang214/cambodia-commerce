import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Density = 'comfortable' | 'compact';
export type ThemeMode = 'system' | 'light' | 'dark';

interface PrefsState {
  density: Density;
  showSecondaryCurrency: boolean;
  defaultRadiusM: number;
  theme: ThemeMode;
}

interface PreferencesValue extends PrefsState {
  resolvedTheme: 'light' | 'dark';
  setDensity: (d: Density) => void;
  setShowSecondaryCurrency: (v: boolean) => void;
  setDefaultRadiusM: (m: number) => void;
  setTheme: (t: ThemeMode) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

const KEY = 'cc_ui_prefs';

function loadPrefs(): PrefsState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      density: raw.density === 'compact' ? 'compact' : 'comfortable',
      showSecondaryCurrency: raw.showSecondaryCurrency !== false,
      defaultRadiusM: [2000, 5000, 10000, 25000].includes(raw.defaultRadiusM) ? raw.defaultRadiusM : 5000,
      theme: raw.theme === 'dark' || raw.theme === 'light' ? raw.theme : 'system',
    };
  } catch {
    return { density: 'comfortable', showSecondaryCurrency: true, defaultRadiusM: 5000, theme: 'system' };
  }
}

function getSystemDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [systemDark, setSystemDark] = useState(getSystemDark);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' = prefs.theme === 'dark' || (prefs.theme === 'system' && systemDark) ? 'dark' : 'light';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolvedTheme === 'dark' ? '#0c0d10' : '#f6f8fc');
  }, [resolvedTheme]);

  const update = useCallback((patch: Partial<PrefsState>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo<PreferencesValue>(
    () => ({
      ...prefs,
      resolvedTheme,
      setDensity: (density) => update({ density }),
      setShowSecondaryCurrency: (showSecondaryCurrency) => update({ showSecondaryCurrency }),
      setDefaultRadiusM: (defaultRadiusM) => update({ defaultRadiusM }),
      setTheme: (theme) => update({ theme }),
    }),
    [prefs, resolvedTheme, update],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
