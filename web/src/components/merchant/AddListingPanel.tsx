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
  const [sizeLabel, setSizeLabel] = useState('');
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
          body: { categoryId: activeCatId, nameEn: nameEn.trim(), sizeLabel: sizeLabel.trim() || undefined },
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
      setSizeLabel('');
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
        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
      >
        <Plus className="h-3.5 w-3.5" />
        Add listing
      </button>
    );
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate();
  };

  return (
    <div className="w-full space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg border border-zinc-200 bg-white p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode('existing')}
            className={`rounded-md px-3 py-1 ${mode === 'existing' ? 'bg-zinc-900 text-white' : 'text-zinc-600'}`}
          >
            From catalog
          </button>
          <button
            type="button"
            onClick={() => setMode('new')}
            className={`rounded-md px-3 py-1 ${mode === 'new' ? 'bg-zinc-900 text-white' : 'text-zinc-600'}`}
          >
            New product
          </button>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
          Cancel
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-3">
        {mode === 'existing' ? (
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search catalog products…"
                className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-8 pr-3 text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>
            {selectedLabel && <div className="text-xs font-medium text-teal-700">Selected: {selectedLabel}</div>}
            <div className="grid max-h-44 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {(catalog.data?.data ?? []).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProductId(p.id);
                    setSelectedLabel(p.nameEn);
                  }}
                  className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs transition ${
                    selectedProductId === p.id ? 'border-teal-600 bg-teal-50/70' : 'border-zinc-200 bg-white hover:border-zinc-300'
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded bg-zinc-100">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Tag className="h-3.5 w-3.5 text-zinc-400" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-zinc-800">{p.nameEn}</span>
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
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
            />
            <input
              value={sizeLabel}
              onChange={(e) => setSizeLabel(e.target.value)}
              placeholder="Size / pack (e.g. 500ml, 1kg)"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
            />
            <select
              aria-label="Category"
              value={activeCatId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800"
            >
              {flatCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEn}
                </option>
              ))}
            </select>
            <ImagePicker value={photo} onChange={setPhoto} label="Product photo (optional)" />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200/80 pt-3">
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as Currency)}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium"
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
            placeholder={currency === 'USD' ? 'Price (e.g. 4.50)' : 'Price (e.g. 18000)'}
            className="tabular w-36 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          />
          <select
            value={stockStatus}
            onChange={(e) => setStockStatus(e.target.value as StockStatus)}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium"
          >
            <option value="IN_STOCK">In stock</option>
            <option value="LOW_STOCK">Low stock</option>
            <option value="PREORDER">Preorder</option>
          </select>
          <button
            type="submit"
            disabled={submit.isPending}
            className="ml-auto rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {submit.isPending ? 'Saving…' : 'Add to branch'}
          </button>
        </div>

        {error && <p className="text-xs text-rose-600">{error}</p>}
      </form>
    </div>
  );
}
