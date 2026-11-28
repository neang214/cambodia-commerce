import { Bell, MessageCircle } from 'lucide-react';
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
    <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <span className="font-medium text-zinc-900">
            Lowest across {offerCount} {offerCount === 1 ? 'shop' : 'shops'}
          </span>
          {savingsUsd >= 0.05 && (
            <span className="tabular rounded-sm bg-teal-50 px-1.5 py-0.5 text-[11px] font-medium text-teal-700">
              Save {formatUsd(savingsUsd)}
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
        <div className="truncate text-xs text-zinc-500">
          at <span className="font-medium text-zinc-900">{localizedName(locale, cheapest.branch.name, cheapest.branch.nameKm)}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onTrackPriceDrop}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-900 transition-colors hover:border-zinc-900"
        >
          <Bell className="h-3.5 w-3.5 text-zinc-500" />
          Price alert
        </button>
        <button
          type="button"
          onClick={() => onStartChat(cheapest.branch.id)}
          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          {t(locale, 'startChat')}
        </button>
      </div>
    </div>
  );
}
