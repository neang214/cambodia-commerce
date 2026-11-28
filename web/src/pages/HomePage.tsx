import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Flame, Store, Tag } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { localizedName, t } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import type { CategoryNode, ProductSearchResponse, TrendingProduct } from '../types/api';

export function HomePage() {
  const { locale } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const categoryId = params.get('categoryId') ?? '';
  const sort = (params.get('sort') as 'relevance' | 'price' | 'newest') || 'relevance';
  const [input, setInput] = useState(q);

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<{ data: CategoryNode[] }>('/categories', { auth: false }),
  });

  const search = useQuery({
    queryKey: ['products', 'search', q, categoryId, sort],
    queryFn: () =>
      api<ProductSearchResponse>('/products/search', {
        query: { q: q || undefined, categoryId: categoryId || undefined, sort, platform: 'WEB', limit: 24 },
      }),
  });

  const trending = useQuery({
    queryKey: ['trending', 'products'],
    queryFn: () => api<{ data: TrendingProduct[] }>('/trending/products', { auth: false }),
  });

  const trendingSearches = useQuery({
    queryKey: ['trending', 'searches'],
    queryFn: () => api<{ data: { query: string; visitors: number }[] }>('/trending/searches', { auth: false }),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(params);
    if (input.trim()) next.set('q', input.trim());
    else next.delete('q');
    setParams(next);
  };

  const selectCategory = (id: string) => {
    const next = new URLSearchParams(params);
    if (id) next.set('categoryId', id);
    else next.delete('categoryId');
    setParams(next);
  };

  const searchId = search.data?.searchId;

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600 px-6 py-10 text-white shadow-sm">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t(locale, 'heroTitle')}</h1>
          <p className="mt-2 text-sm text-emerald-50 sm:text-base">{t(locale, 'heroSubtitle')}</p>

          <form onSubmit={onSubmit} className="mt-6 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t(locale, 'searchPlaceholder')}
                className="w-full rounded-xl bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-300"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              {t(locale, 'search')}
            </button>
          </form>

          {!!trendingSearches.data?.data.length && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-emerald-100">{t(locale, 'trendingSearches')}:</span>
              {trendingSearches.data.data.slice(0, 6).map((item) => (
                <button
                  key={item.query}
                  type="button"
                  onClick={() => {
                    setInput(item.query);
                    const next = new URLSearchParams(params);
                    next.set('q', item.query);
                    setParams(next);
                  }}
                  className="rounded-full bg-white/15 px-3 py-1 text-white hover:bg-white/25"
                >
                  {item.query}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Categories */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectCategory('')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                !categoryId ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
              }`}
            >
              {t(locale, 'allCategories')}
            </button>
            {categories.data?.data.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategory(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  categoryId === cat.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {localizedName(locale, cat.nameEn, cat.nameKm)}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              next.set('sort', e.target.value);
              setParams(next);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="relevance">Relevance</option>
            <option value="price">Lowest price</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </section>

      {/* Product results */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {q ? `Results for "${q}"` : 'Catalog'}
            {search.data ? <span className="ml-2 text-sm font-normal text-slate-500">({search.data.total})</span> : null}
          </h2>
        </div>

        {search.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-64 animate-pulse rounded-xl bg-slate-200/70" />
            ))}
          </div>
        ) : search.isError ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
            Could not load products. Make sure the backend API is running on port 4000.
          </div>
        ) : !search.data?.data.length ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No products found. Try a different search or category.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {search.data.data.map((p) => (
              <Link
                key={p.id}
                to={`/products/${p.slug}${searchId ? `?searchId=${searchId}` : ''}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-emerald-300 hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full bg-slate-100 flex items-center justify-center overflow-hidden">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.nameEn} className="h-full w-full object-cover transition group-hover:scale-105" />
                  ) : (
                    <Tag className="h-10 w-10 text-slate-300" />
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    {p.brand && <div className="text-xs font-medium text-emerald-700">{p.brand}</div>}
                    <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold text-slate-900">
                      {localizedName(locale, p.nameEn, p.nameKm)}
                    </h3>
                    {p.sizeLabel && <p className="mt-0.5 text-xs text-slate-500">{p.sizeLabel}</p>}
                  </div>
                  <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
                    <PriceTag priceUsd={p.minPriceUsd} priceKhr={p.minPriceKhr} size="sm" />
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Store className="h-3.5 w-3.5" />
                      {p.shopCount} {t(locale, 'shops')}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Trending products */}
      {!!trending.data?.data.length && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Flame className="h-5 w-5 text-orange-500" />
            {t(locale, 'trendingProducts')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {trending.data.data.slice(0, 4).map((item) => (
              <Link
                key={item.id}
                to={`/products/${item.slug}`}
                className="rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-300"
              >
                <div className="font-medium text-slate-900">{localizedName(locale, item.nameEn, item.nameKm)}</div>
                <div className="mt-1 text-xs text-slate-500">
                  {item.viewers} viewers · {item.chatShares} chat shares
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
