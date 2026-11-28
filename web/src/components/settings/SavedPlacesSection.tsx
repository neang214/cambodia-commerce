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
    <section className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
        <MapPin className="h-4 w-4 text-teal-700" />
        Saved Places
      </h2>

      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          value={locLabel}
          onChange={(e) => onLocLabelChange(e.target.value)}
          placeholder="Label (e.g. Home, Office)"
          className="min-w-0 flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          <Compass className="h-3.5 w-3.5" />
          Save GPS
        </button>
      </form>
      {locError && <p className="text-xs text-rose-600">{locError}</p>}

      {!locations?.length ? (
        <p className="text-xs text-zinc-500">No saved places yet.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {locations.map((loc) => (
            <li key={loc.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 truncate font-medium text-zinc-900">
                  <span className="truncate">{loc.label}</span>
                  {loc.isDefault && (
                    <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">Default</span>
                  )}
                </div>
                <div className="tabular truncate text-xs text-zinc-500">
                  {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {!loc.isDefault && onSetDefault && (
                  <button
                    type="button"
                    onClick={() => onSetDefault(loc.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50"
                  >
                    <Star className="h-3 w-3" />
                    Set default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(loc.id)}
                  className="shrink-0 rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Delete location"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
