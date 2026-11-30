import type { FormEvent } from 'react';
import { Compass, MapPin, Star, Trash2 } from 'lucide-react';
import type { SavedLocation } from '../../types/api';

interface SavedPlacesSectionProps {
  locLabel: string;
  onLocLabelChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
  isSaving: boolean;
  locError: string;
  locations: SavedLocation[] | undefined;
  onSetDefault?: (id: string) => void;
  onDelete: (id: string) => void;
}

export function SavedPlacesSection({
  locLabel,
  onLocLabelChange,
  onSubmit,
  isSaving,
  locError,
  locations,
  onSetDefault,
  onDelete,
}: SavedPlacesSectionProps) {
  return (
    <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
      <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
        <MapPin className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
        Saved places
      </h2>

      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          value={locLabel}
          onChange={(e) => onLocLabelChange(e.target.value)}
          placeholder="Label (Home, Office)"
          className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 text-xs font-medium text-white hover:bg-[#0D5E57] disabled:opacity-50"
        >
          <Compass className="h-4 w-4" strokeWidth={1.5} />
          Save GPS
        </button>
      </form>
      {locError && <p className="text-xs text-rose-600 dark:text-rose-400">{locError}</p>}

      {!locations?.length ? (
        <p className="text-xs text-[var(--text-muted)]">No saved places yet</p>
      ) : (
        <ul className="divide-y divide-[var(--border-hairline)]">
          {locations.map((loc) => (
            <li key={loc.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-2 truncate font-medium text-[var(--text-primary)]">
                  <span className="truncate">{loc.label}</span>
                  {loc.isDefault && (
                    <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-ink)]">
                      Default
                    </span>
                  )}
                </div>
                <div className="tabular truncate text-xs text-[var(--text-muted)]">
                  {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {!loc.isDefault && onSetDefault && (
                  <button
                    type="button"
                    onClick={() => onSetDefault(loc.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
                  >
                    <Star className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Set default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(loc.id)}
                  className="shrink-0 rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                  aria-label="Delete location"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
