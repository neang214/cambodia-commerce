import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { Currency, ManagedListing } from '../../types/api';

interface BulkPricePanelProps {
  branchId: string;
  listings: ManagedListing[];
  onSuccess: (msg: string) => void;
}

export function BulkPricePanel({ branchId, listings, onSuccess }: BulkPricePanelProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, { currency: Currency; price: string }>>({});
  const [error, setError] = useState('');

  const submit = useMutation({
    mutationFn: (items: { listingId: string; currency: Currency; price: number }[]) =>
      api<{ updated: number }>(`/branches/${branchId}/listings/bulk-prices`, { method: 'POST', body: { items } }),
    onSuccess: (res) => {
      setDrafts({});
      setError('');
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'listings', 'manage'] });
      onSuccess(`Updated ${res.updated} price(s) in bulk`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Bulk update failed'),
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
      >
        <FileSpreadsheet className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
        Bulk edit prices
      </button>
    );
  }

  const getDraft = (l: ManagedListing) =>
    drafts[l.id] ?? {
      currency: l.originalCurrency,
      price: l.originalCurrency === 'USD' ? String(l.priceUsd) : String(l.priceKhr),
    };

  const changedItems = listings.flatMap((l) => {
    const d = drafts[l.id];
    if (!d) return [];
    const num = Number(d.price);
    const orig = l.originalCurrency === 'USD' ? Number(l.priceUsd) : l.priceKhr;
    if (!num || num <= 0 || (d.currency === l.originalCurrency && num === orig)) return [];
    return [{ listingId: l.id, currency: d.currency, price: num }];
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!changedItems.length) {
      setError('Change at least one price before saving');
      return;
    }
    submit.mutate(changedItems);
  };

  return (
    <form onSubmit={onSubmit} className="w-full space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--text-primary)]">Bulk price editor ({changedItems.length} changed)</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          Cancel
        </button>
      </div>

      <div className="max-h-64 space-y-2 overflow-y-auto">
        {listings.slice(0, 50).map((l) => {
          const d = getDraft(l);
          return (
            <div
              key={l.id}
              className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2 text-xs"
            >
              <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]">{l.product.nameEn}</span>
              <select
                value={d.currency}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [l.id]: { ...d, currency: e.target.value as Currency } }))}
                className="h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-xs text-[var(--text-primary)]"
              >
                <option value="USD">USD</option>
                <option value="KHR">KHR</option>
              </select>
              <input
                type="number"
                step="any"
                value={d.price}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [l.id]: { ...d, price: e.target.value } }))}
                className="tabular h-8 w-24 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-xs text-[var(--text-primary)]"
              />
            </div>
          );
        })}
      </div>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submit.isPending || !changedItems.length}
          className="h-9 rounded-lg bg-[#1A73E8] px-4 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
        >
          {submit.isPending ? 'Saving…' : `Save ${changedItems.length} price(s)`}
        </button>
      </div>
    </form>
  );
}
