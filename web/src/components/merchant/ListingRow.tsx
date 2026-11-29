import { CheckCircle2, Eye, EyeOff, Tag } from 'lucide-react';
import { formatKhr, formatUsd, stockLabel } from '../../lib/format';
import type { EditingPrice } from '../../hooks/useMerchantCenter';
import type { Currency, ManagedListing, StockStatus } from '../../types/api';

interface ListingRowProps {
  listing: ManagedListing;
  editingPrice: EditingPrice | null;
  onEditingPriceChange: (value: EditingPrice | null) => void;
  onSavePrice: (input: { id: string; currency: Currency; price: number }) => void;
  onConfirmPrice: (id: string) => void;
  onStockChange: (input: { id: string; stockStatus: StockStatus }) => void;
  onToggleActive?: (input: { id: string; isActive: boolean }) => void;
}

export function ListingRow({
  listing: l,
  editingPrice,
  onEditingPriceChange,
  onSavePrice,
  onConfirmPrice,
  onStockChange,
  onToggleActive,
}: ListingRowProps) {
  const badge = stockLabel(l.stockStatus);
  const isEditing = editingPrice?.id === l.id;
  const thumb = l.product.media?.[0]?.media.url;

  return (
    <div className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
          {thumb ? (
            <img src={thumb} alt={l.product.nameEn} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <Tag className="h-4 w-4 text-zinc-300" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-zinc-900">{l.product.nameEn}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span className="tabular font-semibold text-teal-700">
              {l.originalCurrency === 'USD' ? formatUsd(l.priceUsd) : formatKhr(l.priceKhr)}
            </span>
            <span>·</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${badge.className}`}>{badge.text}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isEditing && editingPrice ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(editingPrice.value);
              if (n > 0) onSavePrice({ id: l.id, currency: editingPrice.currency, price: n });
            }}
            className="flex items-center gap-1.5"
          >
            <select
              value={editingPrice.currency}
              onChange={(e) => onEditingPriceChange({ ...editingPrice, currency: e.target.value as Currency })}
              className="rounded-lg border border-zinc-200 px-2 py-1 text-xs"
            >
              <option value="USD">USD</option>
              <option value="KHR">KHR</option>
            </select>
            <input
              type="number"
              step="any"
              value={editingPrice.value}
              onChange={(e) => onEditingPriceChange({ ...editingPrice, value: e.target.value })}
              className="w-24 rounded-lg border border-zinc-200 px-2 py-1 text-xs"
            />
            <button type="submit" className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white">
              Save
            </button>
            <button
              type="button"
              onClick={() => onEditingPriceChange(null)}
              className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100"
            >
              Cancel
            </button>
          </form>
        ) : (
          <>
            <button
              type="button"
              onClick={() =>
                onEditingPriceChange({
                  id: l.id,
                  currency: l.originalCurrency,
                  value: l.originalCurrency === 'USD' ? String(l.priceUsd) : String(l.priceKhr),
                })
              }
              className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Edit price
            </button>
            <button
              type="button"
              onClick={() => onConfirmPrice(l.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-emerald-100"
              title="Confirm price is still current"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm
            </button>
            <select
              aria-label="Stock status"
              value={l.stockStatus}
              onChange={(e) => onStockChange({ id: l.id, stockStatus: e.target.value as StockStatus })}
              className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-700"
            >
              <option value="IN_STOCK">In stock</option>
              <option value="LOW_STOCK">Low stock</option>
              <option value="OUT_OF_STOCK">Out of stock</option>
              <option value="PREORDER">Preorder</option>
            </select>
            {onToggleActive && (
              <button
                type="button"
                onClick={() => onToggleActive({ id: l.id, isActive: !l.isActive })}
                title={l.isActive ? 'Hide listing from buyers' : 'Restore listing'}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium ${
                  l.isActive
                    ? 'border-zinc-200 text-zinc-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
                    : 'border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100'
                }`}
              >
                {l.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {l.isActive ? 'Hide' : 'Show'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
