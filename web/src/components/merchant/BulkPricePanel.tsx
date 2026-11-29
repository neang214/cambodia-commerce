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
        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-teal-700" />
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
      setError('Change at least one price before saving.');
      return;
    }
    submit.mutate(changedItems);
  };

  return (
    <form onSubmit={onSubmit} className="w-full space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-800">Bulk Price Editor ({changedItems.length} changed)</span>
        <button type="button" onClick={() => setOpen(false)} className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
          Cancel
        </button>
      </div>

      <div className="max-h-64 space-y-1.5 overflow-y-auto">
        {listings.slice(0, 50).map((l) => {
          const d = getDraft(l);
          return (
            <div key={l.id} className="flex items-center gap-2 rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5 text-xs">
              <span className="min-w-0 flex-1 truncate font-medium text-zinc-800">{l.product.nameEn}</span>
              <select
                value={d.currency}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [l.id]: { ...d, currency: e.target.value as Currency } }))}
                className="rounded border border-zinc-200 px-1.5 py-1 text-xs"
              >
                <option value="USD">USD</option>
                <option value="KHR">KHR</option>
              </select>
              <input
                type="number"
                step="any"
                value={d.price}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [l.id]: { ...d, price: e.target.value } }))}
                className="tabular w-24 rounded border border-zinc-200 px-2 py-1 text-xs"
              />
            </div>
          );
        })}
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submit.isPending || !changedItems.length}
          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {submit.isPending ? 'Saving…' : `Save ${changedItems.length} price(s)`}
        </button>
      </div>
    </form>
  );
}
