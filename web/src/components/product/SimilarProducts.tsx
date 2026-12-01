import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Store, Tag } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDistance, formatUsd, stockLabel } from '../../lib/format';
import { localizedName, t, tf } from '../../lib/i18n';
import { PriceTag } from '../PriceTag';
import type { Locale, SimilarProduct, SimilarProductsResponse } from '../../types/api';

interface SimilarProductsProps {
  /** Id or slug of the product being viewed. */
  productKey: string;
  locale: Locale;
}

type Sort = 'similar' | 'price' | 'nearest';

/** Compares per 100 ml / 100 g when both sizes are known, otherwise the plain price. */
function priceDiff(item: SimilarProduct, base: SimilarProductsResponse['base']) {
  const useUnit = item.unitPriceUsd != null && base.unitPriceUsd != null && item.per === base.per;
  const mine = Number(useUnit ? base.unitPriceUsd : base.minPriceUsd);
  const theirs = Number(useUnit ? item.unitPriceUsd : item.offer.priceUsd);
  if (!Number.isFinite(mine) || !Number.isFinite(theirs) || base.minPriceUsd == null) return null;
  const delta = theirs - mine;
  // Per-unit prices are tiny (cents per 100 ml), so show the gap as a percentage instead of rounded dollars.
  const pct = Math.round((Math.abs(delta) / mine) * 100);
  return { delta, useUnit, label: useUnit ? `${pct}%` : formatUsd(Math.abs(delta)), same: useUnit ? pct === 0 : Math.abs(delta) < 0.005 };
}

export function SimilarProducts({ productKey, locale }: SimilarProductsProps) {
  const [sort, setSort] = useState<Sort>('similar');
  const similar = useQuery({
    queryKey: ['product', productKey, 'similar'],
    queryFn: () => api<SimilarProductsResponse>(`/products/${productKey}/similar`, { auth: false, query: { limit: 8 } }),
    enabled: Boolean(productKey),
  });

  const base = similar.data?.base;
  const items = similar.data?.data ?? [];
  if (similar.isLoading) return null;
  // Say so instead of silently vanishing, otherwise the page looks like it only lists shops.
  if (similar.isError || !base || !items.length) {
    return (
      <section className="space-y-1">
        <h2 className="text-lg font-medium text-[var(--text-primary)]">{t(locale, 'prod_similarTitle')}</h2>
        <p className="text-xs text-[var(--text-muted)]">{t(locale, similar.isError ? 'prod_similarError' : 'prod_noSimilar')}</p>
      </section>
    );
  }

  const hasDistance = items.some((i) => i.offer.distanceM != null);
  const sorted = [...items].sort((a, b) => {
    if (sort === 'price') return Number(a.offer.priceUsd) - Number(b.offer.priceUsd);
    if (sort === 'nearest') return (a.offer.distanceM ?? Infinity) - (b.offer.distanceM ?? Infinity);
    return 0; // the server already returns them most similar first
  });

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-medium text-[var(--text-primary)]">{t(locale, 'prod_similarTitle')}</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">{t(locale, 'prod_similarHint')}</p>
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          aria-label={t(locale, 'prod_sortSimilar')}
          className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
        >
          <option value="similar">{t(locale, 'prod_sortSimilar')}</option>
          <option value="price">{t(locale, 'lowestPrice')}</option>
          {hasDistance && <option value="nearest">{t(locale, 'prod_sortNearest')}</option>}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
        {sorted.map((item) => {
          const diff = priceDiff(item, base);
          const stock = stockLabel(item.offer.stockStatus, locale);
          const shopName = localizedName(locale, item.offer.branch.name, item.offer.branch.nameKm);
          return (
            <div
              key={item.product.id}
              className="flex flex-col justify-between gap-3 border-b border-[var(--border-hairline)] p-4 last:border-b-0 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-start gap-4">
                <Link
                  to={`/products/${item.product.slug}`}
                  aria-label={t(locale, 'prod_viewProduct')}
                  className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]"
                >
                  {item.product.imageUrl ? (
                    <img src={item.product.imageUrl} alt={item.product.nameEn} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <Tag className="h-5 w-5 text-[var(--text-muted)]" strokeWidth={1.5} />
                  )}
                </Link>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/products/${item.product.slug}`}
                      className="min-w-0 text-[15px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]"
                    >
                      {localizedName(locale, item.product.nameEn, item.product.nameKm)}
                    </Link>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${
                        item.match === 'SAME'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'bg-[var(--bg-raised)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.match === 'SAME' ? t(locale, 'prod_sameItem') : t(locale, 'prod_similarItem')}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                    {item.product.brand && <span>{item.product.brand}</span>}
                    {item.product.sizeLabel && <span>{item.product.sizeLabel}</span>}
                    <span className={`inline-flex shrink-0 rounded-md px-2 py-0.5 font-medium ${stock.className}`}>{stock.text}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <Store className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                      <Link
                        to={`/branches/${item.offer.branch.slug}`}
                        className="truncate font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]"
                      >
                        {shopName}
                      </Link>
                    </span>
                    {item.offer.distanceM != null && (
                      <span className="tabular inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                        {formatDistance(item.offer.distanceM)}
                      </span>
                    )}
                    {item.shopCount > 1 && <span>{tf(locale, 'prod_moreShops', { n: item.shopCount - 1 })}</span>}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-3 sm:flex-col sm:items-end sm:justify-center sm:gap-1 sm:border-t-0 sm:pt-0">
                <PriceTag priceUsd={item.offer.priceUsd} priceKhr={item.offer.priceKhr} size="lg" />
                <div className="flex flex-col items-end gap-0.5 text-xs">
                  {diff && (
                    <span
                      className={`tabular font-medium ${
                        diff.same
                          ? 'text-[var(--text-muted)]'
                          : diff.delta < 0
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {diff.same
                        ? t(locale, 'prod_samePrice')
                        : diff.delta < 0
                          ? tf(locale, 'prod_cheaper', { amt: diff.label })
                          : tf(locale, 'prod_higher', { amt: diff.label })}
                      {diff.useUnit && item.per ? ` / ${item.per}` : ''}
                    </span>
                  )}
                  {item.unitPriceUsd != null && item.per && (
                    <span className="tabular text-[var(--text-muted)]">
                      {tf(locale, 'prod_perUnit', { amt: formatUsd(item.unitPriceUsd), per: item.per })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
