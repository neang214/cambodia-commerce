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
      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {isAdmin && (
        <section className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-[var(--text-primary)]">Exchange rate (USD → KHR)</h2>
              <p className="tabular text-xs text-[var(--text-muted)]">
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
              placeholder="New rate (4100)"
              className="tabular h-9 w-48 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={updateFx.isPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 text-xs font-medium text-white hover:bg-[#0D5E57] disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
              Update &amp; sync prices
            </button>
          </form>
        </section>
      )}

      {isAdmin && (
        <section className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">Add category</h2>
          <form onSubmit={onCatSubmit} className="grid gap-2 sm:grid-cols-4">
            <input
              required
              value={catEn}
              onChange={(e) => setCatEn(e.target.value)}
              placeholder="Name (English)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-primary)]"
            />
            <input
              required
              value={catKm}
              onChange={(e) => setCatKm(e.target.value)}
              placeholder="Name (Khmer)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-primary)]"
            />
            <input
              required
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              placeholder="slug (skincare)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={addCategory.isPending}
              className="h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90"
            >
              Create category
            </button>
          </form>
        </section>
      )}

      <section className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
        <h2 className="text-sm font-medium text-[var(--text-primary)]">Add brand</h2>
        <form onSubmit={onBrandSubmit} className="flex flex-wrap gap-2">
          <input
            required
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Brand name (Angkor Milk)"
            className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-primary)]"
          />
          <button
            type="submit"
            disabled={addBrand.isPending}
            className="h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90"
          >
            Create brand
          </button>
        </form>
      </section>
    </div>
  );
}
