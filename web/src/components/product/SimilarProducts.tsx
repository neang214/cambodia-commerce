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
      <h2 className="text-lg font-bold tracking-tight text-zinc-900">Similar products</h2>
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {items.map((p) => (
          <Link
            key={p.id}
            to={`/products/${p.slug}`}
            className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-200/90 bg-white transition hover:border-zinc-300 hover:shadow-xs"
          >
            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-zinc-100">
              {p.imageUrl ? (
                <img
                  src={p.imageUrl}
                  alt={p.nameEn}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <Tag className="h-6 w-6 text-zinc-300" />
              )}
            </div>
            <div className="flex flex-1 flex-col justify-between p-3">
              <div className="min-w-0">
                {p.brand && <div className="truncate text-[10px] font-semibold uppercase tracking-wide text-teal-700">{p.brand}</div>}
                <div className="mt-0.5 line-clamp-2 text-xs font-semibold text-zinc-900 group-hover:text-teal-700">
                  {localizedName(locale, p.nameEn, p.nameKm)}
                </div>
              </div>
              <div className="mt-2.5 flex items-end justify-between gap-2 border-t border-zinc-100 pt-2">
                <PriceTag priceUsd={p.minPriceUsd} priceKhr={p.minPriceKhr} size="sm" />
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 group-hover:text-teal-700" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
