import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Compass, Globe, LogOut, MapPin, Sliders, Trash2, User as UserIcon } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { formatDistance } from '../lib/format';
import { ImagePicker } from '../components/ImagePicker';
import type { Currency, Locale, NotificationItem, SavedLocation, StockAlertItem } from '../types/api';

export function SettingsPage() {
  const { user, loading, locale, currency, setLocale, setCurrency, logout, refreshUser } = useAuth();
  const { density, showSecondaryCurrency, defaultRadiusM, setDensity, setShowSecondaryCurrency, setDefaultRadiusM } =
    usePreferences();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [avatar, setAvatar] = useState<{ id: string; url: string } | null>(null);
  const [profileMsg, setProfileMsg] = useState('');

  const [locLabel, setLocLabel] = useState('');
  const [locError, setLocError] = useState('');

  const locations = useQuery({
    queryKey: ['me', 'locations'],
    queryFn: () => api<{ data: SavedLocation[] }>('/me/locations'),
    enabled: Boolean(user),
  });

  const alerts = useQuery({
    queryKey: ['me', 'alerts'],
    queryFn: () => api<{ data: StockAlertItem[] }>('/me/alerts', { query: { limit: 50 } }),
    enabled: Boolean(user),
  });

  const notifications = useQuery({
    queryKey: ['me', 'notifications'],
    queryFn: () => api<{ data: NotificationItem[]; unreadCount: number }>('/me/notifications', { query: { limit: 20 } }),
    enabled: Boolean(user),
  });

  const saveProfile = useMutation({
    mutationFn: () =>
      api('/me', {
        method: 'PATCH',
        body: {
          displayName: displayName.trim() || undefined,
          avatarMediaId: avatar ? avatar.id : undefined,
        },
      }),
    onSuccess: async () => {
      await refreshUser();
      setAvatar(null);
      setProfileMsg('Profile saved');
      setTimeout(() => setProfileMsg(''), 2500);
    },
  });

  const addLocation = useMutation({
    mutationFn: (coords: { label: string; latitude: number; longitude: number }) =>
      api('/me/locations', { method: 'POST', body: { ...coords, isDefault: true } }),
    onSuccess: () => {
      setLocLabel('');
      setLocError('');
      queryClient.invalidateQueries({ queryKey: ['me', 'locations'] });
    },
    onError: (err) => setLocError(err instanceof ApiError ? err.message : 'Could not save location'),
  });

  const deleteLocation = useMutation({
    mutationFn: (id: string) => api(`/me/locations/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'locations'] }),
  });

  const deleteAlert = useMutation({
    mutationFn: (id: string) => api(`/me/alerts/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'alerts'] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => api('/me/notifications/read', { method: 'POST', body: {} }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'notifications'] });
      queryClient.invalidateQueries({ queryKey: ['me', 'notifications', 'badge'] });
    },
  });

  const saveCurrentLocation = (e: FormEvent) => {
    e.preventDefault();
    if (!locLabel.trim()) return;
    setLocError('');
    if (!navigator.geolocation) {
      setLocError('GPS is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => addLocation.mutate({ label: locLabel.trim(), latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => setLocError('Location permission denied. Enable location access in your browser and try again.'),
      { timeout: 10_000 },
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings &amp; Account</h1>
        <p className="text-sm text-slate-500">Control display preferences, currency, language, saved places, and price alerts.</p>
      </div>

      {/* Display & Regional Controls */}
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
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
              {(['EN', 'KM', 'ZH'] as Locale[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={`flex-1 rounded-lg py-1.5 transition ${
                    locale === l ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {l === 'EN' ? 'English' : l === 'KM' ? 'ខ្មែរ' : '中文'}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0 space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Primary Currency</label>
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
              {(['USD', 'KHR'] as Currency[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`flex-1 rounded-lg py-1.5 transition ${
                    currency === c ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {c === 'USD' ? 'USD ($)' : 'KHR (៛)'}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0 space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Card Density</label>
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
              {(['comfortable', 'compact'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDensity(d)}
                  className={`flex-1 rounded-lg py-1.5 capitalize transition ${
                    density === d ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0 space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Default Nearby Radius</label>
            <select
              value={defaultRadiusM}
              onChange={(e) => setDefaultRadiusM(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800"
            >
              {[2000, 5000, 10000, 25000].map((m) => (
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

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
      ) : !user ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <UserIcon className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-600">Sign in to manage your profile, saved locations, price alerts, and notifications.</p>
          <Link to="/auth" className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
            Sign in or Register
          </Link>
        </section>
      ) : (
        <>
          {/* Profile */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                <UserIcon className="h-4 w-4 text-emerald-600" />
                Account Profile
              </h2>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">Display name</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <div className="text-xs text-slate-500">
                  Phone: <span className="font-medium text-slate-700">{user.phone ?? '—'}</span> · Role:{' '}
                  <span className="font-medium text-slate-700">{user.role}</span>
                </div>
              </div>
              <ImagePicker value={avatar} onChange={setAvatar} label="Avatar (upload or paste link)" />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={saveProfile.isPending}
                onClick={() => saveProfile.mutate()}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saveProfile.isPending ? 'Saving…' : 'Save profile'}
              </button>
              {profileMsg && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <Check className="h-3.5 w-3.5" />
                  {profileMsg}
                </span>
              )}
            </div>
          </section>

          {/* Saved Locations */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
              <MapPin className="h-4 w-4 text-emerald-600" />
              Saved Places
            </h2>

            <form onSubmit={saveCurrentLocation} className="flex gap-2">
              <input
                value={locLabel}
                onChange={(e) => setLocLabel(e.target.value)}
                placeholder="Label (e.g. Home, Office)"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={addLocation.isPending}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Compass className="h-3.5 w-3.5" />
                Save GPS
              </button>
            </form>
            {locError && <p className="text-xs text-rose-600">{locError}</p>}

            {!locations.data?.data.length ? (
              <p className="text-xs text-slate-500">No saved places yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {locations.data.data.map((loc) => (
                  <li key={loc.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">
                        {loc.label} {loc.isDefault && <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">Default</span>}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteLocation.mutate(loc.id)}
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete location"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Price & Restock Alerts */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
              <Bell className="h-4 w-4 text-emerald-600" />
              Price &amp; Stock Alerts ({alerts.data?.data.length ?? 0})
            </h2>
            {!alerts.data?.data.length ? (
              <p className="text-xs text-slate-500">No active alerts. Open any product page to watch for price drops.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {alerts.data.data.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <Link to={`/products/${a.product.slug}`} className="block truncate font-medium text-slate-900 hover:text-emerald-700">
                        {a.product.nameEn}
                      </Link>
                      <div className="truncate text-xs text-slate-500">
                        {a.type.replace('_', ' ')} · {a.status}
                        {a.targetPriceUsd ? ` · Target $${a.targetPriceUsd}` : a.targetPriceKhr ? ` · Target ${a.targetPriceKhr.toLocaleString()} ៛` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAlert.mutate(a.id)}
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete alert"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Notifications */}
          <section id="notifications" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                <Bell className="h-4 w-4 text-emerald-600" />
                Notifications
              </h2>
              {(notifications.data?.unreadCount ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => markAllRead.mutate()}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            {!notifications.data?.data.length ? (
              <p className="text-xs text-slate-500">You're all caught up.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.data.data.map((n) => (
                  <li key={n.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">{n.title}</span>
                      {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" />}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{n.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
