import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Tag } from 'lucide-react';
import { api } from '../../lib/api';
import { localizedName } from '../../lib/i18n';
import { PriceTag } from '../PriceTag';
import type { Locale, ProductSearchResponse } from '../../types/api';

interface SimilarProductsProps {
  categoryId: string;
  currentProductId: string;
  locale: Locale;
}

export function SimilarProducts({ categoryId, currentProductId, locale }: SimilarProductsProps) {
  const similar = useQuery({
    queryKey: ['products', 'similar', categoryId],
    queryFn: () => api<ProductSearchResponse>('/products/search', { auth: false, query: { categoryId, limit: 8 } }),
    enabled: Boolean(categoryId),
  });

  const items = (similar.data?.data ?? []).filter((p) => p.id !== currentProductId).slice(0, 4);
  if (!items.length) return null;

  return (
    <section className="space-y-3 pt-2">
      <h2 className="text-lg font-medium text-[var(--text-primary)]">Similar products</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map((p) => (
          <Link
            key={p.id}
            to={`/products/${p.slug}`}
            className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] transition-colors hover:border-[var(--text-muted)]/40"
          >
            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-[var(--bg-raised)]">
              {p.imageUrl ? (
                <img src={p.imageUrl} alt={p.nameEn} loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <Tag className="h-6 w-6 text-[var(--text-muted)]" strokeWidth={1.5} />
              )}
            </div>
            <div className="flex flex-1 flex-col justify-between p-3">
              <div className="min-w-0">
                {p.brand && <div className="truncate text-xs font-medium text-[var(--accent-ink)]">{p.brand}</div>}
                <div className="mt-1 line-clamp-2 text-xs font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-ink)]">
                  {localizedName(locale, p.nameEn, p.nameKm)}
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
                <PriceTag priceUsd={p.minPriceUsd} priceKhr={p.minPriceKhr} size="sm" />
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent-ink)]"
                  strokeWidth={1.5}
                />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
