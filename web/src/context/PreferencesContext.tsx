import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type Density = 'comfortable' | 'compact';

interface PreferencesValue {
  density: Density;
  showSecondaryCurrency: boolean;
  defaultRadiusM: number;
  setDensity: (d: Density) => void;
  setShowSecondaryCurrency: (v: boolean) => void;
  setDefaultRadiusM: (m: number) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

const KEY = 'cc_ui_prefs';

function loadPrefs(): { density: Density; showSecondaryCurrency: boolean; defaultRadiusM: number } {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      density: raw.density === 'compact' ? 'compact' : 'comfortable',
      showSecondaryCurrency: raw.showSecondaryCurrency !== false,
      defaultRadiusM: [2000, 5000, 10000, 25000].includes(raw.defaultRadiusM) ? raw.defaultRadiusM : 5000,
    };
  } catch {
    return { density: 'comfortable', showSecondaryCurrency: true, defaultRadiusM: 5000 };
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(loadPrefs);

  const update = useCallback((patch: Partial<{ density: Density; showSecondaryCurrency: boolean; defaultRadiusM: number }>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo<PreferencesValue>(
    () => ({
      ...prefs,
      setDensity: (density) => update({ density }),
      setShowSecondaryCurrency: (showSecondaryCurrency) => update({ showSecondaryCurrency }),
      setDefaultRadiusM: (defaultRadiusM) => update({ defaultRadiusM }),
    }),
    [prefs, update],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
