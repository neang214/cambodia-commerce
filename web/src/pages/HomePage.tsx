import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Search, X } from 'lucide-react';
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
      ? 'grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4'
      : 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className="space-y-8">
      {/* Masthead + Search */}
      <section className="border-b border-[#E4DDD0] pb-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            {fx.data && (
              <div className="tabular inline-flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#6B6258]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1F6B4E]" />
                <span>
                  1 USD = {Math.round(Number(fx.data.khrPerUsd)).toLocaleString('en-US')} ៛ · {fx.data.source}
                </span>
              </div>
            )}
            <h1 className="font-display text-3xl font-normal leading-[1.12] tracking-tight text-[#181614] sm:text-5xl">
              {t(locale, 'heroTitle')}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-[#6B6258]">{t(locale, 'heroSubtitle')}</p>
          </div>

          <form onSubmit={onSubmit} className="w-full lg:max-w-md">
            <div className="flex overflow-hidden rounded-md border border-[#CFC6B6] bg-white focus-within:border-[#181614]">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8275]" />
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t(locale, 'searchPlaceholder')}
                  className="w-full min-w-0 bg-transparent py-2.5 pl-9 pr-8 text-sm text-[#181614] placeholder:text-[#8C8275] focus:outline-none"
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#8C8275] hover:text-[#181614]"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="shrink-0 bg-[#B84A27] px-4 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-[#973B1D]"
              >
                {t(locale, 'search')}
              </button>
            </div>

            {!!trendingSearches.data?.data.length && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="text-[#8C8275]">{t(locale, 'trendingSearches')}:</span>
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
                    className="max-w-36 truncate text-[#181614] underline decoration-[#CFC6B6] underline-offset-4 transition-colors hover:decoration-[#B84A27]"
                  >
                    {item.query}
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* Category tabs + sort */}
      <section className="flex flex-col gap-3 border-b border-[#E4DDD0] pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex min-w-0 items-center gap-5 overflow-x-auto">
          <button
            type="button"
            onClick={() => selectCategory('')}
            className={`shrink-0 pb-1 text-xs font-medium transition-colors ${
              !categoryId
                ? 'border-b-2 border-[#B84A27] text-[#181614]'
                : 'border-b-2 border-transparent text-[#6B6258] hover:text-[#181614]'
            }`}
          >
            {t(locale, 'allCategories')}
          </button>
          {categories.data?.data.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => selectCategory(cat.id)}
              className={`shrink-0 pb-1 text-xs font-medium transition-colors ${
                categoryId === cat.id
                  ? 'border-b-2 border-[#B84A27] text-[#181614]'
                  : 'border-b-2 border-transparent text-[#6B6258] hover:text-[#181614]'
              }`}
            >
              {localizedName(locale, cat.nameEn, cat.nameKm)}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
          <span className="tabular text-xs text-[#6B6258]">{search.data ? `${search.data.total} items` : ''}</span>
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              next.set('sort', e.target.value);
              setParams(next);
            }}
            className="rounded-md border border-[#E4DDD0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#181614] focus:border-[#181614] focus:outline-none"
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
          <h2 className="font-display truncate text-xl text-[#181614]">
            Results for <span className="italic">&ldquo;{q}&rdquo;</span>
          </h2>
        )}

        {search.isLoading ? (
          <div className={gridClass}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-md bg-[#EDE7DC]" />
            ))}
          </div>
        ) : search.isError ? (
          <div className="rounded-md border border-[#E5C4B6] bg-[#FBF2EE] p-5 text-sm text-[#8F3519]">
            Could not load products. Check your connection or API server.
          </div>
        ) : !search.data?.data.length ? (
          <div className="rounded-md border border-[#E4DDD0] bg-white p-10 text-center text-sm text-[#6B6258]">
            No products found. Try a different search or category.
          </div>
        ) : (
          <div className={gridClass}>
            {search.data.data.map((p) => (
              <Link
                key={p.id}
                to={`/products/${p.slug}${searchId ? `?searchId=${searchId}` : ''}`}
                className="group flex min-w-0 flex-col overflow-hidden rounded-md border border-[#E4DDD0] bg-white transition-colors hover:border-[#B8AEA0]"
              >
                <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[#F3EFE7]">
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.nameEn}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <span className="font-display text-sm italic text-[#A3998B]">No photo</span>
                  )}
                  {p.shopCount > 1 && (
                    <span className="tabular absolute bottom-2 left-2 rounded-sm bg-[#181614]/85 px-2 py-0.5 text-[10px] font-medium text-[#FAF8F4]">
                      {p.shopCount} {t(locale, 'shops')}
                    </span>
                  )}
                </div>

                <div className={`flex min-w-0 flex-1 flex-col justify-between ${density === 'compact' ? 'p-3' : 'p-4'}`}>
                  <div className="min-w-0">
                    {p.brand && (
                      <div className="truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8C8275]">{p.brand}</div>
                    )}
                    <h3 className="mt-1 line-clamp-2 text-[14px] font-medium leading-snug text-[#181614] group-hover:text-[#B84A27]">
                      {localizedName(locale, p.nameEn, p.nameKm)}
                    </h3>
                    {p.sizeLabel && <p className="mt-0.5 truncate text-xs text-[#6B6258]">{p.sizeLabel}</p>}
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-2 border-t border-[#EFEAE0] pt-3">
                    <PriceTag priceUsd={p.minPriceUsd} priceKhr={p.minPriceKhr} size="sm" />
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#8C8275] transition-colors group-hover:text-[#B84A27]" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Trending products — editorial ranked strip */}
      {!!trending.data?.data.length && (
        <section className="border-t border-[#E4DDD0] pt-7">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-normal text-[#181614]">{t(locale, 'trendingProducts')}</h2>
            <span className="tabular text-[11px] uppercase tracking-wider text-[#8C8275]">Last 7 days</span>
          </div>
          <div className="grid divide-y divide-[#E4DDD0] border-y border-[#E4DDD0] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            {trending.data.data.slice(0, 4).map((item, idx) => (
              <Link
                key={item.id}
                to={`/products/${item.slug}`}
                className="group flex min-w-0 items-start gap-3.5 bg-transparent px-4 py-4 transition-colors hover:bg-white"
              >
                <span className="tabular text-lg font-medium leading-none text-[#B84A27]">{String(idx + 1).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-[#181614] group-hover:text-[#B84A27]">
                    {localizedName(locale, item.nameEn, item.nameKm)}
                  </div>
                  <div className="tabular mt-1 truncate text-[11px] text-[#6B6258]">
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
