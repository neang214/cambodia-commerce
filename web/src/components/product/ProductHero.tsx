import { useState } from 'react';
import { Check, Tag } from 'lucide-react';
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
  const [selectedIdx, setSelectedIdx] = useState(0);
  const images = p.media.map((m) => m.media.url).filter(Boolean);
  const activeImage = images[selectedIdx] ?? images[0];

  return (
    <div className="grid gap-6 rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6 md:grid-cols-12">
      <div className="space-y-2.5 md:col-span-4">
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-zinc-100 bg-zinc-100">
          {activeImage ? (
            <img src={activeImage} alt={p.nameEn} className="h-full w-full object-cover" />
          ) : (
            <Tag className="h-14 w-14 text-zinc-300" />
          )}
        </div>
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {images.map((url, idx) => (
              <button
                key={url}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                  idx === selectedIdx ? 'border-teal-700' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-5 md:col-span-8">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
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
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white">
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
