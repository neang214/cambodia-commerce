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
import type { NearbyBranch } from '../types/api';

const DEFAULT_COORDS = { lat: 11.5564, lng: 104.9282 };

export function NearbyPage() {
  const { locale } = useAuth();
  const { defaultRadiusM } = usePreferences();
  const navigate = useNavigate();
  const [coords, setCoords] = useState(DEFAULT_COORDS);
  const [radiusM, setRadiusM] = useState(defaultRadiusM);
  const [openNow, setOpenNow] = useState(false);
  const [delivery, setDelivery] = useState(false);
  const [view, setView] = useState<'map' | 'list'>('map');
  const [locating, setLocating] = useState(false);
  const [geoErr, setGeoErr] = useState('');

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
      setGeoErr('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    setGeoErr('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setGeoErr('Could not access GPS location. Enable location permission and try again.');
        setLocating(false);
      },
      { timeout: 10_000 },
    );
  };

  const onSelectBranch = useCallback((slug: string) => navigate(`/branches/${slug}`), [navigate]);
  const list = nearby.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{t(locale, 'nearby')}</h1>
          <p className="tabular mt-1 truncate text-xs text-zinc-500">
            {list.length} shops within {formatDistance(radiusM)} · {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={locating}
            onClick={locateMe}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
          >
            <Compass className="h-3.5 w-3.5" />
            {locating ? 'Locating…' : 'Use my location'}
          </button>

          <select
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            className="tabular rounded-xl border border-zinc-200/90 bg-white px-2.5 py-2 font-medium text-zinc-900"
          >
            <option value={2000}>2 km</option>
            <option value={5000}>5 km</option>
            <option value={10000}>10 km</option>
            <option value={25000}>25 km</option>
            <option value={50000}>50 km</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200/90 bg-white px-2.5 py-2 text-zinc-900">
            <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} className="accent-teal-700" />
            {t(locale, 'openNow')}
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200/90 bg-white px-2.5 py-2 text-zinc-900">
            <input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} className="accent-teal-700" />
            Delivery
          </label>

          <div className="flex rounded-md border border-zinc-200 bg-zinc-100 p-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setView('map')}
              className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1.5 font-medium ${
                view === 'map' ? 'bg-white text-zinc-900' : 'text-zinc-500'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1.5 font-medium ${
                view === 'list' ? 'bg-white text-zinc-900' : 'text-zinc-500'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      {geoErr && <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">{geoErr}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className={`min-w-0 lg:col-span-7 ${view === 'map' ? 'block' : 'hidden lg:block'}`}>
          <ShopMap center={coords} branches={list} onSelectBranch={onSelectBranch} />
        </div>

        <div className={`min-w-0 lg:col-span-5 ${view === 'list' ? 'block' : 'hidden lg:block'}`}>
          {nearby.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-md bg-zinc-200/70" />
              ))}
            </div>
          ) : !list.length ? (
            <div className="rounded-xl border border-zinc-200/90 bg-white p-8 text-center text-sm text-zinc-500">
              No shops found within {formatDistance(radiusM)}. Try widening the radius.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200/90 bg-white lg:max-h-[460px] lg:overflow-y-auto">
              {list.map((branch) => (
                <Link
                  key={branch.id}
                  to={`/branches/${branch.slug}`}
                  className="group block min-w-0 p-4 transition-colors hover:bg-zinc-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-900 group-hover:text-teal-700">
                      {localizedName(locale, branch.name, branch.nameKm)}
                    </h2>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                      <span className={`h-1.5 w-1.5 rounded-full ${branch.isOpenNow ? 'bg-teal-700' : 'bg-[zinc-300]'}`} />
                      {branch.isOpenNow ? t(locale, 'openNow') : t(locale, 'closed')}
                    </span>
                  </div>

                  <p className="mt-1 flex min-w-0 items-center gap-1 text-xs text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span className="truncate">{branch.addressLine}</span>
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="tabular font-medium text-zinc-900">{formatDistance(branch.distanceM)}</span>
                    <div className="flex shrink-0 items-center gap-3">
                      {branch.deliveryEnabled && (
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-3.5 w-3.5 text-zinc-400" />
                          Delivery
                        </span>
                      )}
                      {branch.verificationTier !== 'UNVERIFIED' && <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />}
                      {branch.ratingCount > 0 && (
                        <span className="tabular inline-flex items-center gap-1 text-zinc-900">
                          <Star className="h-3 w-3 fill-amber-400 text-teal-700" />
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
