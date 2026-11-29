import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, ChevronLeft, ChevronRight, Heart, ScanBarcode, Search, SlidersHorizontal, Tag, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useFavorites } from '../context/FavoritesContext';
import { localizedName, t } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import { BarcodeModal } from '../components/BarcodeModal';
import type { CategoryNode, ExchangeRate, ProductSearchResponse, TrendingProduct } from '../types/api';

interface BrandOption {
  id: string;
  name: string;
}

interface ZoneOption {
  id: string;
  nameEn: string;
  nameKm: string;
}

interface CategoryAttributeDef {
  id: string;
  key: string;
  labelEn: string;
  dataType: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'SELECT' | 'MULTI_SELECT' | 'DATE';
  options: string[] | null;
  isFilterable: boolean;
}

const PAGE_SIZE = 24;

export function HomePage() {
  const { locale } = useAuth();
  const { density } = usePreferences();
  const { isProductSaved, toggleProduct, products: savedProducts } = useFavorites();
  const [params, setParams] = useSearchParams();

  const q = params.get('q') ?? '';
  const categoryId = params.get('categoryId') ?? '';
  const brandId = params.get('brandId') ?? '';
  const zoneId = params.get('zoneId') ?? '';
  const available = params.get('available') === '1';
  const attrsRaw = params.get('attrs') ?? '';
  const sort = (params.get('sort') as 'relevance' | 'price' | 'newest') || 'relevance';
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);

  const [draft, setDraft] = useState<{ q: string; value: string } | null>(null);
  const [showFilters, setShowFilters] = useState(Boolean(brandId || zoneId || available || attrsRaw));
  const [barcodeOpen, setBarcodeOpen] = useState(false);

  const input = draft?.q === q ? draft.value : q;
  const setInput = (value: string) => setDraft({ q, value });

  const parsedAttrs: Record<string, unknown> = (() => {
    if (!attrsRaw) return {};
    try {
      return JSON.parse(attrsRaw) as Record<string, unknown>;
    } catch {
      return {};
    }
  })();

  const fx = useQuery({
    queryKey: ['exchange-rate', 'current'],
    queryFn: () => api<ExchangeRate>('/exchange-rates/current', { auth: false }),
    staleTime: 5 * 60_000,
  });

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<{ data: CategoryNode[] }>('/categories', { auth: false }),
  });

  const brands = useQuery({
    queryKey: ['brands'],
    queryFn: () => api<{ data: BrandOption[] }>('/brands', { auth: false }),
    enabled: showFilters,
    staleTime: 10 * 60_000,
  });

  const zones = useQuery({
    queryKey: ['zones', 'PROVINCE'],
    queryFn: () => api<{ data: ZoneOption[] }>('/zones', { auth: false, query: { level: 'PROVINCE' } }),
    enabled: showFilters,
    staleTime: 10 * 60_000,
  });

  const catAttrs = useQuery({
    queryKey: ['category', categoryId, 'attributes'],
    queryFn: () => api<{ data: CategoryAttributeDef[] }>(`/categories/${categoryId}/attributes`, { auth: false }),
    enabled: Boolean(categoryId && showFilters),
  });

  const search = useQuery({
    queryKey: ['products', 'search', q, categoryId, brandId, zoneId, available, attrsRaw, sort, page],
    queryFn: () =>
      api<ProductSearchResponse>('/products/search', {
        query: {
          q: q || undefined,
          categoryId: categoryId || undefined,
          brandId: brandId || undefined,
          zoneId: zoneId || undefined,
          available: available ? 'true' : undefined,
          attrs: attrsRaw || undefined,
          sort,
          platform: 'WEB',
          page,
          limit: PAGE_SIZE,
        },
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

  const updateParams = (mutate: (next: URLSearchParams) => void, resetPage = true) => {
    const next = new URLSearchParams(params);
    mutate(next);
    if (resetPage) next.delete('page');
    setParams(next);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateParams((next) => {
      if (input.trim()) next.set('q', input.trim());
      else next.delete('q');
    });
  };

  const setAttrFilter = (key: string, val: unknown) => {
    const updated = { ...parsedAttrs };
    if (val === '' || val === undefined) delete updated[key];
    else updated[key] = val;
    updateParams((next) => {
      if (Object.keys(updated).length) next.set('attrs', JSON.stringify(updated));
      else next.delete('attrs');
    });
  };

  const searchId = search.data?.searchId;
  const total = search.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeFilterCount = [brandId, zoneId, available ? '1' : '', attrsRaw].filter(Boolean).length;
  const filterableAttrs = (catAttrs.data?.data ?? []).filter(
    (a) => a.isFilterable && (a.dataType === 'SELECT' || a.dataType === 'BOOLEAN'),
  );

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
                  className="w-full min-w-0 rounded-xl border border-zinc-200 bg-zinc-50/70 py-2.5 pl-10 pr-16 text-sm text-zinc-900 placeholder:text-zinc-400 transition focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
                {input && (
                  <button
                    type="button"
                    onClick={() => {
                      setInput('');
                      updateParams((next) => next.delete('q'));
                    }}
                    className="absolute right-9 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBarcodeOpen(true)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-500 hover:bg-zinc-200/70 hover:text-teal-700"
                  aria-label="Lookup barcode"
                  title="Lookup by barcode"
                >
                  <ScanBarcode className="h-4 w-4" />
                </button>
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
                      updateParams((next) => next.set('q', item.query));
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

      {/* Category bar + Filter toggle + sort */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() =>
                updateParams((next) => {
                  next.delete('categoryId');
                  next.delete('attrs');
                })
              }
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
                onClick={() =>
                  updateParams((next) => {
                    next.set('categoryId', cat.id);
                    next.delete('attrs');
                  })
                }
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

          <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
            <span className="tabular text-xs text-zinc-500">{search.data ? `${total} items` : ''}</span>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                showFilters || activeFilterCount > 0
                  ? 'border-teal-600 bg-teal-50 text-teal-700'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => updateParams((next) => next.set('sort', e.target.value))}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 focus:border-teal-600 focus:outline-none"
            >
              <option value="relevance">Relevance</option>
              <option value="price">Lowest price</option>
              <option value="newest">Newest</option>
            </select>
          </div>
        </div>

        {/* Advanced filter drawer */}
        {showFilters && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200/90 bg-white p-3.5 text-xs">
            <select
              aria-label="Filter by brand"
              value={brandId}
              onChange={(e) =>
                updateParams((next) => {
                  if (e.target.value) next.set('brandId', e.target.value);
                  else next.delete('brandId');
                })
              }
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700"
            >
              <option value="">All brands</option>
              {(brands.data?.data ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by province"
              value={zoneId}
              onChange={(e) =>
                updateParams((next) => {
                  if (e.target.value) next.set('zoneId', e.target.value);
                  else next.delete('zoneId');
                })
              }
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700"
            >
              <option value="">All provinces</option>
              {(zones.data?.data ?? []).map((z) => (
                <option key={z.id} value={z.id}>
                  {localizedName(locale, z.nameEn, z.nameKm)}
                </option>
              ))}
            </select>

            {filterableAttrs.map((attr) =>
              attr.dataType === 'SELECT' && attr.options ? (
                <select
                  key={attr.id}
                  aria-label={attr.labelEn}
                  value={String(parsedAttrs[attr.key] ?? '')}
                  onChange={(e) => setAttrFilter(attr.key, e.target.value)}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700"
                >
                  <option value="">{attr.labelEn}: Any</option>
                  {attr.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <label key={attr.id} className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-700">
                  <input
                    type="checkbox"
                    checked={parsedAttrs[attr.key] === true}
                    onChange={(e) => setAttrFilter(attr.key, e.target.checked ? true : undefined)}
                  />
                  {attr.labelEn}
                </label>
              ),
            )}

            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-zinc-700">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) =>
                  updateParams((next) => {
                    if (e.target.checked) next.set('available', '1');
                    else next.delete('available');
                  })
                }
              />
              In stock at shops
            </label>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  updateParams((next) => {
                    next.delete('brandId');
                    next.delete('zoneId');
                    next.delete('available');
                    next.delete('attrs');
                  })
                }
                className="ml-auto font-semibold text-teal-700 hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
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
            No products found. Try a different search or filter.
          </div>
        ) : (
          <>
            <div className={gridClass}>
              {search.data.data.map((p) => {
                const saved = isProductSaved(p.id);
                return (
                  <div
                    key={p.id}
                    className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-200/90 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-zinc-300 hover:shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => toggleProduct({ id: p.id, slug: p.slug, nameEn: p.nameEn, nameKm: p.nameKm, imageUrl: p.imageUrl })}
                      aria-label={saved ? 'Remove from saved' : 'Save product'}
                      className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-zinc-500 shadow-xs transition hover:scale-105 hover:text-rose-600"
                    >
                      <Heart className={`h-3.5 w-3.5 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>

                    <Link to={`/products/${p.slug}${searchId ? `?searchId=${searchId}` : ''}`} className="flex flex-1 flex-col">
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
                          {p.brand && (
                            <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-teal-700">{p.brand}</div>
                          )}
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
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => updateParams((next) => next.set('page', String(page - 1)), false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="tabular text-xs font-medium text-zinc-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => updateParams((next) => next.set('page', String(page + 1)), false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Saved / Wishlist strip */}
      {savedProducts.length > 0 && (
        <section className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between">
            <h2 className="flex items-center gap-1.5 text-base font-bold tracking-tight text-zinc-900">
              <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
              Saved items ({savedProducts.length})
            </h2>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {savedProducts.slice(0, 8).map((item) => (
              <Link
                key={item.id}
                to={`/products/${item.slug}`}
                className="flex w-44 shrink-0 items-center gap-2.5 rounded-xl border border-zinc-200/90 bg-white p-2.5 transition hover:border-zinc-300"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-100">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Tag className="h-4 w-4 text-zinc-300" />
                  )}
                </span>
                <span className="line-clamp-2 text-xs font-semibold text-zinc-800">{localizedName(locale, item.nameEn, item.nameKm)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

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

      {barcodeOpen && <BarcodeModal onClose={() => setBarcodeOpen(false)} />}
    </div>
  );
}
