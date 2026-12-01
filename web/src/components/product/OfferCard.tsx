import { Link } from 'react-router-dom';
import { CheckCircle2, Flag, MapPin, MessageCircle, ShieldCheck, Star, Store, Tag } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDistance, stockLabel } from '../../lib/format';
import { localizedName, t, tf } from '../../lib/i18n';
import { PriceTag } from '../PriceTag';
import type { VoteType } from '../../hooks/useProductPage';
import type { Locale, ProductOffer } from '../../types/api';

interface OfferCardProps {
  offer: ProductOffer;
  isBest: boolean;
  locale: Locale;
  productImageUrl?: string | null;
  productName: string;
  searchId: string | null;
  voted: string | undefined;
  onVote: (listingId: string, type: VoteType) => void;
  onStartChat: (branchId: string) => void;
  onReportListing?: (offer: ProductOffer) => void;
}

export function OfferCard({
  offer,
  isBest,
  locale,
  productImageUrl,
  productName,
  searchId,
  voted,
  onVote,
  onStartChat,
  onReportListing,
}: OfferCardProps) {
  const badge = stockLabel(offer.stockStatus, locale);
  const shopLogo = offer.branch.merchant?.logoUrl;

  return (
    <div
      className={`flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 last:border-b-0 sm:flex-row sm:items-center ${
        isBest ? 'border-l-2 border-l-[var(--accent)]' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]">
          {productImageUrl ? (
            <img src={productImageUrl} alt={productName} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <Tag className="h-5 w-5 text-[var(--text-muted)]" strokeWidth={1.5} />
          )}
          {shopLogo ? (
            <img
              src={shopLogo}
              alt={offer.branch.name}
              className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full border border-[var(--bg-card)] bg-[var(--bg-card)] object-cover"
            />
          ) : (
            <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--bg-card)] bg-[var(--text-primary)] text-[var(--bg-card)]">
              <Store className="h-3 w-3" strokeWidth={1.5} />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {isBest && (
              <span className="tabular rounded-md bg-[#1A73E8] px-2 py-0.5 text-xs font-medium text-white">{t(locale, 'prod_lowest')}</span>
            )}
            <Link
              to={`/branches/${offer.branch.slug}`}
              className="min-w-0 truncate text-[15px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]"
              onClick={() => {
                void api(`/listings/${offer.listingId}`, {
                  query: { source: searchId ? 'SEARCH' : 'DIRECT', searchId: searchId ?? undefined },
                }).catch(() => {});
              }}
            >
              {localizedName(locale, offer.branch.name, offer.branch.nameKm)}
            </Link>
            {offer.branch.verificationTier !== 'UNVERIFIED' && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent-ink)]">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
                {t(locale, 'prod_verified')}
              </span>
            )}
            <span className={`inline-flex shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${badge.className}`}>{badge.text}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span className="truncate">{offer.branch.addressLine}</span>
              {offer.distanceM != null ? <span className="tabular">({formatDistance(offer.distanceM)})</span> : ''}
            </span>
            {offer.branch.ratingCount > 0 && (
              <span className="tabular inline-flex shrink-0 items-center gap-1 text-[var(--text-primary)]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" strokeWidth={1.5} />
                {offer.branch.ratingAvg} ({offer.branch.ratingCount})
              </span>
            )}
            {offer.verifiedVotes > 0 && (
              <span className="tabular inline-flex shrink-0 items-center gap-1 text-[var(--accent-ink)]">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                {tf(locale, 'prod_confirmed', { n: offer.verifiedVotes })}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-[var(--text-muted)]">
            {voted ? (
              <span className="font-medium text-[var(--accent-ink)]">
                {voted === 'VERIFIED' ? t(locale, 'prod_markedAccurate') : t(locale, 'prod_markedOutdated')}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onVote(offer.listingId, 'VERIFIED')}
                  className="inline-flex items-center gap-1 underline decoration-[var(--border-hairline)] underline-offset-4 hover:text-[var(--accent-ink)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {t(locale, 'prod_priceAccurate')}
                </button>
                <button
                  type="button"
                  onClick={() => onVote(offer.listingId, 'OUTDATED')}
                  className="inline-flex items-center gap-1 underline decoration-[var(--border-hairline)] underline-offset-4 hover:text-rose-500"
                >
                  <Flag className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {t(locale, 'prod_priceOutdated')}
                </button>
              </>
            )}
            {onReportListing && (
              <button
                type="button"
                onClick={() => onReportListing(offer)}
                className="inline-flex items-center gap-1 underline decoration-[var(--border-hairline)] underline-offset-4 hover:text-rose-500"
              >
                {t(locale, 'prod_reportListing')}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
        <PriceTag
          priceUsd={offer.finalPriceUsd}
          priceKhr={offer.finalPriceKhr}
          originalUsd={offer.priceUsd}
          originalKhr={offer.priceKhr}
          size="lg"
        />
        <button
          type="button"
          onClick={() => onStartChat(offer.branch.id)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
        >
          <MessageCircle className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
          {t(locale, 'startChat')}
        </button>
      </div>
    </div>
  );
}
