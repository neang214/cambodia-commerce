import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Compass, List, Map as MapIcon, MapPin, ShieldCheck, Star, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { formatDistance } from '../lib/format';
import { localizedName, t } from '../lib/i18n';
import { ShopMap } from '../components/ShopMap';
import type { NearbyBranch, SavedLocation } from '../types/api';

const DEFAULT_COORDS = { lat: 11.5564, lng: 104.9282 };

export function NearbyPage() {
  const { locale, user } = useAuth();
  const { defaultRadiusM } = usePreferences();
  const navigate = useNavigate();
  const [manualCoords, setManualCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusM, setRadiusM] = useState(defaultRadiusM);
  const [openNow, setOpenNow] = useState(false);
  const [delivery, setDelivery] = useState(false);
  const [view, setView] = useState<'map' | 'list'>('map');
  const [locating, setLocating] = useState(false);
  const [geoErr, setGeoErr] = useState('');

  const savedLocations = useQuery({
    queryKey: ['me', 'locations'],
    queryFn: () => api<{ data: SavedLocation[] }>('/me/locations'),
    enabled: Boolean(user),
    staleTime: 5 * 60_000,
  });

  const defaultSaved = savedLocations.data?.data.find((l) => l.isDefault) ?? savedLocations.data?.data[0];
  const coords = manualCoords ?? (defaultSaved ? { lat: defaultSaved.latitude, lng: defaultSaved.longitude } : DEFAULT_COORDS);

  const nearby = useQuery({
    queryKey: ['branches', 'nearby', coords.lat, coords.lng, radiusM, openNow, delivery],
    queryFn: () =>
      api<{ data: NearbyBranch[]; hasMore: boolean }>('/branches/nearby', {
        auth: false,
        query: {
          lat: coords.lat,
          lng: coords.lng,
          radiusM,
          openNow: openNow ? 'true' : undefined,
          delivery: delivery ? 'true' : undefined,
          limit: 30,
        },
      }),
  });

  const locateMe = () => {
    if (!navigator.geolocation) {
      setGeoErr('Geolocation is not supported in this browser');
      return;
    }
    setLocating(true);
    setGeoErr('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setManualCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setGeoErr('Could not access GPS location. Enable location permission and try again');
        setLocating(false);
      },
      { timeout: 10_000 },
    );
  };

  const onSelectBranch = useCallback((slug: string) => navigate(`/branches/${slug}`), [navigate]);
  const list = nearby.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-medium text-[var(--text-primary)]">{t(locale, 'nearby')}</h1>
          <p className="tabular mt-1 truncate text-xs text-[var(--text-muted)]">
            {list.length} shops within {formatDistance(radiusM)} · {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={locating}
            onClick={locateMe}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1A73E8] px-3 font-medium text-white transition-colors hover:bg-[#1558D6] disabled:opacity-50"
          >
            <Compass className="h-4 w-4" strokeWidth={1.5} />
            {locating ? 'Locating…' : 'Use my location'}
          </button>

          <select
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            className="tabular h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 font-medium text-[var(--text-primary)]"
          >
            <option value={2000}>2 km</option>
            <option value={5000}>5 km</option>
            <option value={10000}>10 km</option>
            <option value={25000}>25 km</option>
            <option value={50000}>50 km</option>
          </select>

          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-[var(--text-primary)]">
            <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} className="accent-[#1A73E8]" />
            {t(locale, 'openNow')}
          </label>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-[var(--text-primary)]">
            <input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} className="accent-[#1A73E8]" />
            Delivery
          </label>

          <div className="flex h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setView('map')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 font-medium ${
                view === 'map' ? 'bg-[var(--bg-card)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <MapIcon className="h-4 w-4" strokeWidth={1.5} />
              Map
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 font-medium ${
                view === 'list' ? 'bg-[var(--bg-card)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <List className="h-4 w-4" strokeWidth={1.5} />
              List
            </button>
          </div>
        </div>
      </div>

      {geoErr && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          {geoErr}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className={`min-w-0 lg:col-span-7 xl:col-span-8 ${view === 'map' ? 'block' : 'hidden lg:block'}`}>
          <ShopMap center={coords} branches={list} onSelectBranch={onSelectBranch} />
        </div>

        <div className={`min-w-0 lg:col-span-5 xl:col-span-4 ${view === 'list' ? 'block' : 'hidden lg:block'}`}>
          {nearby.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 rounded-xl bg-[var(--bg-raised)]" />
              ))}
            </div>
          ) : !list.length ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
              No shops found within {formatDistance(radiusM)}. Try widening the radius
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] lg:max-h-[calc(100vh-13.5rem)] lg:overflow-y-auto">
              {list.map((branch) => (
                <Link
                  key={branch.id}
                  to={`/branches/${branch.slug}`}
                  className="group block min-w-0 p-4 transition-colors hover:bg-[var(--bg-raised)]/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-ink)]">
                      {localizedName(locale, branch.name, branch.nameKm)}
                    </h2>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${branch.isOpenNow ? 'bg-[var(--accent)]' : 'bg-[var(--text-muted)]/40'}`}
                      />
                      {branch.isOpenNow ? t(locale, 'openNow') : t(locale, 'closed')}
                    </span>
                  </div>

                  <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                    <span className="truncate">{branch.addressLine}</span>
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="tabular font-medium text-[var(--text-primary)]">{formatDistance(branch.distanceM)}</span>
                    <div className="flex shrink-0 items-center gap-3">
                      {branch.deliveryEnabled && (
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-4 w-4" strokeWidth={1.5} />
                          Delivery
                        </span>
                      )}
                      {branch.verificationTier !== 'UNVERIFIED' && (
                        <ShieldCheck className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
                      )}
                      {branch.ratingCount > 0 && (
                        <span className="tabular inline-flex items-center gap-1 text-[var(--text-primary)]">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" strokeWidth={1.5} />
                          {branch.ratingAvg}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
