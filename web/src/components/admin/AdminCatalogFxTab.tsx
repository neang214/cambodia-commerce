import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { ExchangeRate } from '../../types/api';

interface AdminCatalogFxTabProps {
  isAdmin: boolean;
  onToast: (msg: string) => void;
}

export function AdminCatalogFxTab({ isAdmin, onToast }: AdminCatalogFxTabProps) {
  const queryClient = useQueryClient();
  const [rateInput, setRateInput] = useState('');
  const [catEn, setCatEn] = useState('');
  const [catKm, setCatKm] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [brandName, setBrandName] = useState('');
  const [error, setError] = useState('');

  const fx = useQuery({
    queryKey: ['exchange-rate', 'current'],
    queryFn: () => api<ExchangeRate>('/exchange-rates/current', { auth: false }),
  });

  const updateFx = useMutation({
    mutationFn: () =>
      api<{ updatedListings: number }>('/admin/exchange-rates', {
        method: 'POST',
        body: { khrPerUsd: Number(rateInput) },
      }),
    onSuccess: (res) => {
      setRateInput('');
      setError('');
      onToast(`FX rate updated (${res.updatedListings} listings re-synced)`);
      void queryClient.invalidateQueries({ queryKey: ['exchange-rate'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not update rate'),
  });

  const addCategory = useMutation({
    mutationFn: () =>
      api('/admin/categories', {
        method: 'POST',
        body: { nameEn: catEn.trim(), nameKm: catKm.trim(), slug: catSlug.trim().toLowerCase() },
      }),
    onSuccess: () => {
      setCatEn('');
      setCatKm('');
      setCatSlug('');
      setError('');
      onToast('Category created');
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create category'),
  });

  const addBrand = useMutation({
    mutationFn: () => api('/moderation/brands', { method: 'POST', body: { name: brandName.trim(), isVerified: true } }),
    onSuccess: () => {
      setBrandName('');
      setError('');
      onToast('Brand created');
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create brand'),
  });

  const onFxSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!Number(rateInput)) return;
    updateFx.mutate();
  };

  const onCatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!catEn.trim() || !catKm.trim() || !catSlug.trim()) return;
    addCategory.mutate();
  };

  const onBrandSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;
    addBrand.mutate();
  };

  return (
    <div className="space-y-5">
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">{error}</div>}

      {isAdmin && (
        <section className="space-y-3 rounded-xl border border-zinc-200/90 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Exchange Rate (USD → KHR)</h2>
              <p className="tabular text-xs text-zinc-500">
                Current: {fx.data ? `1 USD = ${Math.round(Number(fx.data.khrPerUsd)).toLocaleString()} ៛ (${fx.data.source})` : 'Not set'}
              </p>
            </div>
          </div>
          <form onSubmit={onFxSubmit} className="flex flex-wrap gap-2">
            <input
              type="number"
              step="0.01"
              min={3000}
              max={6000}
              required
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              placeholder="New rate (e.g. 4100)"
              className="tabular w-48 rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={updateFx.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Update &amp; sync prices
            </button>
          </form>
        </section>
      )}

      {isAdmin && (
        <section className="space-y-3 rounded-xl border border-zinc-200/90 bg-white p-5">
          <h2 className="text-sm font-semibold text-zinc-900">Add Category</h2>
          <form onSubmit={onCatSubmit} className="grid gap-2 sm:grid-cols-4">
            <input
              required
              value={catEn}
              onChange={(e) => setCatEn(e.target.value)}
              placeholder="Name (English)"
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs"
            />
            <input
              required
              value={catKm}
              onChange={(e) => setCatKm(e.target.value)}
              placeholder="Name (Khmer)"
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs"
            />
            <input
              required
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              placeholder="slug (e.g. skincare)"
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={addCategory.isPending}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Create category
            </button>
          </form>
        </section>
      )}

      <section className="space-y-3 rounded-xl border border-zinc-200/90 bg-white p-5">
        <h2 className="text-sm font-semibold text-zinc-900">Add Brand</h2>
        <form onSubmit={onBrandSubmit} className="flex flex-wrap gap-2">
          <input
            required
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Brand name (e.g. Angkor Milk)"
            className="min-w-0 flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={addBrand.isPending}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            Create brand
          </button>
        </form>
      </section>
    </div>
  );
}
