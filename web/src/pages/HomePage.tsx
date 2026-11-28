import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search, Tag, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { localizedName, t } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import type { CategoryNode, ExchangeRate, ProductSearchResponse, TrendingProduct } from '../types/api';

export function HomePage() {
  const { locale } = useAuth();
  const { density } = usePreferences();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const categoryId = params.get('categoryId') ?? '';
  const sort = (params.get('sort') as 'relevance' | 'price' | 'newest') || 'relevance';
  const [draft, setDraft] = useState<{ q: string; value: string } | null>(null);
  const input = draft?.q === q ? draft.value : q;
  const setInput = (value: string) => setDraft({ q, value });

  const fx = useQuery({
    queryKey: ['exchange-rate', 'current'],
    queryFn: () => api<ExchangeRate>('/exchange-rates/current', { auth: false }),
    staleTime: 5 * 60_000,
  });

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
  const gridClass =
    density === 'compact'
      ? 'grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4'
      : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className="space-y-7">
      {/* Clean modern hero card */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl space-y-2.5">
            {fx.data && (
              <div className="tabular inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] font-medium text-zinc-600">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
                <span>
                  1 USD = {Math.round(Number(fx.data.khrPerUsd)).toLocaleString('en-US')} ៛ · {fx.data.source}
                </span>
              </div>
            )}
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-4xl">{t(locale, 'heroTitle')}</h1>
            <p className="text-sm leading-relaxed text-zinc-500">{t(locale, 'heroSubtitle')}</p>
          </div>

          <form onSubmit={onSubmit} className="w-full lg:max-w-md">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t(locale, 'searchPlaceholder')}
                  className="w-full min-w-0 rounded-xl border border-zinc-200 bg-zinc-50/70 py-2.5 pl-10 pr-8 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
                {input && (
                  <button
                    type="button"
                    onClick={() => {
                      setInput('');
                      const next = new URLSearchParams(params);
                      next.delete('q');
                      setParams(next);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
              >
                {t(locale, 'search')}
              </button>
            </div>

            {!!trendingSearches.data?.data.length && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-zinc-400">{t(locale, 'trendingSearches')}:</span>
                {trendingSearches.data.data.slice(0, 5).map((item) => (
                  <button
                    key={item.query}
                    type="button"
                    onClick={() => {
                      setInput(item.query);
                      const next = new URLSearchParams(params);
                      next.set('q', item.query);
                      setParams(next);
                    }}
                    className="max-w-36 truncate rounded-lg bg-zinc-100 px-2.5 py-1 font-medium text-zinc-700 transition-colors hover:bg-zinc-200/80 hover:text-zinc-900"
                  >
                    {item.query}
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* Category bar + sort */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => selectCategory('')}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              !categoryId
                ? 'bg-zinc-900 text-white'
                : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900'
            }`}
          >
            {t(locale, 'allCategories')}
          </button>
          {categories.data?.data.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => selectCategory(cat.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                categoryId === cat.id
                  ? 'bg-teal-700 text-white'
                  : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900'
              }`}
            >
              {localizedName(locale, cat.nameEn, cat.nameKm)}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
          <span className="tabular text-xs text-zinc-500">{search.data ? `${search.data.total} items` : ''}</span>
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              next.set('sort', e.target.value);
              setParams(next);
            }}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 focus:border-teal-600 focus:outline-none"
          >
            <option value="relevance">Relevance</option>
            <option value="price">Lowest price</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </section>

      {/* Product grid */}
      <section className="space-y-4">
        {q && <h2 className="truncate text-base font-semibold text-zinc-900">Results for &ldquo;{q}&rdquo;</h2>}

        {search.isLoading ? (
          <div className={gridClass}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-xl bg-zinc-200/70" />
            ))}
          </div>
        ) : search.isError ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Could not load products. Check your connection or API server.
          </div>
        ) : !search.data?.data.length ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
            No products found. Try a different search or category.
          </div>
        ) : (
          <div className={gridClass}>
            {search.data.data.map((p) => (
              <Link
                key={p.id}
                to={`/products/${p.slug}${searchId ? `?searchId=${searchId}` : ''}`}
                className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-200/90 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-zinc-300 hover:shadow-sm"
              >
                <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-zinc-100">
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.nameEn}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <span className="text-xs font-medium text-zinc-400">No photo</span>
                  )}
                  {p.shopCount > 1 && (
                    <span className="tabular absolute bottom-2.5 left-2.5 rounded-md bg-zinc-900/80 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                      {p.shopCount} {t(locale, 'shops')}
                    </span>
                  )}
                </div>

                <div className={`flex min-w-0 flex-1 flex-col justify-between ${density === 'compact' ? 'p-3' : 'p-4'}`}>
                  <div className="min-w-0">
                    {p.brand && <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-teal-700">{p.brand}</div>}
                    <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-zinc-900 group-hover:text-teal-700">
                      {localizedName(locale, p.nameEn, p.nameKm)}
                    </h3>
                    {p.sizeLabel && <p className="mt-0.5 truncate text-xs text-zinc-500">{p.sizeLabel}</p>}
                  </div>

                  <div className="mt-3.5 flex items-end justify-between gap-2 border-t border-zinc-100 pt-3">
                    <PriceTag priceUsd={p.minPriceUsd} priceKhr={p.minPriceKhr} size="sm" />
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400 transition-colors group-hover:text-teal-700" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Trending products */}
      {!!trending.data?.data.length && (
        <section className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-bold tracking-tight text-zinc-900">{t(locale, 'trendingProducts')}</h2>
            <span className="tabular text-xs text-zinc-400">Last 7 days</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {trending.data.data.slice(0, 4).map((item, idx) => (
              <Link
                key={item.id}
                to={`/products/${item.slug}`}
                className="group flex min-w-0 items-center gap-3 rounded-xl border border-zinc-200/90 bg-white p-3 transition hover:border-zinc-300 hover:shadow-xs"
              >
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-100 bg-zinc-100">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.nameEn}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <Tag className="h-5 w-5 text-zinc-300" />
                  )}
                  <span className="tabular absolute left-1 top-1 rounded bg-zinc-900/80 px-1.5 py-0.5 text-[9px] font-bold text-white">
                    #{idx + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-zinc-900 group-hover:text-teal-700">
                    {localizedName(locale, item.nameEn, item.nameKm)}
                  </div>
                  {item.minPriceUsd != null && (
                    <div className="mt-0.5">
                      <PriceTag priceUsd={item.minPriceUsd} priceKhr={item.minPriceKhr} size="sm" />
                    </div>
                  )}
                  <div className="tabular mt-0.5 truncate text-[11px] text-zinc-500">
                    {item.viewers} views · {item.chatShares} shares
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
