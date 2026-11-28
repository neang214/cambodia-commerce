import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Compass, MapPin, ShieldCheck, Star, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDistance } from '../lib/format';
import { localizedName, t } from '../lib/i18n';
import type { NearbyBranch } from '../types/api';

// Default center: Phnom Penh
const DEFAULT_COORDS = { lat: 11.5564, lng: 104.9282 };

export function NearbyPage() {
  const { locale } = useAuth();
  const [coords, setCoords] = useState(DEFAULT_COORDS);
  const [radiusM, setRadiusM] = useState(5000);
  const [openNow, setOpenNow] = useState(false);
  const [delivery, setDelivery] = useState(false);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{t(locale, 'nearby')}</h1>
          <p className="text-xs text-slate-500">
            Centered at {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={locateMe}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700"
          >
            <Compass className="h-4 w-4" />
            Use my location
          </button>

          <select
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700"
          >
            <option value={2000}>2 km</option>
            <option value={5000}>5 km</option>
            <option value={10000}>10 km</option>
            <option value={25000}>25 km</option>
          </select>

          <label className="inline-flex items-center gap-1.5 text-slate-700">
            <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} />
            {t(locale, 'openNow')}
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-700">
            <input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} />
            Delivery
          </label>
        </div>
      </div>

      {nearby.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </div>
      ) : !nearby.data?.data.length ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No shops found within {formatDistance(radiusM)}. Try widening the radius.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {nearby.data.data.map((branch) => (
            <Link
              key={branch.id}
              to={`/branches/${branch.slug}`}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:border-emerald-300 hover:shadow-md"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-slate-900">{localizedName(locale, branch.name, branch.nameKm)}</h2>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      branch.isOpenNow ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {branch.isOpenNow ? t(locale, 'openNow') : t(locale, 'closed')}
                  </span>
                </div>
                <p className="flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="line-clamp-1">{branch.addressLine}</span>
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span className="font-medium text-emerald-700">{formatDistance(branch.distanceM)}</span>
                <div className="flex items-center gap-3">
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
  );
}
