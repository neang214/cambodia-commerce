import { Package, RefreshCw } from 'lucide-react';
import { ListingRow } from './ListingRow';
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
}: BranchListingsPanelProps) {
  return (
    <section className="min-w-0 space-y-4 rounded-md border border-[#E4DDD0] bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#181614]">
          <Package className="h-5 w-5 text-[#B84A27]" />
          Branch Listings
        </h2>

        {!!branches?.length && (
          <select
            value={activeBranchId}
            onChange={(e) => onBranchChange(e.target.value)}
            className="max-w-full rounded-md border border-[#E4DDD0] bg-white px-3 py-1.5 text-xs font-medium text-[#3D3730]"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {!listings?.length ? (
        <p className="text-xs text-[#6B6258]">No listings found for this branch.</p>
      ) : (
        <div className="divide-y divide-[#EFEAE0]">
          {listings.map((l) => (
            <ListingRow
              key={l.id}
              listing={l}
              editingPrice={editingPrice}
              onEditingPriceChange={onEditingPriceChange}
              onSavePrice={onSavePrice}
              onConfirmPrice={onConfirmPrice}
              onStockChange={onStockChange}
            />
          ))}
        </div>
      )}

      {branches?.length === 0 && (
        <div className="flex items-center gap-2 text-xs text-[#6B6258]">
          <RefreshCw className="h-3.5 w-3.5" />
          No branches yet for this business.
        </div>
      )}
    </section>
  );
}
