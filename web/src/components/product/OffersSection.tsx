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
  onReportListing?: (offer: ProductOffer) => void;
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
  onReportListing,
}: OffersSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-medium text-[var(--text-primary)]">
          {t(locale, 'prod_whereToBuy')}
          {hasData ? <span className="tabular ml-2 text-xs font-normal text-[var(--text-muted)]">({offers.length})</span> : null}
        </h2>
        <div className="flex items-center gap-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => onAvailableOnlyChange(e.target.checked)}
              className="accent-[#1A73E8]"
            />
            {t(locale, 'inStockOnly')}
          </label>
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as OfferSort)}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 font-medium text-[var(--text-primary)]"
          >
            <option value="price">{t(locale, 'lowestPrice')}</option>
            <option value="freshness">{t(locale, 'prod_recentlyUpdated')}</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-[var(--bg-raised)]" />
          ))}
        </div>
      ) : !offers.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
          {t(locale, 'prod_noOffers')}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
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
              onReportListing={onReportListing}
            />
          ))}
        </div>
      )}
    </section>
  );
}
