import { t } from '../../lib/i18n';
import { OfferCard } from './OfferCard';
import type { OfferSort, VoteType } from '../../hooks/useProductPage';
import type { Locale, ProductOffer } from '../../types/api';

interface OffersSectionProps {
  locale: Locale;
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">
          {t(locale, 'comparePrices')}
          {hasData ? <span className="ml-2 text-sm font-normal text-slate-500">({offers.length})</span> : null}
        </h2>
        <div className="flex items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 text-slate-700">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => onAvailableOnlyChange(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            In stock only
          </label>
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as OfferSort)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700"
          >
            <option value="price">Lowest price</option>
            <option value="freshness">Recently updated</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : !offers.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No active shop offers for this product yet.
        </div>
      ) : (
        <div className="space-y-3">
          {offers.map((offer, idx) => (
            <OfferCard
              key={offer.listingId}
              offer={offer}
              isBest={idx === 0}
              locale={locale}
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
