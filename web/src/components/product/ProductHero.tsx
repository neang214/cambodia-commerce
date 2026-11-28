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
    <div className="grid gap-6 rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6 md:grid-cols-12">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-sm bg-zinc-100 md:col-span-4">
        {p.media[0]?.media.url ? (
          <img src={p.media[0].media.url} alt={p.nameEn} className="h-full w-full object-cover" />
        ) : (
          <span className="font-display text-sm italic text-zinc-400">No photo</span>
        )}
      </div>

      <div className="min-w-0 space-y-5 md:col-span-8">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-400">
            <span className="text-teal-700">{localizedName(locale, p.category.nameEn, p.category.nameKm)}</span>
            {p.brand && <span>/ {p.brand.name}</span>}
            {p.sizeLabel && <span>/ {p.sizeLabel}</span>}
          </div>
          <h1 className="mt-1.5 text-xl font-bold tracking-tight leading-tight text-zinc-900 sm:text-3xl">
            {localizedName(locale, p.nameEn, p.nameKm)}
          </h1>
          {p.nameKm && locale !== 'KM' && <p className="mt-1 text-sm text-zinc-500">{p.nameKm}</p>}
        </div>

        {p.description && <p className="text-sm leading-relaxed text-zinc-500">{p.description}</p>}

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
          <div className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white">
            <Check className="h-3.5 w-3.5 text-teal-400" />
            {alertSaved}
          </div>
        )}

        {historySnapshots && (
          <div className="space-y-2 border-t border-zinc-100 pt-4">
            <div className="tabular text-[11px] font-medium uppercase tracking-wider text-zinc-500">90-day price history</div>
            <PriceHistoryChart snapshots={historySnapshots} />
          </div>
        )}
      </div>
    </div>
  );
}
