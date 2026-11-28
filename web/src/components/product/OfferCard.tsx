import { Link } from 'react-router-dom';
import { CheckCircle2, Flag, MapPin, MessageCircle, ShieldCheck, Star } from 'lucide-react';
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
  searchId: string | null;
  voted: string | undefined;
  onVote: (listingId: string, type: VoteType) => void;
  onStartChat: (branchId: string) => void;
}

export function OfferCard({ offer, isBest, locale, searchId, voted, onVote, onStartChat }: OfferCardProps) {
  const badge = stockLabel(offer.stockStatus);

  return (
    <div
      className={`flex flex-col justify-between gap-4 border-b border-[#E4DDD0] bg-white p-4 last:border-b-0 sm:flex-row sm:items-center ${
        isBest ? 'border-l-2 border-l-[#B84A27]' : ''
      }`}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {isBest && (
            <span className="tabular rounded-sm bg-[#B84A27] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
              Lowest
            </span>
          )}
          <Link
            to={`/branches/${offer.branch.slug}`}
            className="min-w-0 truncate text-[15px] font-semibold text-[#181614] hover:text-[#B84A27]"
            onClick={() => {
              void api(`/listings/${offer.listingId}`, {
                query: { source: searchId ? 'SEARCH' : 'DIRECT', searchId: searchId ?? undefined },
              }).catch(() => {});
            }}
          >
            {localizedName(locale, offer.branch.name, offer.branch.nameKm)}
          </Link>
          {offer.branch.verificationTier !== 'UNVERIFIED' && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#1F6B4E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified
            </span>
          )}
          <span className={`inline-flex shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] font-medium ring-1 ${badge.className}`}>
            {badge.text}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B6258]">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8C8275]" />
            <span className="truncate">{offer.branch.addressLine}</span>
            {offer.distanceM != null ? <span className="tabular">({formatDistance(offer.distanceM)})</span> : ''}
          </span>
          {offer.branch.ratingCount > 0 && (
            <span className="tabular inline-flex shrink-0 items-center gap-1 text-[#181614]">
              <Star className="h-3 w-3 fill-[#B84A27] text-[#B84A27]" />
              {offer.branch.ratingAvg} ({offer.branch.ratingCount})
            </span>
          )}
          {offer.verifiedVotes > 0 && (
            <span className="tabular inline-flex shrink-0 items-center gap-1 text-[#1F6B4E]">
              <CheckCircle2 className="h-3 w-3" />
              {offer.verifiedVotes} confirmed
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#6B6258]">
          {voted ? (
            <span className="font-medium text-[#1F6B4E]">Marked as {voted.toLowerCase()}.</span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onVote(offer.listingId, 'VERIFIED')}
                className="inline-flex items-center gap-1 underline decoration-[#CFC6B6] underline-offset-4 hover:text-[#1F6B4E] hover:decoration-[#1F6B4E]"
              >
                <CheckCircle2 className="h-3 w-3" />
                Price accurate
              </button>
              <button
                type="button"
                onClick={() => onVote(offer.listingId, 'OUTDATED')}
                className="inline-flex items-center gap-1 underline decoration-[#CFC6B6] underline-offset-4 hover:text-[#B84A27] hover:decoration-[#B84A27]"
              >
                <Flag className="h-3 w-3" />
                Report outdated
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[#EFEAE0] pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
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
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#181614] px-3 py-2 text-xs font-medium text-[#181614] transition-colors hover:bg-[#181614] hover:text-white"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          {t(locale, 'startChat')}
        </button>
      </div>
    </div>
  );
}
