import { t } from '../../lib/i18n';
import { OfferCard } from './OfferCard';
import type { OfferSort, VoteType } from '../../hooks/useProductPage';
import type { Locale, ProductOffer } from '../../types/api';

interface OffersSectionProps {
  locale: Locale;
  productImageUrl?: string | null;
  productName: string;
  offers: ProductOffer[];
  hasData: boolean;
  isLoading: boolean;
  sort: OfferSort;
  onSortChange: (sort: OfferSort) => void;
  availableOnly: boolean;
  onAvailableOnlyChange: (value: boolean) => void;
  searchId: string | null;
  votedIds: Record<string, string>;
  onVote: (listingId: string, type: VoteType) => void;
  onStartChat: (branchId: string) => void;
}

export function OffersSection({
  locale,
  productImageUrl,
  productName,
  offers,
  hasData,
  isLoading,
  sort,
  onSortChange,
  availableOnly,
  onAvailableOnlyChange,
  searchId,
  votedIds,
  onVote,
  onStartChat,
}: OffersSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight text-zinc-900">
          {t(locale, 'comparePrices')}
          {hasData ? <span className="tabular ml-2 text-xs font-normal text-zinc-500">({offers.length})</span> : null}
        </h2>
        <div className="flex items-center gap-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-900">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => onAvailableOnlyChange(e.target.checked)}
              className="accent-teal-700"
            />
            In stock only
          </label>
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as OfferSort)}
            className="rounded-xl border border-zinc-200/90 bg-white px-2.5 py-1.5 font-medium text-zinc-900"
          >
            <option value="price">Lowest price</option>
            <option value="freshness">Recently updated</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-md bg-zinc-200/70" />
          ))}
        </div>
      ) : !offers.length ? (
        <div className="rounded-xl border border-zinc-200/90 bg-white p-8 text-center text-sm text-zinc-500">
          No active shop offers for this product yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-200/90 bg-white">
          {offers.map((offer, idx) => (
            <OfferCard
              key={offer.listingId}
              offer={offer}
              isBest={idx === 0}
              locale={locale}
              productImageUrl={productImageUrl}
              productName={productName}
              searchId={searchId}
              voted={votedIds[offer.listingId]}
              onVote={onVote}
              onStartChat={onStartChat}
            />
          ))}
        </div>
      )}
    </section>
  );
}
