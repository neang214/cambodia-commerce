import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pause, Pencil, Percent, Play, Plus, XCircle } from 'lucide-react';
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
  const [editingId, setEditingId] = useState<string | null>(null);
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

  const savePromo = useMutation({
    mutationFn: () => {
      const amount = Number(value);
      const now = new Date();
      const end = new Date(now.getTime() + Math.max(1, Number(days)) * 86_400_000);
      const body = {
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
      };
      return editingId
        ? api(`/promotions/${editingId}`, { method: 'PUT', body })
        : api(`/merchants/${merchantId}/promotions`, { method: 'POST', body });
    },
    onSuccess: () => {
      const wasEdit = Boolean(editingId);
      setEditingId(null);
      setTitle('');
      setValue('');
      setSelectedListings([]);
      setShowForm(false);
      setError('');
      onToast(wasEdit ? 'Promotion updated' : 'Promotion created (draft)');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'promotions'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not save promotion'),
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
      setError('Enter a title, discount/bundle details, and pick at least one listing');
      return;
    }
    savePromo.mutate();
  };

  const startEdit = (p: PromotionRow) => {
    setEditingId(p.id);
    setTitle(p.title);
    setType(p.type);
    setValue(p.percentOff ?? p.amountOffUsd ?? (p.amountOffKhr != null ? String(p.amountOffKhr) : (p.bundlePriceUsd ?? '')));
    setBundleQty(String(p.items[0]?.quantity ?? 2));
    setBundleFreeQty(String(p.items[0]?.freeQuantity ?? 1));
    setSelectedListings(p.items.map((i) => i.listingId));
    const diffDays = Math.max(1, Math.round((new Date(p.endsAt).getTime() - new Date(p.startsAt).getTime()) / 86_400_000));
    setDays(String(diffDays));
    setError('');
    setShowForm(true);
  };

  return (
    <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-medium text-[var(--text-primary)]">
            <Percent className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
            Promotions &amp; bundles
          </h2>
          <p className="text-xs text-[var(--text-muted)]">Create percentage, fixed discounts, or Buy X Get Y bundle offers</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setEditingId(null);
            setError('');
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1A73E8] px-3.5 text-xs font-medium text-white hover:bg-[#1558D6]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          {showForm ? 'Close' : 'New promotion'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (Buy 2 Get 1 Free)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] sm:col-span-2"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'PERCENTAGE' | 'FIXED_USD' | 'FIXED_KHR' | 'BUNDLE')}
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)]"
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
              placeholder={type === 'PERCENTAGE' ? '15' : type === 'FIXED_USD' ? '2.00' : type === 'FIXED_KHR' ? '4000' : 'Bundle $ (opt.)'}
              className="tabular h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)]"
            />
          </div>

          {type === 'BUNDLE' && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                Buy qty:
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={bundleQty}
                  onChange={(e) => setBundleQty(e.target.value)}
                  className="tabular h-8 w-16 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[var(--text-primary)]"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                Free qty:
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={bundleFreeQty}
                  onChange={(e) => setBundleFreeQty(e.target.value)}
                  className="tabular h-8 w-16 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-[var(--text-primary)]"
                />
              </label>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--text-secondary)]">Duration (days):</span>
            <input
              type="number"
              min={1}
              max={90}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="tabular h-8 w-20 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--text-secondary)]">Apply to listings ({selectedListings.length} selected):</div>
            {!listings?.length ? (
              <p className="text-xs text-[var(--text-muted)]">Open the Prices &amp; Stock tab first or add a listing to this branch</p>
            ) : (
              <div className="grid max-h-36 gap-1.5 overflow-y-auto sm:grid-cols-2">
                {listings.map((l) => (
                  <label
                    key={l.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={selectedListings.includes(l.id)}
                      onChange={() => toggleListing(l.id)}
                      className="accent-[#1A73E8]"
                    />
                    <span className="truncate text-[var(--text-primary)]">{l.product.nameEn}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          <button
            type="submit"
            disabled={savePromo.isPending}
            className="h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
          >
            {savePromo.isPending ? 'Saving…' : editingId ? 'Save changes' : 'Create draft'}
          </button>
        </form>
      )}

      {error && !showForm && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {!promos.data?.data.length ? (
        <p className="text-xs text-[var(--text-muted)]">No promotions yet</p>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)]">
          {promos.data.data.map((p) => (
            <div key={p.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-medium text-[var(--text-primary)]">{p.title}</span>
                  <span className="rounded-md bg-[var(--bg-raised)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                    {p.status}
                  </span>
                </div>
                <div className="tabular mt-0.5 text-xs text-[var(--text-muted)]">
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

              <div className="flex shrink-0 items-center gap-2">
                {(p.status === 'DRAFT' || p.status === 'PAUSED') && (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => transition.mutate({ id: p.id, action: 'publish' })}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1A73E8] px-2.5 text-xs font-medium text-white hover:bg-[#1558D6]"
                    >
                      <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Publish
                    </button>
                  </>
                )}
                {(p.status === 'ACTIVE' || p.status === 'SCHEDULED') && (
                  <button
                    type="button"
                    onClick={() => transition.mutate({ id: p.id, action: 'pause' })}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                  >
                    <Pause className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Pause
                  </button>
                )}
                {['DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED'].includes(p.status) && (
                  <button
                    type="button"
                    onClick={() => transition.mutate({ id: p.id, action: 'cancel' })}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                  >
                    <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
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
