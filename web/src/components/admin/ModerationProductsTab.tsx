import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, GitMerge, Search, Tag, X } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { ProductDetail, ProductSearchHit } from '../../types/api';

interface ModerationProductsTabProps {
  onToast: (msg: string) => void;
}

export function ModerationProductsTab({ onToast }: ModerationProductsTabProps) {
  const queryClient = useQueryClient();
  const [sourceQuery, setSourceQuery] = useState('');
  const [targetQuery, setTargetQuery] = useState('');
  const [selectedSource, setSelectedSource] = useState<{ id: string; name: string } | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<{ id: string; name: string } | null>(null);
  const [mergeError, setMergeError] = useState('');

  const pending = useQuery({
    queryKey: ['moderation', 'products'],
    queryFn: () => api<{ data: ProductDetail[] }>('/moderation/products'),
  });

  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVE' | 'REJECT' }) =>
      api(`/moderation/products/${id}/decide`, { method: 'POST', body: { decision } }),
    onSuccess: (_data, vars) => {
      onToast(vars.decision === 'APPROVE' ? 'Product approved & live' : 'Product rejected');
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'products'] });
    },
  });

  const sourceResults = useQuery({
    queryKey: ['mod', 'merge-search-src', sourceQuery],
    queryFn: () => api<{ data: ProductSearchHit[] }>('/products', { auth: false, query: { q: sourceQuery, limit: 6 } }),
    enabled: sourceQuery.trim().length >= 2,
  });

  const targetResults = useQuery({
    queryKey: ['mod', 'merge-search-tgt', targetQuery],
    queryFn: () => api<{ data: ProductSearchHit[] }>('/products', { auth: false, query: { q: targetQuery, limit: 6 } }),
    enabled: targetQuery.trim().length >= 2,
  });

  const mergeProducts = useMutation({
    mutationFn: () =>
      api(`/moderation/products/${selectedSource!.id}/merge`, {
        method: 'POST',
        body: { targetId: selectedTarget!.id },
      }),
    onSuccess: () => {
      onToast(`Merged "${selectedSource?.name}" into "${selectedTarget?.name}"`);
      setSelectedSource(null);
      setSelectedTarget(null);
      setSourceQuery('');
      setTargetQuery('');
      setMergeError('');
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'products'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => setMergeError(err instanceof ApiError ? err.message : 'Could not merge products'),
  });

  const onMergeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSource || !selectedTarget) {
      setMergeError('Choose both a duplicate source product and the surviving target product.');
      return;
    }
    if (selectedSource.id === selectedTarget.id) {
      setMergeError('Source and target must be different products.');
      return;
    }
    setMergeError('');
    mergeProducts.mutate();
  };

  const list = pending.data?.data ?? [];

  return (
    <div className="space-y-6">
      {pending.isLoading ? (
        <div className="h-32 animate-pulse rounded-xl bg-zinc-200/70" />
      ) : !list.length ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
          No products waiting for review.
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/90 bg-white">
          {list.map((p) => {
            const img = p.media?.[0]?.media.url;
            return (
              <div key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                    {img ? (
                      <img src={img} alt={p.nameEn} className="h-full w-full object-cover" />
                    ) : (
                      <Tag className="h-4 w-4 text-zinc-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-zinc-900">{p.nameEn}</div>
                    <div className="truncate text-xs text-zinc-500">
                      {p.category.nameEn}
                      {p.brand ? ` · ${p.brand.name}` : ''}
                      {p.sizeLabel ? ` · ${p.sizeLabel}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSource({ id: p.id, name: p.nameEn });
                      setMergeError('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    title="Merge this duplicate into an active product"
                  >
                    <GitMerge className="h-3.5 w-3.5" />
                    Merge duplicate
                  </button>
                  <button
                    type="button"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ id: p.id, decision: 'APPROVE' })}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ id: p.id, decision: 'REJECT' })}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Duplicate product merge tool */}
      <form onSubmit={onMergeSubmit} className="space-y-4 rounded-xl border border-zinc-200/90 bg-white p-5">
        <div className="flex items-center gap-2">
          <GitMerge className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-zinc-900">Merge Duplicate Product</h3>
        </div>
        <p className="text-xs text-zinc-500">
          Moves branch listings, alerts, and reviews from the duplicate product into the canonical active product.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">1. Duplicate Source Product</label>
            {selectedSource ? (
              <div className="flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs">
                <span className="truncate font-semibold text-amber-900">{selectedSource.name}</span>
                <button type="button" onClick={() => setSelectedSource(null)} className="text-amber-700 hover:text-amber-900">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                  <input
                    value={sourceQuery}
                    onChange={(e) => setSourceQuery(e.target.value)}
                    placeholder="Search duplicate catalog item…"
                    className="w-full rounded-lg border border-zinc-200 py-2 pl-8 pr-3 text-xs outline-none focus:border-teal-700"
                  />
                </div>
                {sourceResults.data?.data.length ? (
                  <div className="max-h-36 divide-y divide-zinc-100 overflow-y-auto rounded-lg border border-zinc-200 bg-white">
                    {sourceResults.data.data.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedSource({ id: p.id, name: p.nameEn })}
                        className="block w-full truncate px-3 py-1.5 text-left text-xs hover:bg-zinc-50"
                      >
                        {p.nameEn}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-700">2. Surviving Target Product (Active)</label>
            {selectedTarget ? (
              <div className="flex items-center justify-between rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-xs">
                <span className="truncate font-semibold text-teal-900">{selectedTarget.name}</span>
                <button type="button" onClick={() => setSelectedTarget(null)} className="text-teal-700 hover:text-teal-900">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                  <input
                    value={targetQuery}
                    onChange={(e) => setTargetQuery(e.target.value)}
                    placeholder="Search active canonical item…"
                    className="w-full rounded-lg border border-zinc-200 py-2 pl-8 pr-3 text-xs outline-none focus:border-teal-700"
                  />
                </div>
                {targetResults.data?.data.length ? (
                  <div className="max-h-36 divide-y divide-zinc-100 overflow-y-auto rounded-lg border border-zinc-200 bg-white">
                    {targetResults.data.data.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedTarget({ id: p.id, name: p.nameEn })}
                        className="block w-full truncate px-3 py-1.5 text-left text-xs hover:bg-zinc-50"
                      >
                        {p.nameEn}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {mergeError && <p className="text-xs font-medium text-red-600">{mergeError}</p>}

        <button
          type="submit"
          disabled={!selectedSource || !selectedTarget || mergeProducts.isPending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          <GitMerge className="h-3.5 w-3.5" />
          {mergeProducts.isPending ? 'Merging…' : 'Merge into target'}
        </button>
      </form>
    </div>
  );
}
