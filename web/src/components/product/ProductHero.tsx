import { useState } from 'react';
import { Flag, Heart, MoreHorizontal, ShoppingBasket, Tag } from 'lucide-react';
import { useCompareBasket } from '../../context/CompareBasketContext';
import { useFavorites } from '../../context/FavoritesContext';
import { localizedName, t } from '../../lib/i18n';
import { BestPriceCallout } from './BestPriceCallout';
import type { Locale, ProductDetail, ProductOffer } from '../../types/api';

interface ProductHeroProps {
  product: ProductDetail;
  locale: Locale;
  cheapest: ProductOffer | undefined;
  offerCount: number;
  savingsUsd: number;
  alertSaved: string;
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
  onTrackPriceDrop,
  onStartChat,
  onReportProduct,
}: ProductHeroProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const { add, remove, has } = useCompareBasket();
  const { isProductSaved, toggleProduct } = useFavorites();
  const inBasket = has(p.id);
  const saved = isProductSaved(p.id);
  const images = p.media.map((m) => m.media.url).filter(Boolean);
  const activeImage = images[selectedIdx] ?? images[0];
  return (
    <div className="grid gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:p-6 md:grid-cols-12 md:gap-6">
      <div className="space-y-3 md:col-span-4">
        {/* Small on phones so the price and shops stay near the top of the screen. */}
        <div className="mx-auto w-36 sm:w-48 md:w-full">
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]">
            {activeImage ? (
              <img src={activeImage} alt={p.nameEn} className="h-full w-full object-cover" />
            ) : (
              <Tag className="h-12 w-12 text-[var(--text-muted)]" strokeWidth={1.5} />
            )}
          </div>
        </div>
        {images.length > 1 && (
          <div className="flex justify-center gap-2 overflow-x-auto pb-1 md:justify-start">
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

      <div className="min-w-0 space-y-4 md:col-span-8">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="text-[var(--accent-ink)]">{localizedName(locale, p.category.nameEn, p.category.nameKm)}</span>
            {p.brand && <span>/ {p.brand.name}</span>}
            {p.sizeLabel && <span>/ {p.sizeLabel}</span>}
          </div>
          <h1 className="font-display mt-1 text-xl font-medium leading-tight text-[var(--text-primary)] sm:text-3xl">
            {localizedName(locale, p.nameEn, p.nameKm)}
          </h1>
          {p.nameKm && locale !== 'KM' && <p className="mt-1 text-sm text-[var(--text-secondary)]">{p.nameKm}</p>}
        </div>

        {/* The answer a shopper wants first: the lowest price and where it is. */}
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
            {alertSaved}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              inBasket ? remove(p.id) : add({ id: p.id, slug: p.slug, nameEn: p.nameEn, nameKm: p.nameKm, imageUrl: images[0] ?? null })
            }
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
              inBasket
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                : 'border-[var(--accent)] bg-[var(--bg-card)] text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]'
            }`}
          >
            <ShoppingBasket className="h-4 w-4" strokeWidth={1.5} />
            {inBasket ? t(locale, 'inBasket') : t(locale, 'addToBasket')}
          </button>
          <button
            type="button"
            onClick={() => toggleProduct({ id: p.id, slug: p.slug, nameEn: p.nameEn, nameKm: p.nameKm, imageUrl: images[0] ?? null })}
            aria-label={saved ? t(locale, 'prod_unsaveAria') : t(locale, 'prod_saveAria')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
              saved
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-rose-500'
            }`}
          >
            <Heart className={`h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} strokeWidth={1.5} />
            {saved ? t(locale, 'prod_savedBtn') : t(locale, 'prod_saveBtn')}
          </button>
          {onReportProduct && (
            <div
              className="relative"
              onKeyDown={(e) => {
                if (e.key === 'Escape') setMenuOpen(false);
              }}
            >
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label={t(locale, 'prod_more')}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              >
                <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} aria-hidden="true" />
                  <div
                    role="menu"
                    className="absolute left-0 z-20 mt-1 min-w-52 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-1 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      title={t(locale, 'prod_reportTitle')}
                      onClick={() => {
                        setMenuOpen(false);
                        onReportProduct();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                    >
                      <Flag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      {t(locale, 'prod_report')}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {p.description && <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{p.description}</p>}
      </div>
    </div>
  );
}
