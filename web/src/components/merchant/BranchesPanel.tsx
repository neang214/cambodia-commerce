import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Compass, ExternalLink, MapPin, Plus, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { MerchantBranch } from '../../types/api';

interface Zone {
  id: string;
  nameEn: string;
  nameKm: string;
}

interface BranchesPanelProps {
  merchantId: string;
  branches: MerchantBranch[] | undefined;
  onToast: (msg: string) => void;
}

export function BranchesPanel({ merchantId, branches, onToast }: BranchesPanelProps) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [phone, setPhone] = useState('');
  const [telegramHandle, setTelegramHandle] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [latitude, setLatitude] = useState('11.5564');
  const [longitude, setLongitude] = useState('104.9282');
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(true);
  const [error, setError] = useState('');

  const provinces = useQuery({
    queryKey: ['zones', 'PROVINCE'],
    queryFn: () => api<{ data: Zone[] }>('/zones', { auth: false, query: { level: 'PROVINCE' } }),
    enabled: showForm,
    staleTime: 10 * 60_000,
  });

  const activeProvinceId = provinceId || provinces.data?.data[0]?.id || '';

  const districts = useQuery({
    queryKey: ['zones', 'DISTRICT', activeProvinceId],
    queryFn: () => api<{ data: Zone[] }>('/zones', { auth: false, query: { parentId: activeProvinceId, level: 'DISTRICT' } }),
    enabled: showForm && Boolean(activeProvinceId),
    staleTime: 10 * 60_000,
  });

  const activeDistrictId =
    districtId && districts.data?.data.some((d) => d.id === districtId) ? districtId : districts.data?.data[0]?.id || '';

  const createBranch = useMutation({
    mutationFn: () =>
      api<MerchantBranch>(`/merchants/${merchantId}/branches`, {
        method: 'POST',
        body: {
          name: name.trim(),
          addressLine: addressLine.trim(),
          phone: phone.trim() || undefined,
          telegramHandle: telegramHandle.trim() || undefined,
          provinceId: activeProvinceId,
          districtId: activeDistrictId,
          latitude: Number(latitude),
          longitude: Number(longitude),
          deliveryEnabled,
          pickupEnabled,
        },
      }),
    onSuccess: (created) => {
      setName('');
      setAddressLine('');
      setPhone('');
      setTelegramHandle('');
      setError('');
      setShowForm(false);
      onToast(`Created branch ${created.name}`);
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'branches'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create branch'),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'TEMPORARILY_CLOSED' }) =>
      api(`/branches/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => {
      onToast('Branch status updated');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'branches'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not update branch'),
  });

  const locate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(pos.coords.latitude.toFixed(6));
      setLongitude(pos.coords.longitude.toFixed(6));
    });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !addressLine.trim() || !activeProvinceId || !activeDistrictId) {
      setError('Fill in name, address, province, and district.');
      return;
    }
    createBranch.mutate();
  };

  return (
    <section className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-zinc-900">Shop Branches ({branches?.length ?? 0})</h2>
          <p className="text-xs text-zinc-500">Add physical storefronts, update status, or preview public pages.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setError('');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? 'Close form' : 'Add branch'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Branch name (e.g. Toul Kork Store)"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <input
              required
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Street address"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <select
              aria-label="Province"
              value={activeProvinceId}
              onChange={(e) => setProvinceId(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800"
            >
              {(provinces.data?.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameEn}
                </option>
              ))}
            </select>
            <select
              aria-label="District"
              value={activeDistrictId}
              onChange={(e) => setDistrictId(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800"
            >
              {(districts.data?.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameEn}
                </option>
              ))}
            </select>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Shop phone (optional, e.g. 012345678)"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <input
              value={telegramHandle}
              onChange={(e) => setTelegramHandle(e.target.value)}
              placeholder="Telegram handle (optional, e.g. myshop)"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              step="any"
              required
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="Latitude"
              className="tabular w-32 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="number"
              step="any"
              required
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="Longitude"
              className="tabular w-32 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={locate}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <Compass className="h-3.5 w-3.5 text-teal-700" />
              Use GPS
            </button>
            <label className="ml-auto inline-flex items-center gap-1.5 text-xs text-zinc-700">
              <input type="checkbox" checked={deliveryEnabled} onChange={(e) => setDeliveryEnabled(e.target.checked)} />
              Delivery
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-zinc-700">
              <input type="checkbox" checked={pickupEnabled} onChange={(e) => setPickupEnabled(e.target.checked)} />
              Pickup
            </label>
          </div>

          {error && <p className="text-xs text-rose-600">{error}</p>}
          <button
            type="submit"
            disabled={createBranch.isPending}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {createBranch.isPending ? 'Creating…' : 'Create branch'}
          </button>
        </form>
      )}

      {!branches?.length ? (
        <p className="text-xs text-zinc-500">No branches yet. Add your first storefront above.</p>
      ) : (
        <div className="divide-y divide-zinc-100">
          {branches.map((b) => (
            <div key={b.id} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-zinc-900">{b.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      b.status === 'ACTIVE' ? 'bg-teal-50 text-teal-700' : 'bg-zinc-100 text-zinc-600'
                    }`}
                  >
                    {b.status}
                  </span>
                  {b.verificationTier !== 'UNVERIFIED' && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-teal-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {b.verificationTier.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{b.addressLine}</span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {b.status !== 'SUSPENDED' && (
                  <button
                    type="button"
                    onClick={() => updateStatus.mutate({ id: b.id, status: b.status === 'ACTIVE' ? 'TEMPORARILY_CLOSED' : 'ACTIVE' })}
                    className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    {b.status === 'ACTIVE' ? 'Pause' : 'Activate'}
                  </button>
                )}
                <Link
                  to={`/branches/${b.slug}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  View
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
