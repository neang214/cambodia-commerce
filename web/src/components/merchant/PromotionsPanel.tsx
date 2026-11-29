import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pause, Percent, Play, Plus, XCircle } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { ManagedListing } from '../../types/api';

interface PromotionRow {
  id: string;
  title: string;
  type: 'PERCENTAGE' | 'FIXED_USD' | 'FIXED_KHR' | 'BUNDLE';
  status: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'PAUSED' | 'ENDED' | 'CANCELLED';
  percentOff: string | null;
  amountOffUsd: string | null;
  amountOffKhr: number | null;
  bundlePriceUsd: string | null;
  bundlePriceKhr: number | null;
  startsAt: string;
  endsAt: string;
  items: { listingId: string; quantity?: number; freeQuantity?: number }[];
}

interface PromotionsPanelProps {
  merchantId: string;
  listings: ManagedListing[] | undefined;
  onToast: (msg: string) => void;
}

export function PromotionsPanel({ merchantId, listings, onToast }: PromotionsPanelProps) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'PERCENTAGE' | 'FIXED_USD' | 'FIXED_KHR' | 'BUNDLE'>('PERCENTAGE');
  const [value, setValue] = useState('');
  const [bundleQty, setBundleQty] = useState('2');
  const [bundleFreeQty, setBundleFreeQty] = useState('1');
  const [days, setDays] = useState('7');
  const [selectedListings, setSelectedListings] = useState<string[]>([]);
  const [error, setError] = useState('');

  const promos = useQuery({
    queryKey: ['merchants', merchantId, 'promotions'],
    queryFn: () => api<{ data: PromotionRow[] }>(`/merchants/${merchantId}/promotions`),
    enabled: Boolean(merchantId),
  });

  const createPromo = useMutation({
    mutationFn: () => {
      const amount = Number(value);
      const now = new Date();
      const end = new Date(now.getTime() + Math.max(1, Number(days)) * 86_400_000);
      return api(`/merchants/${merchantId}/promotions`, {
        method: 'POST',
        body: {
          title: title.trim(),
          type,
          ...(type === 'PERCENTAGE' ? { percentOff: amount } : {}),
          ...(type === 'FIXED_USD' ? { amountOffUsd: amount } : {}),
          ...(type === 'FIXED_KHR' ? { amountOffKhr: Math.round(amount) } : {}),
          ...(type === 'BUNDLE' && amount > 0 ? { bundlePriceUsd: amount } : {}),
          startsAt: now.toISOString(),
          endsAt: end.toISOString(),
          items: selectedListings.map((listingId) => ({
            listingId,
            quantity: type === 'BUNDLE' ? Math.max(1, Number(bundleQty) || 1) : 1,
            freeQuantity: type === 'BUNDLE' ? Math.max(0, Number(bundleFreeQty) || 0) : 0,
          })),
        },
      });
    },
    onSuccess: () => {
      setTitle('');
      setValue('');
      setSelectedListings([]);
      setShowForm(false);
      setError('');
      onToast('Promotion created (draft)');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'promotions'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create promotion'),
  });

  const transition = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'publish' | 'pause' | 'cancel' }) =>
      api(`/promotions/${id}/${action}`, { method: 'POST', body: {} }),
    onSuccess: (_data, vars) => {
      onToast(`Promotion ${vars.action}ed`);
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'promotions'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Action failed'),
  });

  const toggleListing = (id: string) => setSelectedListings((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !selectedListings.length || (type !== 'BUNDLE' && !Number(value))) {
      setError('Enter a title, discount/bundle details, and pick at least one listing.');
      return;
    }
    createPromo.mutate();
  };

  return (
    <section className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-zinc-900">
            <Percent className="h-4 w-4 text-teal-700" />
            Promotions &amp; Bundles
          </h2>
          <p className="text-xs text-zinc-500">Create percentage, fixed discounts, or Buy X Get Y bundle offers.</p>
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
          {showForm ? 'Close' : 'New promotion'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. Buy 2 Get 1 Free)"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs sm:col-span-2"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'PERCENTAGE' | 'FIXED_USD' | 'FIXED_KHR' | 'BUNDLE')}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs"
            >
              <option value="PERCENTAGE">% off</option>
              <option value="FIXED_USD">$ USD off</option>
              <option value="FIXED_KHR">៛ KHR off</option>
              <option value="BUNDLE">Bundle (Buy X Get Y)</option>
            </select>
            <input
              type="number"
              step="any"
              required={type !== 'BUNDLE'}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={
                type === 'PERCENTAGE'
                  ? 'e.g. 15'
                  : type === 'FIXED_USD'
                    ? 'e.g. 2.00'
                    : type === 'FIXED_KHR'
                      ? 'e.g. 4000'
                      : 'Bundle $ (opt.)'
              }
              className="tabular rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs"
            />
          </div>

          {type === 'BUNDLE' && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-zinc-700">
                Buy qty:
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={bundleQty}
                  onChange={(e) => setBundleQty(e.target.value)}
                  className="tabular w-16 rounded-lg border border-zinc-200 bg-white px-2 py-1"
                />
              </label>
              <label className="flex items-center gap-1.5 text-zinc-700">
                Free qty:
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={bundleFreeQty}
                  onChange={(e) => setBundleFreeQty(e.target.value)}
                  className="tabular w-16 rounded-lg border border-zinc-200 bg-white px-2 py-1"
                />
              </label>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-600">Duration (days):</span>
            <input
              type="number"
              min={1}
              max={90}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="tabular w-20 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-zinc-700">Apply to listings ({selectedListings.length} selected):</div>
            {!listings?.length ? (
              <p className="text-xs text-zinc-500">Open the Prices &amp; Stock tab first or add a listing to this branch.</p>
            ) : (
              <div className="grid max-h-36 gap-1.5 overflow-y-auto sm:grid-cols-2">
                {listings.map((l) => (
                  <label
                    key={l.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <input type="checkbox" checked={selectedListings.includes(l.id)} onChange={() => toggleListing(l.id)} />
                    <span className="truncate text-zinc-800">{l.product.nameEn}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs text-rose-600">{error}</p>}
          <button
            type="submit"
            disabled={createPromo.isPending}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {createPromo.isPending ? 'Creating…' : 'Create draft'}
          </button>
        </form>
      )}

      {error && !showForm && <p className="text-xs text-rose-600">{error}</p>}

      {!promos.data?.data.length ? (
        <p className="text-xs text-zinc-500">No promotions yet.</p>
      ) : (
        <div className="divide-y divide-zinc-100">
          {promos.data.data.map((p) => (
            <div key={p.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-zinc-900">{p.title}</span>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700">{p.status}</span>
                </div>
                <div className="tabular mt-0.5 text-xs text-zinc-500">
                  {p.type === 'BUNDLE'
                    ? `Bundle (Buy ${p.items[0]?.quantity ?? 1} + ${p.items[0]?.freeQuantity ?? 0} free)`
                    : p.percentOff
                      ? `${p.percentOff}% off`
                      : p.amountOffUsd
                        ? `$${p.amountOffUsd} off`
                        : `${p.amountOffKhr?.toLocaleString()} ៛ off`}{' '}
                  · {p.items.length} item(s) · Ends {new Date(p.endsAt).toLocaleDateString()}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {(p.status === 'DRAFT' || p.status === 'PAUSED') && (
                  <button
                    type="button"
                    onClick={() => transition.mutate({ id: p.id, action: 'publish' })}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Play className="h-3 w-3" />
                    Publish
                  </button>
                )}
                {(p.status === 'ACTIVE' || p.status === 'SCHEDULED') && (
                  <button
                    type="button"
                    onClick={() => transition.mutate({ id: p.id, action: 'pause' })}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    <Pause className="h-3 w-3" />
                    Pause
                  </button>
                )}
                {['DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED'].includes(p.status) && (
                  <button
                    type="button"
                    onClick={() => transition.mutate({ id: p.id, action: 'cancel' })}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <XCircle className="h-3 w-3" />
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
