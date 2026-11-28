import { Link } from 'react-router-dom';
import { CheckCircle2, Flag, MapPin, MessageCircle, ShieldCheck, Star, Store, Tag } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDistance, stockLabel } from '../../lib/format';
import { localizedName, t } from '../../lib/i18n';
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
}

export function OfferCard({ offer, isBest, locale, productImageUrl, productName, searchId, voted, onVote, onStartChat }: OfferCardProps) {
  const badge = stockLabel(offer.stockStatus);
  const shopLogo = offer.branch.merchant?.logoUrl;

  return (
    <div
      className={`flex flex-col justify-between gap-4 border-b border-zinc-200 bg-white p-4 last:border-b-0 sm:flex-row sm:items-center ${
        isBest ? 'border-l-2 border-l-teal-700' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        {/* Product + Shop thumbnail */}
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
          {productImageUrl ? (
            <img src={productImageUrl} alt={productName} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <Tag className="h-5 w-5 text-zinc-300" />
          )}
          {shopLogo ? (
            <img
              src={shopLogo}
              alt={offer.branch.name}
              className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full border border-white bg-white object-cover shadow-xs"
            />
          ) : (
            <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-zinc-800 text-white">
              <Store className="h-2.5 w-2.5" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {isBest && (
              <span className="tabular rounded-sm bg-teal-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                Lowest
              </span>
            )}
            <Link
              to={`/branches/${offer.branch.slug}`}
              className="min-w-0 truncate text-[15px] font-semibold text-zinc-900 hover:text-teal-700"
              onClick={() => {
                void api(`/listings/${offer.listingId}`, {
                  query: { source: searchId ? 'SEARCH' : 'DIRECT', searchId: searchId ?? undefined },
                }).catch(() => {});
              }}
            >
              {localizedName(locale, offer.branch.name, offer.branch.nameKm)}
            </Link>
            {offer.branch.verificationTier !== 'UNVERIFIED' && (
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-teal-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified
              </span>
            )}
            <span className={`inline-flex shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] font-medium ring-1 ${badge.className}`}>
              {badge.text}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span className="truncate">{offer.branch.addressLine}</span>
              {offer.distanceM != null ? <span className="tabular">({formatDistance(offer.distanceM)})</span> : ''}
            </span>
            {offer.branch.ratingCount > 0 && (
              <span className="tabular inline-flex shrink-0 items-center gap-1 text-zinc-900">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                {offer.branch.ratingAvg} ({offer.branch.ratingCount})
              </span>
            )}
            {offer.verifiedVotes > 0 && (
              <span className="tabular inline-flex shrink-0 items-center gap-1 text-teal-700">
                <CheckCircle2 className="h-3 w-3" />
                {offer.verifiedVotes} confirmed
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-zinc-500">
            {voted ? (
              <span className="font-medium text-teal-700">Marked as {voted.toLowerCase()}.</span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onVote(offer.listingId, 'VERIFIED')}
                  className="inline-flex items-center gap-1 underline decoration-zinc-300 underline-offset-4 hover:text-teal-700 hover:decoration-teal-700"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  Price accurate
                </button>
                <button
                  type="button"
                  onClick={() => onVote(offer.listingId, 'OUTDATED')}
                  className="inline-flex items-center gap-1 underline decoration-zinc-300 underline-offset-4 hover:text-rose-700 hover:decoration-rose-700"
                >
                  <Flag className="h-3 w-3" />
                  Report outdated
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-4 border-t border-zinc-100 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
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
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-900 px-3 py-2 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-900 hover:text-white"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          {t(locale, 'startChat')}
        </button>
      </div>
    </div>
  );
}
