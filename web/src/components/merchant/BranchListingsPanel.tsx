import { Package, RefreshCw } from 'lucide-react';
import { ListingRow } from './ListingRow';
import { AddListingPanel } from './AddListingPanel';
import { BulkPricePanel } from './BulkPricePanel';
import type { EditingPrice } from '../../hooks/useMerchantCenter';
import type { Currency, ManagedListing, MerchantBranch, StockStatus } from '../../types/api';

interface BranchListingsPanelProps {
  branches: MerchantBranch[] | undefined;
  activeBranchId: string;
  onBranchChange: (id: string) => void;
  listings: ManagedListing[] | undefined;
  editingPrice: EditingPrice | null;
  onEditingPriceChange: (value: EditingPrice | null) => void;
  onSavePrice: (input: { id: string; currency: Currency; price: number }) => void;
  onConfirmPrice: (id: string) => void;
  onStockChange: (input: { id: string; stockStatus: StockStatus }) => void;
  onToggleActive?: (input: { id: string; isActive: boolean }) => void;
  onToast: (msg: string) => void;
}

export function BranchListingsPanel({
  branches,
  activeBranchId,
  onBranchChange,
  listings,
  editingPrice,
  onEditingPriceChange,
  onSavePrice,
  onConfirmPrice,
  onStockChange,
  onToggleActive,
  onToast,
}: BranchListingsPanelProps) {
  return (
    <section className="min-w-0 space-y-4 rounded-xl border border-zinc-200/90 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-zinc-900">
          <Package className="h-5 w-5 text-teal-700" />
          Branch Listings
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {!!branches?.length && (
            <select
              value={activeBranchId}
              onChange={(e) => onBranchChange(e.target.value)}
              className="max-w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {activeBranchId && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <AddListingPanel branchId={activeBranchId} onSuccess={onToast} />
            {!!listings?.length && <BulkPricePanel branchId={activeBranchId} listings={listings} onSuccess={onToast} />}
          </div>
        </div>
      )}

      {!listings?.length ? (
        <p className="text-xs text-zinc-500">No listings found for this branch yet.</p>
      ) : (
        <div className="divide-y divide-zinc-100">
          {listings.map((l) => (
            <ListingRow
              key={l.id}
              listing={l}
              editingPrice={editingPrice}
              onEditingPriceChange={onEditingPriceChange}
              onSavePrice={onSavePrice}
              onConfirmPrice={onConfirmPrice}
              onStockChange={onStockChange}
              onToggleActive={onToggleActive}
            />
          ))}
        </div>
      )}

      {branches?.length === 0 && (
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <RefreshCw className="h-3.5 w-3.5" />
          No branches yet for this business. Open the Branches tab to create one.
        </div>
      )}
    </section>
  );
}
