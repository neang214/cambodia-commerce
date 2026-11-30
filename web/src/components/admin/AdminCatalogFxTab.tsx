import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { CategoryNode, ExchangeRate } from '../../types/api';

interface CategoryAttributeRow {
  id: string;
  key: string;
  labelEn: string;
  labelKm: string | null;
  dataType: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'SELECT' | 'MULTI_SELECT' | 'DATE';
  options: string[] | null;
  isFilterable: boolean;
  isComparable: boolean;
}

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
  const [parentId, setParentId] = useState('');
  const [brandName, setBrandName] = useState('');

  // Category edit + attribute editor state
  const [selectedCatId, setSelectedCatId] = useState('');
  const [editCatEn, setEditCatEn] = useState('');
  const [editCatKm, setEditCatKm] = useState('');
  const [editCatAuthCheck, setEditCatAuthCheck] = useState(false);

  const [attrKey, setAttrKey] = useState('');
  const [attrLabelEn, setAttrLabelEn] = useState('');
  const [attrType, setAttrType] = useState<CategoryAttributeRow['dataType']>('TEXT');
  const [attrOptions, setAttrOptions] = useState('');
  const [attrFilterable, setAttrFilterable] = useState(true);
  const [attrComparable, setAttrComparable] = useState(true);
  const [error, setError] = useState('');

  const fx = useQuery({
    queryKey: ['exchange-rate', 'current'],
    queryFn: () => api<ExchangeRate>('/exchange-rates/current', { auth: false }),
  });

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<{ data: CategoryNode[] }>('/categories', { auth: false }),
  });

  const flatCategories = (categories.data?.data ?? []).flatMap((c) => [c, ...(c.children ?? [])]);
  const managedCat = flatCategories.find((c) => c.id === selectedCatId) ?? flatCategories[0];
  const managedCatId = managedCat?.id ?? '';

  const catAttributes = useQuery({
    queryKey: ['category', managedCatId, 'attributes'],
    queryFn: () => api<{ data: CategoryAttributeRow[] }>(`/categories/${managedCatId}/attributes`, { auth: false }),
    enabled: Boolean(isAdmin && managedCatId),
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
        body: {
          nameEn: catEn.trim(),
          nameKm: catKm.trim(),
          slug: catSlug.trim().toLowerCase(),
          ...(parentId ? { parentId } : {}),
        },
      }),
    onSuccess: () => {
      setCatEn('');
      setCatKm('');
      setCatSlug('');
      setParentId('');
      setError('');
      onToast('Category created');
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create category'),
  });

  const patchCategory = useMutation({
    mutationFn: () =>
      api(`/admin/categories/${managedCatId}`, {
        method: 'PATCH',
        body: {
          ...(editCatEn.trim() ? { nameEn: editCatEn.trim() } : {}),
          ...(editCatKm.trim() ? { nameKm: editCatKm.trim() } : {}),
          requiresAuthenticityCheck: editCatAuthCheck,
        },
      }),
    onSuccess: () => {
      setEditCatEn('');
      setEditCatKm('');
      setError('');
      onToast('Category updated');
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not update category'),
  });

  const upsertAttribute = useMutation({
    mutationFn: () => {
      const options = attrType.endsWith('SELECT')
        ? attrOptions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
      return api(`/admin/categories/${managedCatId}/attributes`, {
        method: 'PUT',
        body: {
          key: attrKey.trim(),
          labelEn: attrLabelEn.trim(),
          dataType: attrType,
          ...(options?.length ? { options } : {}),
          isFilterable: attrFilterable,
          isComparable: attrComparable,
        },
      });
    },
    onSuccess: () => {
      setAttrKey('');
      setAttrLabelEn('');
      setAttrOptions('');
      setError('');
      onToast('Attribute saved');
      void queryClient.invalidateQueries({ queryKey: ['category', managedCatId, 'attributes'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not save attribute'),
  });

  const deleteAttribute = useMutation({
    mutationFn: (attributeId: string) => api(`/admin/attributes/${attributeId}`, { method: 'DELETE' }),
    onSuccess: () => {
      onToast('Attribute deleted');
      void queryClient.invalidateQueries({ queryKey: ['category', managedCatId, 'attributes'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not delete attribute'),
  });

  const addBrand = useMutation({
    mutationFn: () => api('/moderation/brands', { method: 'POST', body: { name: brandName.trim(), isVerified: true } }),
    onSuccess: () => {
      setBrandName('');
      setError('');
      onToast('Brand created');
      void queryClient.invalidateQueries({ queryKey: ['brands'] });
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
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1A73E8] px-4 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
              Update &amp; sync prices
            </button>
          </form>
        </section>
      )}

      {isAdmin && (
        <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
          <h2 className="text-sm font-medium text-[var(--text-primary)]">Add category or subcategory</h2>
          <form onSubmit={onCatSubmit} className="grid gap-2 sm:grid-cols-5">
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              aria-label="Parent category"
              className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-primary)]"
            >
              <option value="">Root category</option>
              {(categories.data?.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  Under: {c.nameEn}
                </option>
              ))}
            </select>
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

          {managedCat && (
            <div className="space-y-4 border-t border-[var(--border-hairline)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-medium text-[var(--text-secondary)]">Edit category &amp; filter attributes</h3>
                <select
                  value={managedCatId}
                  onChange={(e) => {
                    setSelectedCatId(e.target.value);
                    const picked = flatCategories.find((c) => c.id === e.target.value);
                    setEditCatEn(picked?.nameEn ?? '');
                    setEditCatKm(picked?.nameKm ?? '');
                  }}
                  aria-label="Category to configure"
                  className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  {flatCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parentId ? `↳ ${c.nameEn}` : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-2 sm:grid-cols-4">
                <input
                  value={editCatEn}
                  onChange={(e) => setEditCatEn(e.target.value)}
                  placeholder={`Rename EN (${managedCat.nameEn})`}
                  className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 text-xs text-[var(--text-primary)]"
                />
                <input
                  value={editCatKm}
                  onChange={(e) => setEditCatKm(e.target.value)}
                  placeholder={`Rename KM (${managedCat.nameKm})`}
                  className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 text-xs text-[var(--text-primary)]"
                />
                <label className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 text-xs text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={editCatAuthCheck}
                    onChange={(e) => setEditCatAuthCheck(e.target.checked)}
                    className="accent-[#1A73E8]"
                  />
                  Authenticity check
                </label>
                <button
                  type="button"
                  disabled={patchCategory.isPending}
                  onClick={() => patchCategory.mutate()}
                  className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                >
                  Save category
                </button>
              </div>

              <div className="space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-3">
                <div className="text-xs font-medium text-[var(--text-primary)]">Attributes ({catAttributes.data?.data.length ?? 0})</div>
                {!!catAttributes.data?.data.length && (
                  <ul className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)]">
                    {catAttributes.data.data.map((attr) => (
                      <li key={attr.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-medium text-[var(--text-primary)]">{attr.labelEn}</span>{' '}
                          <span className="text-[var(--text-muted)]">
                            ({attr.key} · {attr.dataType})
                          </span>
                          {attr.options?.length ? (
                            <div className="truncate text-[11px] text-[var(--text-muted)]">Options: {attr.options.join(', ')}</div>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteAttribute.mutate(attr.id)}
                          aria-label={`Delete ${attr.key}`}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid gap-2 sm:grid-cols-4">
                  <input
                    value={attrKey}
                    onChange={(e) => setAttrKey(e.target.value)}
                    placeholder="key (ramGb)"
                    className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                  <input
                    value={attrLabelEn}
                    onChange={(e) => setAttrLabelEn(e.target.value)}
                    placeholder="Label (RAM Size)"
                    className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                  <select
                    value={attrType}
                    onChange={(e) => setAttrType(e.target.value as CategoryAttributeRow['dataType'])}
                    className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="TEXT">Text</option>
                    <option value="NUMBER">Number</option>
                    <option value="BOOLEAN">Yes / No</option>
                    <option value="SELECT">Select</option>
                    <option value="MULTI_SELECT">Multi-select</option>
                    <option value="DATE">Date</option>
                  </select>
                  <button
                    type="button"
                    disabled={!attrKey.trim() || !attrLabelEn.trim() || upsertAttribute.isPending}
                    onClick={() => upsertAttribute.mutate()}
                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Save attribute
                  </button>
                </div>

                {attrType.endsWith('SELECT') && (
                  <input
                    value={attrOptions}
                    onChange={(e) => setAttrOptions(e.target.value)}
                    placeholder="Comma-separated options (8GB, 16GB, 32GB)"
                    className="h-8 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                  />
                )}

                <div className="flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={attrFilterable}
                      onChange={(e) => setAttrFilterable(e.target.checked)}
                      className="accent-[#1A73E8]"
                    />
                    Filterable in search
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={attrComparable}
                      onChange={(e) => setAttrComparable(e.target.checked)}
                      className="accent-[#1A73E8]"
                    />
                    Comparable
                  </label>
                </div>
              </div>
            </div>
          )}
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
