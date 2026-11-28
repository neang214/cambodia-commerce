import { Check } from 'lucide-react';
import { localizedName } from '../../lib/i18n';
import { PriceHistoryChart } from '../PriceHistoryChart';
import { BestPriceCallout } from './BestPriceCallout';
import type { Locale, PriceSnapshot, ProductDetail, ProductOffer } from '../../types/api';

interface ProductHeroProps {
  product: ProductDetail;
  locale: Locale;
  cheapest: ProductOffer | undefined;
  offerCount: number;
  savingsUsd: number;
  alertSaved: string;
  historySnapshots: PriceSnapshot[] | undefined;
  onTrackPriceDrop: () => void;
  onStartChat: (branchId: string) => void;
}

export function ProductHero({
  product: p,
  locale,
  cheapest,
  offerCount,
  savingsUsd,
  alertSaved,
  historySnapshots,
  onTrackPriceDrop,
  onStartChat,
}: ProductHeroProps) {
  return (
    <div className="grid gap-6 rounded-md border border-[#E4DDD0] bg-white p-5 sm:p-6 md:grid-cols-12">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-sm bg-[#F3EFE7] md:col-span-4">
        {p.media[0]?.media.url ? (
          <img src={p.media[0].media.url} alt={p.nameEn} className="h-full w-full object-cover" />
        ) : (
          <span className="font-display text-sm italic text-[#A3998B]">No photo</span>
        )}
      </div>

      <div className="min-w-0 space-y-5 md:col-span-8">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[#8C8275]">
            <span className="text-[#B84A27]">{localizedName(locale, p.category.nameEn, p.category.nameKm)}</span>
            {p.brand && <span>/ {p.brand.name}</span>}
            {p.sizeLabel && <span>/ {p.sizeLabel}</span>}
          </div>
          <h1 className="font-display mt-1.5 text-2xl font-normal leading-tight text-[#181614] sm:text-3xl">
            {localizedName(locale, p.nameEn, p.nameKm)}
          </h1>
          {p.nameKm && locale !== 'KM' && <p className="mt-1 text-sm text-[#6B6258]">{p.nameKm}</p>}
        </div>

        {p.description && <p className="text-sm leading-relaxed text-[#6B6258]">{p.description}</p>}

        {cheapest && (
          <BestPriceCallout
            locale={locale}
            cheapest={cheapest}
            offerCount={offerCount}
            savingsUsd={savingsUsd}
            onTrackPriceDrop={onTrackPriceDrop}
            onStartChat={onStartChat}
          />
        )}

        {alertSaved && (
          <div className="inline-flex items-center gap-1.5 rounded-md bg-[#181614] px-3 py-1.5 text-xs font-medium text-[#FAF8F4]">
            <Check className="h-3.5 w-3.5 text-[#7CC4A6]" />
            {alertSaved}
          </div>
        )}

        {historySnapshots && (
          <div className="space-y-2 border-t border-[#EFEAE0] pt-4">
            <div className="tabular text-[11px] font-medium uppercase tracking-wider text-[#6B6258]">90-day price history</div>
            <PriceHistoryChart snapshots={historySnapshots} />
          </div>
        )}
      </div>
    </div>
  );
}
