import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Tag } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { ImagePicker } from '../ImagePicker';
import type { CategoryNode, Currency, ProductSearchResponse, StockStatus } from '../../types/api';

interface AddListingPanelProps {
  branchId: string;
  onSuccess: (msg: string) => void;
}

export function AddListingPanel({ branchId, onSuccess }: AddListingPanelProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [q, setQ] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedLabel, setSelectedLabel] = useState('');

  // New product fields
  const [nameEn, setNameEn] = useState('');
  const [nameKm, setNameKm] = useState('');
  const [sizeLabel, setSizeLabel] = useState('');
  const [barcode, setBarcode] = useState('');
  const [brandId, setBrandId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [photo, setPhoto] = useState<{ id: string; url: string } | null>(null);

  // Listing price fields
  const [currency, setCurrency] = useState<Currency>('USD');
  const [price, setPrice] = useState('');
  const [stockStatus, setStockStatus] = useState<StockStatus>('IN_STOCK');
  const [error, setError] = useState('');

  const catalog = useQuery({
    queryKey: ['merchant', 'product-picker', q],
    queryFn: () => api<ProductSearchResponse>('/products/search', { auth: false, query: { q: q || undefined, limit: 12 } }),
    enabled: open && mode === 'existing',
  });

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<{ data: CategoryNode[] }>('/categories', { auth: false }),
    enabled: open && mode === 'new',
  });

  const brands = useQuery({
    queryKey: ['brands'],
    queryFn: () => api<{ data: { id: string; name: string }[] }>('/brands', { auth: false }),
    enabled: open && mode === 'new',
    staleTime: 10 * 60_000,
  });

  const flatCategories = (categories.data?.data ?? []).flatMap((c) => [c, ...(c.children ?? [])]);
  const activeCatId = categoryId || flatCategories[0]?.id || '';

  const submit = useMutation({
    mutationFn: async () => {
      const numPrice = Number(price);
      if (!numPrice || numPrice <= 0) throw new Error('Enter a valid price');
      let productId = selectedProductId;

      if (mode === 'new') {
        if (!nameEn.trim() || !activeCatId) throw new Error('Enter a product name and category');
        const created = await api<{ id: string }>('/products', {
          method: 'POST',
          body: {
            categoryId: activeCatId,
            nameEn: nameEn.trim(),
            nameKm: nameKm.trim() || undefined,
            sizeLabel: sizeLabel.trim() || undefined,
            barcode: barcode.trim() || undefined,
            brandId: brandId || undefined,
          },
        });
        if (photo) {
          await api(`/products/${created.id}/media`, { method: 'PUT', body: { mediaIds: [photo.id] } });
        }
        productId = created.id;
      }
      if (!productId) throw new Error('Pick a product first');

      await api(`/branches/${branchId}/listings`, {
        method: 'POST',
        body: { productId, currency, price: numPrice, stockStatus },
      });
    },
    onSuccess: () => {
      setPrice('');
      setSelectedProductId('');
      setSelectedLabel('');
      setNameEn('');
      setNameKm('');
      setSizeLabel('');
      setBarcode('');
      setBrandId('');
      setPhoto(null);
      setError('');
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'listings', 'manage'] });
      onSuccess(mode === 'new' ? 'Product submitted & listed on branch' : 'Listing added to branch');
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof Error ? err.message : 'Could not add listing'),
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6]"
      >
        <Plus className="h-4 w-4" strokeWidth={1.5} />
        Add listing
      </button>
    );
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate();
  };

  return (
    <div className="w-full space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode('existing')}
            className={`rounded-md px-3 py-1 ${mode === 'existing' ? 'bg-[var(--text-primary)] text-[var(--bg-card)]' : 'text-[var(--text-muted)]'}`}
          >
            From catalog
          </button>
          <button
            type="button"
            onClick={() => setMode('new')}
            className={`rounded-md px-3 py-1 ${mode === 'new' ? 'bg-[var(--text-primary)] text-[var(--bg-card)]' : 'text-[var(--text-muted)]'}`}
          >
            New product
          </button>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          Cancel
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-3">
        {mode === 'existing' ? (
          <div className="space-y-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                strokeWidth={1.5}
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search catalog products"
                className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-9 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            {selectedLabel && <div className="text-xs font-medium text-[var(--accent-ink)]">Selected: {selectedLabel}</div>}
            <div className="grid max-h-44 gap-2 overflow-y-auto sm:grid-cols-2">
              {(catalog.data?.data ?? []).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProductId(p.id);
                    setSelectedLabel(p.nameEn);
                  }}
                  className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs transition-colors ${
                    selectedProductId === p.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:bg-[var(--bg-raised)]'
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded bg-[var(--bg-raised)]">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]">{p.nameEn}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Product name (English)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              value={nameKm}
              onChange={(e) => setNameKm(e.target.value)}
              placeholder="Product name (Khmer, optional)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              value={sizeLabel}
              onChange={(e) => setSizeLabel(e.target.value)}
              placeholder="Size / pack (500ml, 1kg)"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <input
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Barcode (8–14 digits, optional)"
              className="tabular h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <select
              aria-label="Category"
              value={activeCatId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)]"
            >
              {flatCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEn}
                </option>
              ))}
            </select>
            <select
              aria-label="Brand"
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)]"
            >
              <option value="">No brand / generic</option>
              {(brands.data?.data ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <div className="sm:col-span-2">
              <ImagePicker value={photo} onChange={setPhoto} label="Product photo (optional)" />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as Currency)}
            className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="USD">USD ($)</option>
            <option value="KHR">KHR (៛)</option>
          </select>
          <input
            type="number"
            step="any"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder={currency === 'USD' ? 'Price (4.50)' : 'Price (18000)'}
            className="tabular h-9 w-36 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
          <select
            value={stockStatus}
            onChange={(e) => setStockStatus(e.target.value as StockStatus)}
            className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="IN_STOCK">In stock</option>
            <option value="LOW_STOCK">Low stock</option>
            <option value="PREORDER">Preorder</option>
          </select>
          <button
            type="submit"
            disabled={submit.isPending}
            className="ml-auto h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
          >
            {submit.isPending ? 'Saving…' : 'Add to branch'}
          </button>
        </div>

        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </form>
    </div>
  );
}
