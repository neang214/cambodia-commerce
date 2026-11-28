import type { FormEvent } from 'react';
import { Compass, MapPin, Trash2 } from 'lucide-react';
import type { SavedLocation } from '../../types/api';

interface SavedPlacesSectionProps {
  locLabel: string;
  onLocLabelChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
  isSaving: boolean;
  locError: string;
  locations: SavedLocation[] | undefined;
  onDelete: (id: string) => void;
}

export function SavedPlacesSection({
  locLabel,
  onLocLabelChange,
  onSubmit,
  isSaving,
  locError,
  locations,
  onDelete,
}: SavedPlacesSectionProps) {
  return (
    <section className="space-y-4 rounded-md border border-[#E4DDD0] bg-white p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-[#6B6258]">
        <MapPin className="h-4 w-4 text-[#B84A27]" />
        Saved Places
      </h2>

      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          value={locLabel}
          onChange={(e) => onLocLabelChange(e.target.value)}
          placeholder="Label (e.g. Home, Office)"
          className="min-w-0 flex-1 rounded-md border border-[#E4DDD0] px-3 py-2 text-sm focus:border-[#B84A27] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#B84A27] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#973B1D] disabled:opacity-50"
        >
          <Compass className="h-3.5 w-3.5" />
          Save GPS
        </button>
      </form>
      {locError && <p className="text-xs text-rose-600">{locError}</p>}

      {!locations?.length ? (
        <p className="text-xs text-[#6B6258]">No saved places yet.</p>
      ) : (
        <ul className="divide-y divide-[#EFEAE0]">
          {locations.map((loc) => (
            <li key={loc.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <div className="min-w-0">
                <div className="truncate font-medium text-[#181614]">
                  {loc.label}{' '}
                  {loc.isDefault && <span className="ml-1 rounded bg-[#FBF2EE] px-1.5 py-0.5 text-[10px] text-[#B84A27]">Default</span>}
                </div>
                <div className="truncate text-xs text-[#6B6258]">
                  {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDelete(loc.id)}
                className="shrink-0 rounded-lg p-1.5 text-[#8C8275] hover:bg-rose-50 hover:text-rose-600"
                aria-label="Delete location"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
