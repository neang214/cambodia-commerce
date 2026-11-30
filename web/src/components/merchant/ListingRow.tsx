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
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]">
          {thumb ? (
            <img src={thumb} alt={l.product.nameEn} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-[var(--text-primary)]">{l.product.nameEn}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="tabular font-medium text-[var(--accent-ink)]">
              {l.originalCurrency === 'USD' ? formatUsd(l.priceUsd) : formatKhr(l.priceKhr)}
            </span>
            <span>·</span>
            <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${badge.className}`}>{badge.text}</span>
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
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-xs text-[var(--text-primary)]"
            >
              <option value="USD">USD</option>
              <option value="KHR">KHR</option>
            </select>
            <input
              type="number"
              step="any"
              value={editingPrice.value}
              onChange={(e) => onEditingPriceChange({ ...editingPrice, value: e.target.value })}
              className="tabular h-8 w-24 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-xs text-[var(--text-primary)]"
            />
            <button type="submit" className="h-8 rounded-lg bg-[#0F766E] px-3 text-xs font-medium text-white hover:bg-[#0D5E57]">
              Save
            </button>
            <button
              type="button"
              onClick={() => onEditingPriceChange(null)}
              className="h-8 rounded-lg px-2 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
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
              className="h-8 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              Edit price
            </button>
            <button
              type="button"
              onClick={() => onConfirmPrice(l.id)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-2.5 text-xs font-medium text-[var(--accent-ink)]"
              title="Confirm price is still current"
            >
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Confirm
            </button>
            <select
              aria-label="Stock status"
              value={l.stockStatus}
              onChange={(e) => onStockChange({ id: l.id, stockStatus: e.target.value as StockStatus })}
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 text-xs text-[var(--text-primary)]"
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
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                  l.isActive
                    ? 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500'
                    : 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                }`}
              >
                {l.isActive ? <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />}
                {l.isActive ? 'Hide' : 'Show'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
