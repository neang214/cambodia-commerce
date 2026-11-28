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
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    });
  };

  const onSelectBranch = useCallback((slug: string) => navigate(`/branches/${slug}`), [navigate]);
  const list = nearby.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900">{t(locale, 'nearby')}</h1>
          <p className="truncate text-xs text-slate-500">
            {list.length} shops within {formatDistance(radiusM)} · {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={locateMe}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700"
          >
            <Compass className="h-4 w-4" />
            Use my location
          </button>

          <select
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700"
          >
            <option value={2000}>2 km</option>
            <option value={5000}>5 km</option>
            <option value={10000}>10 km</option>
            <option value={25000}>25 km</option>
            <option value={50000}>50 km</option>
          </select>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-slate-700">
            <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} />
            {t(locale, 'openNow')}
          </label>
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-slate-700">
            <input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} />
            Delivery
          </label>

          <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setView('map')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
                view === 'map' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
                view === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className={`min-w-0 lg:col-span-7 ${view === 'map' ? 'block' : 'hidden lg:block'}`}>
          <ShopMap center={coords} branches={list} onSelectBranch={onSelectBranch} />
        </div>

        <div className={`min-w-0 space-y-3 lg:col-span-5 ${view === 'list' ? 'block' : 'hidden lg:block'}`}>
          {nearby.isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
            ))
          ) : !list.length ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No shops found within {formatDistance(radiusM)}. Try widening the radius.
            </div>
          ) : (
            <div className="space-y-3 lg:max-h-[460px] lg:overflow-y-auto lg:pr-1">
              {list.map((branch) => (
                <Link
                  key={branch.id}
                  to={`/branches/${branch.slug}`}
                  className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-emerald-300 hover:shadow-md"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="min-w-0 flex-1 truncate font-semibold text-slate-900">
                        {localizedName(locale, branch.name, branch.nameKm)}
                      </h2>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          branch.isOpenNow ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {branch.isOpenNow ? t(locale, 'openNow') : t(locale, 'closed')}
                      </span>
                    </div>
                    <p className="flex min-w-0 items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{branch.addressLine}</span>
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-emerald-700">{formatDistance(branch.distanceM)}</span>
                    <div className="flex shrink-0 items-center gap-2.5">
                      {branch.deliveryEnabled && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Truck className="h-3.5 w-3.5" />
                          Delivery
                        </span>
                      )}
                      {branch.verificationTier !== 'UNVERIFIED' && <ShieldCheck className="h-4 w-4 text-sky-600" />}
                      {branch.ratingCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-400" />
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
