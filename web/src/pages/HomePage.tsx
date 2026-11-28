import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Flame, Search, ShieldCheck, Store, Tag, TrendingUp, X } from 'lucide-react';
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
  const [input, setInput] = useState(q);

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
      ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'
      : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className="space-y-7">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 px-5 py-8 text-white shadow-sm sm:px-8 sm:py-11">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl" />

        <div className="relative mx-auto max-w-2xl text-center">
          <div className="mb-3 inline-flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-emerald-200 ring-1 ring-white/15">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Shops in Cambodia
            </span>
            {fx.data && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-medium text-emerald-100 ring-1 ring-emerald-400/30">
                <TrendingUp className="h-3 w-3" />
                1 USD = {Math.round(Number(fx.data.khrPerUsd)).toLocaleString('en-US')} ៛ ({fx.data.source})
              </span>
            )}
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{t(locale, 'heroTitle')}</h1>
          <p className="mt-2.5 text-sm text-slate-300 sm:text-base">{t(locale, 'heroSubtitle')}</p>

          <form onSubmit={onSubmit} className="mt-6 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t(locale, 'searchPlaceholder')}
                className="w-full min-w-0 rounded-2xl bg-white py-3 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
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
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-emerald-400"
            >
              {t(locale, 'search')}
            </button>
          </form>

          {!!trendingSearches.data?.data.length && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-xs">
              <span className="text-slate-400">{t(locale, 'trendingSearches')}:</span>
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
                  className="max-w-36 truncate rounded-full bg-white/10 px-3 py-1 text-slate-100 transition hover:bg-white/20"
                >
                  {item.query}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Category rail + sort */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex min-w-0 items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => selectCategory('')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              !categoryId ? 'bg-slate-900 text-white shadow-xs' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
            }`}
          >
            {t(locale, 'allCategories')}
          </button>
          {categories.data?.data.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => selectCategory(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                categoryId === cat.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
              }`}
            >
              {localizedName(locale, cat.nameEn, cat.nameKm)}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          <span className="text-xs text-slate-500">
            {search.data ? `${search.data.total} items` : ''}
          </span>
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              next.set('sort', e.target.value);
              setParams(next);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="relevance">Relevance</option>
            <option value="price">Lowest price</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </section>

      {/* Product catalog */}
      <section className="space-y-4">
        {q && (
          <h2 className="truncate text-base font-semibold text-slate-900">
            Results for &ldquo;{q}&rdquo;
          </h2>
        )}

        {search.isLoading ? (
          <div className={gridClass}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        ) : search.isError ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
            Could not load products. Please check your connection or API server.
          </div>
        ) : !search.data?.data.length ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No products found. Try a different search or category.
          </div>
        ) : (
          <div className={gridClass}>
            {search.data.data.map((p) => (
              <Link
                key={p.id}
                to={`/products/${p.slug}${searchId ? `?searchId=${searchId}` : ''}`}
                className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 flex items-center justify-center">
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.nameEn}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <Tag className="h-10 w-10 text-slate-300" />
                  )}
                  {p.shopCount > 1 && (
                    <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                      <Store className="h-3 w-3 text-emerald-400" />
                      {p.shopCount} {t(locale, 'shops')}
                    </span>
                  )}
                </div>

                <div className={`flex min-w-0 flex-1 flex-col justify-between ${density === 'compact' ? 'p-3' : 'p-4'}`}>
                  <div className="min-w-0">
                    {p.brand && (
                      <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                        {p.brand}
                      </div>
                    )}
                    <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
                      {localizedName(locale, p.nameEn, p.nameKm)}
                    </h3>
                    {p.sizeLabel && <p className="mt-0.5 truncate text-xs text-slate-500">{p.sizeLabel}</p>}
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2 border-t border-slate-100 pt-3">
                    <PriceTag priceUsd={p.minPriceUsd} priceKhr={p.minPriceKhr} size="sm" />
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-emerald-700 group-hover:translate-x-0.5 transition">
                      Compare
                      <ArrowRight className="h-3 w-3" />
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
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Flame className="h-5 w-5 text-orange-500" />
            {t(locale, 'trendingProducts')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {trending.data.data.slice(0, 4).map((item, idx) => (
              <Link
                key={item.id}
                to={`/products/${item.slug}`}
                className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-emerald-300 hover:shadow-xs"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-xs font-bold text-orange-600">
                  #{idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {localizedName(locale, item.nameEn, item.nameKm)}
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    {item.viewers} viewers · {item.chatShares} shares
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
