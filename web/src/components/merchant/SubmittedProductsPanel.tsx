import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PackageCheck, Pencil, Tag } from 'lucide-react';
import { api, ApiError } from '../../lib/api';

interface SubmittedProduct {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string | null;
  sizeLabel: string | null;
  description: string | null;
  barcode: string | null;
  status: 'PENDING_REVIEW' | 'ACTIVE' | 'REJECTED' | 'MERGED';
  createdAt: string;
  category: { id: string; nameEn: string };
  brand?: { id: string; name: string } | null;
  media: { media: { url: string } }[];
}

interface SubmittedProductsPanelProps {
  merchantId: string;
  onToast: (msg: string) => void;
}

export function SubmittedProductsPanel({ merchantId, onToast }: SubmittedProductsPanelProps) {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameKm, setNameKm] = useState('');
  const [sizeLabel, setSizeLabel] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const products = useQuery({
    queryKey: ['merchants', merchantId, 'products'],
    queryFn: () => api<{ data: SubmittedProduct[] }>(`/merchants/${merchantId}/products`),
    enabled: Boolean(merchantId),
  });

  const saveEdit = useMutation({
    mutationFn: () =>
      api(`/products/${editingId}`, {
        method: 'PATCH',
        body: {
          nameEn: nameEn.trim(),
          nameKm: nameKm.trim() || null,
          sizeLabel: sizeLabel.trim() || null,
          description: description.trim() || null,
        },
      }),
    onSuccess: () => {
      setEditingId(null);
      setError('');
      onToast('Product submission updated');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'products'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not update product'),
  });

  const startEdit = (p: SubmittedProduct) => {
    setEditingId(p.id);
    setNameEn(p.nameEn);
    setNameKm(p.nameKm ?? '');
    setSizeLabel(p.sizeLabel ?? '');
    setDescription(p.description ?? '');
    setError('');
  };

  return (
    <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-base font-medium text-[var(--text-primary)]">
          <PackageCheck className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
          Submitted products
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          Track moderation status for new catalog products added by your team and edit items still waiting for review
        </p>
      </div>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {products.isError ? (
        <p className="text-xs text-[var(--text-muted)]">You need MANAGE_LISTINGS permission to view submitted products</p>
      ) : products.isLoading ? (
        <div className="h-32 rounded-xl bg-[var(--bg-raised)]" />
      ) : !products.data?.data.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 p-8 text-center text-sm text-[var(--text-muted)]">
          No new catalog products submitted by your team yet. Add one from the Prices &amp; Stock tab.
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)]">
          {products.data.data.map((p) => {
            const thumb = p.media?.[0]?.media.url;
            return (
              <div key={p.id} className="space-y-3 py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-raised)]">
                      {thumb ? (
                        <img src={thumb} alt={p.nameEn} className="h-full w-full object-cover" />
                      ) : (
                        <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {p.status === 'ACTIVE' ? (
                          <Link
                            to={`/products/${p.slug}`}
                            className="truncate text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]"
                          >
                            {p.nameEn}
                          </Link>
                        ) : (
                          <span className="truncate text-sm font-medium text-[var(--text-primary)]">{p.nameEn}</span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            p.status === 'ACTIVE'
                              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                              : p.status === 'REJECTED'
                                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {p.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="truncate text-xs text-[var(--text-muted)]">
                        {p.category.nameEn}
                        {p.brand ? ` · ${p.brand.name}` : ''}
                        {p.sizeLabel ? ` · ${p.sizeLabel}` : ''}
                        {p.barcode ? ` · ${p.barcode}` : ''}
                      </div>
                    </div>
                  </div>

                  {p.status === 'PENDING_REVIEW' && (
                    <button
                      type="button"
                      onClick={() => (editingId === p.id ? setEditingId(null) : startEdit(p))}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Edit pending
                    </button>
                  )}
                </div>

                {editingId === p.id && (
                  <div className="space-y-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        value={nameEn}
                        onChange={(e) => setNameEn(e.target.value)}
                        placeholder="English name"
                        className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                      />
                      <input
                        value={nameKm}
                        onChange={(e) => setNameKm(e.target.value)}
                        placeholder="Khmer name"
                        className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                      />
                      <input
                        value={sizeLabel}
                        onChange={(e) => setSizeLabel(e.target.value)}
                        placeholder="Size (500ml)"
                        className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Product description"
                      className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={!nameEn.trim() || saveEdit.isPending}
                        onClick={() => saveEdit.mutate()}
                        className="h-8 rounded-full bg-[#1A73E8] px-3.5 text-xs font-medium text-white hover:bg-[#1558D6]"
                      >
                        Save changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-8 rounded-full px-3 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-card)]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
