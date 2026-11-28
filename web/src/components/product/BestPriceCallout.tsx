import { Award, Bell, MessageCircle } from 'lucide-react';
import { formatUsd } from '../../lib/format';
import { localizedName, t } from '../../lib/i18n';
import { PriceTag } from '../PriceTag';
import type { Locale, ProductOffer } from '../../types/api';

interface BestPriceCalloutProps {
  locale: Locale;
  cheapest: ProductOffer;
  offerCount: number;
  savingsUsd: number;
  onTrackPriceDrop: () => void;
  onStartChat: (branchId: string) => void;
}

export function BestPriceCallout({ locale, cheapest, offerCount, savingsUsd, onTrackPriceDrop, onStartChat }: BestPriceCalloutProps) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
          <Award className="h-4 w-4 text-emerald-600" />
          Best price across {offerCount} {offerCount === 1 ? 'shop' : 'shops'}
          {savingsUsd >= 0.05 && (
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
              Save up to {formatUsd(savingsUsd)}
            </span>
          )}
        </div>
        <PriceTag
          priceUsd={cheapest.finalPriceUsd}
          priceKhr={cheapest.finalPriceKhr}
          originalUsd={cheapest.priceUsd}
          originalKhr={cheapest.priceKhr}
          size="lg"
        />
        <div className="truncate text-xs text-slate-600">
          at <span className="font-semibold text-slate-900">{localizedName(locale, cheapest.branch.name, cheapest.branch.nameKm)}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onTrackPriceDrop}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
        >
          <Bell className="h-3.5 w-3.5" />
          Track price drop
        </button>
        <button
          type="button"
          onClick={() => onStartChat(cheapest.branch.id)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          {t(locale, 'startChat')}
        </button>
      </div>
    </div>
  );
}
