import { Check, Tag, TrendingDown } from 'lucide-react';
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
    <div className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 md:grid-cols-12">
      <div className="aspect-square overflow-hidden rounded-2xl bg-slate-100 flex items-center justify-center md:col-span-4">
        {p.media[0]?.media.url ? (
          <img src={p.media[0].media.url} alt={p.nameEn} className="h-full w-full object-cover" />
        ) : (
          <Tag className="h-16 w-16 text-slate-300" />
        )}
      </div>

      <div className="min-w-0 space-y-4 md:col-span-8">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
              {localizedName(locale, p.category.nameEn, p.category.nameKm)}
            </span>
            {p.brand && <span>· {p.brand.name}</span>}
            {p.sizeLabel && <span>· {p.sizeLabel}</span>}
          </div>
          <h1 className="mt-1.5 text-xl font-bold leading-snug text-slate-900 sm:text-2xl">{localizedName(locale, p.nameEn, p.nameKm)}</h1>
          {p.nameKm && locale !== 'KM' && <p className="mt-0.5 text-sm text-slate-500">{p.nameKm}</p>}
        </div>

        {p.description && <p className="text-sm leading-relaxed text-slate-600">{p.description}</p>}

        {/* Best Price & Alert Callout */}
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
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white">
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            {alertSaved}
          </div>
        )}

        {historySnapshots && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <TrendingDown className="h-3.5 w-3.5 text-emerald-600" />
              90-Day Price History
            </div>
            <PriceHistoryChart snapshots={historySnapshots} />
          </div>
        )}
      </div>
    </div>
  );
}
