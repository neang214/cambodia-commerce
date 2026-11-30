import { useState } from 'react';
import { Check, Flag, Heart, ShoppingBasket, Tag } from 'lucide-react';
import { useCompareBasket } from '../../context/CompareBasketContext';
import { useFavorites } from '../../context/FavoritesContext';
import { localizedName, t } from '../../lib/i18n';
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
  onReportProduct?: () => void;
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
  onReportProduct,
}: ProductHeroProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const { add, remove, has } = useCompareBasket();
  const { isProductSaved, toggleProduct } = useFavorites();
  const inBasket = has(p.id);
  const saved = isProductSaved(p.id);
  const images = p.media.map((m) => m.media.url).filter(Boolean);
  const activeImage = images[selectedIdx] ?? images[0];

  return (
    <div className="grid gap-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6 md:grid-cols-12">
      <div className="space-y-3 md:col-span-4">
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]">
          {activeImage ? (
            <img src={activeImage} alt={p.nameEn} className="h-full w-full object-cover" />
          ) : (
            <Tag className="h-12 w-12 text-[var(--text-muted)]" strokeWidth={1.5} />
          )}
        </div>
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((url, idx) => (
              <button
                key={url}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition-opacity ${
                  idx === selectedIdx ? 'border-[var(--accent)] opacity-100' : 'border-transparent opacity-65 hover:opacity-100'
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
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="text-[var(--accent-ink)]">{localizedName(locale, p.category.nameEn, p.category.nameKm)}</span>
            {p.brand && <span>/ {p.brand.name}</span>}
            {p.sizeLabel && <span>/ {p.sizeLabel}</span>}
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display mt-1 text-xl font-medium leading-tight text-[var(--text-primary)] sm:text-3xl">
                {localizedName(locale, p.nameEn, p.nameKm)}
              </h1>
              {p.nameKm && locale !== 'KM' && <p className="mt-1 text-sm text-[var(--text-secondary)]">{p.nameKm}</p>}
            </div>
            <div className="mt-1 flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => toggleProduct({ id: p.id, slug: p.slug, nameEn: p.nameEn, nameKm: p.nameKm, imageUrl: images[0] ?? null })}
                aria-label={saved ? 'Unsave product' : 'Save product'}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                  saved
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-rose-500'
                }`}
              >
                <Heart className={`h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} strokeWidth={1.5} />
                {saved ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() =>
                  inBasket ? remove(p.id) : add({ id: p.id, slug: p.slug, nameEn: p.nameEn, nameKm: p.nameKm, imageUrl: images[0] ?? null })
                }
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                  inBasket
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                }`}
              >
                <ShoppingBasket className="h-4 w-4" strokeWidth={1.5} />
                {inBasket ? t(locale, 'inBasket') : t(locale, 'addToBasket')}
              </button>
              {onReportProduct && (
                <button
                  type="button"
                  onClick={onReportProduct}
                  aria-label="Report product"
                  title="Report counterfeit or incorrect product"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] transition-colors hover:text-rose-500"
                >
                  <Flag className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}
            </div>
          </div>
        </div>

        {p.description && <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{p.description}</p>}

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
          <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--text-primary)] px-3 py-2 text-xs font-medium text-[var(--bg-card)]">
            <Check className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} />
            {alertSaved}
          </div>
        )}

        {historySnapshots && historySnapshots.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--text-muted)]">90-day price history</div>
            <PriceHistoryChart snapshots={historySnapshots} />
          </div>
        )}
      </div>
    </div>
  );
}
