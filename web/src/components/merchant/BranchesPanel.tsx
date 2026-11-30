import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Compass, ExternalLink, Image as ImageIcon, MapPin, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { ImagePicker } from '../ImagePicker';
import { LocationPickerMap } from './LocationPickerMap';
import type { MerchantBranch } from '../../types/api';

interface Zone {
  id: string;
  nameEn: string;
  nameKm: string;
  centerLat: number | null;
  centerLng: number | null;
}

interface DayHours {
  dayOfWeek: number;
  enabled: boolean;
  open: string;
  close: string;
}

const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const defaultWeek = (): DayHours[] =>
  [1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => ({ dayOfWeek, enabled: true, open: '08:00', close: '20:00' }));

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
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
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(true);
  const [error, setError] = useState('');

  // Branch edit state
  const [editingBranch, setEditingBranch] = useState<MerchantBranch | null>(null);
  const [editName, setEditName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPhone, setEditPhone] = useState('');

  // Opening hours state
  const [hoursBranchId, setHoursBranchId] = useState<string | null>(null);
  const [week, setWeek] = useState<DayHours[]>(defaultWeek);

  // Special holiday hours state
  const [specialDate, setSpecialDate] = useState('');
  const [specialClosed, setSpecialClosed] = useState(true);
  const [specialOpen, setSpecialOpen] = useState('09:00');
  const [specialClose, setSpecialClose] = useState('17:00');
  const [specialNote, setSpecialNote] = useState('');

  // Branch photos gallery state
  const [mediaBranchId, setMediaBranchId] = useState<string | null>(null);
  const [gallery, setGallery] = useState<{ id: string; url: string }[]>([]);

  const provinces = useQuery({
    queryKey: ['zones', 'PROVINCE'],
    queryFn: () => api<{ data: Zone[] }>('/zones', { auth: false, query: { level: 'PROVINCE' } }),
    enabled: showForm,
    staleTime: 10 * 60_000,
  });

  const activeProvince = provinces.data?.data.find((p) => p.id === provinceId) ?? provinces.data?.data[0];
  const activeProvinceId = activeProvince?.id ?? '';

  const districts = useQuery({
    queryKey: ['zones', 'DISTRICT', activeProvinceId],
    queryFn: () => api<{ data: Zone[] }>('/zones', { auth: false, query: { parentId: activeProvinceId, level: 'DISTRICT' } }),
    enabled: showForm && Boolean(activeProvinceId),
    staleTime: 10 * 60_000,
  });

  const activeDistrict = districts.data?.data.find((d) => d.id === districtId) ?? districts.data?.data[0];
  const activeDistrictId = activeDistrict?.id ?? '';

  const effectiveLat = coords?.lat ?? activeDistrict?.centerLat ?? activeProvince?.centerLat ?? 11.5564;
  const effectiveLng = coords?.lng ?? activeDistrict?.centerLng ?? activeProvince?.centerLng ?? 104.9282;

  const createBranch = useMutation({
    mutationFn: async () => {
      const created = await api<MerchantBranch>(`/merchants/${merchantId}/branches`, {
        method: 'POST',
        body: {
          name: name.trim(),
          addressLine: addressLine.trim(),
          phone: phone.trim() || undefined,
          telegramHandle: telegramHandle.trim() || undefined,
          provinceId: activeProvinceId,
          districtId: activeDistrictId,
          latitude: effectiveLat,
          longitude: effectiveLng,
          deliveryEnabled,
          pickupEnabled,
        },
      });
      await api(`/branches/${created.id}/hours`, {
        method: 'PUT',
        body: { hours: [1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => ({ dayOfWeek, openMinute: 8 * 60, closeMinute: 20 * 60 })) },
      }).catch(() => {});
      return created;
    },
    onSuccess: (created) => {
      setName('');
      setAddressLine('');
      setPhone('');
      setTelegramHandle('');
      setCoords(null);
      setError('');
      setShowForm(false);
      onToast(`Created branch ${created.name} (default hours 08:00–20:00)`);
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'branches'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create branch'),
  });

  const saveBranchEdit = useMutation({
    mutationFn: () =>
      api(`/branches/${editingBranch!.id}`, {
        method: 'PATCH',
        body: {
          name: editName.trim() || undefined,
          addressLine: editAddress.trim() || undefined,
          phone: editPhone.trim() || null,
        },
      }),
    onSuccess: () => {
      setEditingBranch(null);
      setError('');
      onToast('Branch details updated');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'branches'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not update branch'),
  });

  const saveHours = useMutation({
    mutationFn: (branchId: string) =>
      api(`/branches/${branchId}/hours`, {
        method: 'PUT',
        body: {
          hours: week
            .filter((d) => d.enabled)
            .map((d) => ({ dayOfWeek: d.dayOfWeek, openMinute: toMinutes(d.open), closeMinute: toMinutes(d.close) })),
        },
      }),
    onSuccess: () => {
      setHoursBranchId(null);
      onToast('Opening hours saved');
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not save opening hours'),
  });

  const saveSpecialHours = useMutation({
    mutationFn: (branchId: string) =>
      api(`/branches/${branchId}/special-hours`, {
        method: 'PUT',
        body: {
          date: specialDate,
          isClosed: specialClosed,
          ...(specialClosed ? {} : { openMinute: toMinutes(specialOpen), closeMinute: toMinutes(specialClose) }),
          note: specialNote.trim() || null,
        },
      }),
    onSuccess: () => {
      setSpecialDate('');
      setSpecialNote('');
      setError('');
      onToast('Special holiday hours saved');
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not save special hours'),
  });

  const saveMedia = useMutation({
    mutationFn: (branchId: string) =>
      api(`/branches/${branchId}/media`, {
        method: 'PUT',
        body: { mediaIds: gallery.map((g) => g.id) },
      }),
    onSuccess: () => {
      setMediaBranchId(null);
      setGallery([]);
      setError('');
      onToast('Branch photo gallery updated');
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not save branch photos'),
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
    if (!navigator.geolocation) {
      setError('GPS is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) }),
      () => setError('Could not read GPS location. Tap the map to place your pin instead.'),
      { timeout: 10_000 },
    );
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
    <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-medium text-[var(--text-primary)]">Shop branches ({branches?.length ?? 0})</h2>
          <p className="text-xs text-[var(--text-muted)]">Add storefronts, set opening hours, upload photos, or preview public pages</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setError('');
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 text-xs font-medium text-white hover:bg-[#0D5E57]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          {showForm ? 'Close form' : 'Add branch'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Branch name (Toul Kork Store)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              required
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Street address"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <select
              aria-label="Province"
              value={activeProvinceId}
              onChange={(e) => {
                setProvinceId(e.target.value);
                setDistrictId('');
                setCoords(null);
              }}
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)]"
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
              onChange={(e) => {
                setDistrictId(e.target.value);
                setCoords(null);
              }}
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)]"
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
              placeholder="Shop phone (optional, 012345678)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              value={telegramHandle}
              onChange={(e) => setTelegramHandle(e.target.value)}
              placeholder="Telegram handle (optional)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <LocationPickerMap lat={effectiveLat} lng={effectiveLng} onChange={(lat, lng) => setCoords({ lat, lng })} />

          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular text-xs text-[var(--text-muted)]">
              Pin: {effectiveLat.toFixed(5)}, {effectiveLng.toFixed(5)}
            </span>
            <button
              type="button"
              onClick={locate}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <Compass className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
              Use GPS
            </button>
            <label className="ml-auto inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={deliveryEnabled}
                onChange={(e) => setDeliveryEnabled(e.target.checked)}
                className="accent-[#0F766E]"
              />
              Delivery
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={pickupEnabled}
                onChange={(e) => setPickupEnabled(e.target.checked)}
                className="accent-[#0F766E]"
              />
              Pickup
            </label>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          <button
            type="submit"
            disabled={createBranch.isPending}
            className="h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
          >
            {createBranch.isPending ? 'Creating…' : 'Create branch'}
          </button>
        </form>
      )}

      {error && !showForm && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {!branches?.length ? (
        <p className="text-xs text-[var(--text-muted)]">No branches yet. Add your first storefront above</p>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)]">
          {branches.map((b) => (
            <div key={b.id} className="space-y-3 py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-[var(--text-primary)]">{b.name}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        b.status === 'ACTIVE'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'bg-[var(--bg-raised)] text-[var(--text-muted)]'
                      }`}
                    >
                      {b.status}
                    </span>
                    {b.verificationTier !== 'UNVERIFIED' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-ink)]">
                        <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
                        {b.verificationTier.replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{b.addressLine}</span>
                  </p>
                </div>

                <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setHoursBranchId(hoursBranchId === b.id ? null : b.id);
                      setEditingBranch(null);
                      setMediaBranchId(null);
                      setWeek(defaultWeek());
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                  >
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Hours
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaBranchId(mediaBranchId === b.id ? null : b.id);
                      setHoursBranchId(null);
                      setEditingBranch(null);
                      setGallery([]);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Photos
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBranch(editingBranch?.id === b.id ? null : b);
                      setHoursBranchId(null);
                      setMediaBranchId(null);
                      setEditName(b.name);
                      setEditAddress(b.addressLine);
                      setEditPhone('');
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Edit
                  </button>
                  {b.status !== 'SUSPENDED' && (
                    <button
                      type="button"
                      onClick={() => updateStatus.mutate({ id: b.id, status: b.status === 'ACTIVE' ? 'TEMPORARILY_CLOSED' : 'ACTIVE' })}
                      className="h-8 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                    >
                      {b.status === 'ACTIVE' ? 'Pause' : 'Activate'}
                    </button>
                  )}
                  <Link
                    to={`/branches/${b.slug}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                  >
                    View
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                </div>
              </div>

              {editingBranch?.id === b.id && (
                <div className="space-y-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Branch name"
                      className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="Address"
                      className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="Phone (optional)"
                      className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saveBranchEdit.isPending}
                      onClick={() => saveBranchEdit.mutate()}
                      className="h-8 rounded-lg bg-[var(--text-primary)] px-3 text-xs font-medium text-[var(--bg-card)]"
                    >
                      Save details
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingBranch(null)}
                      className="h-8 rounded-lg px-2.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-card)]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {hoursBranchId === b.id && (
                <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3">
                  <div className="text-xs font-medium text-[var(--text-primary)]">Weekly opening hours (Phnom Penh time)</div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {week.map((day, idx) => (
                      <div
                        key={day.dayOfWeek}
                        className="flex items-center gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                      >
                        <label className="flex w-14 items-center gap-1.5 font-medium text-[var(--text-primary)]">
                          <input
                            type="checkbox"
                            checked={day.enabled}
                            onChange={(e) => setWeek((prev) => prev.map((d, i) => (i === idx ? { ...d, enabled: e.target.checked } : d)))}
                            className="accent-[#0F766E]"
                          />
                          {DAY_NAMES[day.dayOfWeek]}
                        </label>
                        {day.enabled ? (
                          <>
                            <input
                              type="time"
                              value={day.open}
                              onChange={(e) => setWeek((prev) => prev.map((d, i) => (i === idx ? { ...d, open: e.target.value } : d)))}
                              className="tabular rounded border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-1.5 py-0.5 text-xs text-[var(--text-primary)]"
                            />
                            <span className="text-[var(--text-muted)]">–</span>
                            <input
                              type="time"
                              value={day.close}
                              onChange={(e) => setWeek((prev) => prev.map((d, i) => (i === idx ? { ...d, close: e.target.value } : d)))}
                              className="tabular rounded border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-1.5 py-0.5 text-xs text-[var(--text-primary)]"
                            />
                          </>
                        ) : (
                          <span className="text-[var(--text-muted)]">Closed</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saveHours.isPending}
                      onClick={() => saveHours.mutate(b.id)}
                      className="h-8 rounded-lg bg-[#0F766E] px-3.5 text-xs font-medium text-white hover:bg-[#0D5E57]"
                    >
                      {saveHours.isPending ? 'Saving…' : 'Save hours'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHoursBranchId(null)}
                      className="h-8 rounded-lg px-2.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-card)]"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="border-t border-[var(--border-hairline)] pt-2.5">
                    <div className="mb-2 text-xs font-medium text-[var(--text-primary)]">Special holiday / exception hours</div>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <input
                        type="date"
                        value={specialDate}
                        onChange={(e) => setSpecialDate(e.target.value)}
                        className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                      />
                      <label className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-secondary)]">
                        <input
                          type="checkbox"
                          checked={specialClosed}
                          onChange={(e) => setSpecialClosed(e.target.checked)}
                          className="accent-[#0F766E]"
                        />
                        Closed all day
                      </label>
                      {!specialClosed && (
                        <div className="flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-xs text-[var(--text-primary)]">
                          <input
                            type="time"
                            value={specialOpen}
                            onChange={(e) => setSpecialOpen(e.target.value)}
                            className="w-20 bg-transparent text-xs"
                          />
                          <span>–</span>
                          <input
                            type="time"
                            value={specialClose}
                            onChange={(e) => setSpecialClose(e.target.value)}
                            className="w-20 bg-transparent text-xs"
                          />
                        </div>
                      )}
                      <input
                        value={specialNote}
                        onChange={(e) => setSpecialNote(e.target.value)}
                        placeholder="Note (Khmer New Year)"
                        className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!specialDate || saveSpecialHours.isPending}
                      onClick={() => saveSpecialHours.mutate(b.id)}
                      className="mt-2 h-8 rounded-lg border border-[var(--accent)] px-3 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] disabled:opacity-50"
                    >
                      {saveSpecialHours.isPending ? 'Saving…' : 'Set special date'}
                    </button>
                  </div>
                </div>
              )}

              {mediaBranchId === b.id && (
                <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Storefront photo gallery ({gallery.length}/5 — first image is cover)
                    </span>
                    <button
                      type="button"
                      onClick={() => setMediaBranchId(null)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Close
                    </button>
                  </div>
                  {gallery.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {gallery.map((img, i) => (
                        <div
                          key={img.id}
                          className="relative h-16 w-16 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)]"
                        >
                          <img src={img.url} alt="" className="h-full w-full object-cover" />
                          {i === 0 && (
                            <span className="absolute bottom-0.5 left-0.5 rounded bg-black/80 px-1 text-[10px] font-medium text-white">
                              Cover
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setGallery((prev) => prev.filter((item) => item.id !== img.id))}
                            className="absolute right-0.5 top-0.5 rounded bg-[var(--bg-card)]/90 p-0.5 text-rose-600"
                            aria-label="Remove photo"
                          >
                            <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {gallery.length < 5 && (
                    <ImagePicker
                      value={null}
                      label="Add storefront photo"
                      onChange={(m) => {
                        if (m && !gallery.some((g) => g.id === m.id)) {
                          setGallery((prev) => [...prev, m]);
                        }
                      }}
                    />
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saveMedia.isPending}
                      onClick={() => saveMedia.mutate(b.id)}
                      className="h-8 rounded-lg bg-[#0F766E] px-3.5 text-xs font-medium text-white hover:bg-[#0D5E57] disabled:opacity-50"
                    >
                      {saveMedia.isPending ? 'Saving…' : 'Save gallery'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
