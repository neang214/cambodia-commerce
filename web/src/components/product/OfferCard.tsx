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
      className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-4 shadow-2xs sm:flex-row sm:items-center ${
        isBest ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'
      }`}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {isBest && (
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Best Price
            </span>
          )}
          <Link
            to={`/branches/${offer.branch.slug}`}
            className="min-w-0 truncate text-base font-semibold text-slate-900 hover:text-emerald-700"
            onClick={() => {
              void api(`/listings/${offer.listingId}`, {
                query: { source: searchId ? 'SEARCH' : 'DIRECT', searchId: searchId ?? undefined },
              }).catch(() => {});
            }}
          >
            {localizedName(locale, offer.branch.name, offer.branch.nameKm)}
          </Link>
          {offer.branch.verificationTier !== 'UNVERIFIED' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
              <ShieldCheck className="h-3 w-3" />
              Verified
            </span>
          )}
          <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${badge.className}`}>
            {badge.text}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{offer.branch.addressLine}</span>
            {offer.distanceM != null ? ` (${formatDistance(offer.distanceM)})` : ''}
          </span>
          {offer.branch.ratingCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-amber-600">
              <Star className="h-3.5 w-3.5 fill-amber-400" />
              {offer.branch.ratingAvg} ({offer.branch.ratingCount})
            </span>
          )}
          {offer.verifiedVotes > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {offer.verifiedVotes} verified
            </span>
          )}
        </div>

        {/* Crowd price verification */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
          {voted ? (
            <span className="text-emerald-700 font-medium">Thanks! Marked as {voted.toLowerCase()}.</span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onVote(offer.listingId, 'VERIFIED')}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
              >
                <CheckCircle2 className="h-3 w-3" />
                Price accurate
              </button>
              <button
                type="button"
                onClick={() => onVote(offer.listingId, 'OUTDATED')}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <Flag className="h-3 w-3" />
                Outdated
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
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
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-600 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
        >
          <MessageCircle className="h-4 w-4" />
          {t(locale, 'startChat')}
        </button>
      </div>
    </div>
  );
}
