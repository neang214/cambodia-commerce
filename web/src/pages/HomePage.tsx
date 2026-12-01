import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  QrCode,
  ScanBarcode,
  Search,
  ShieldCheck,
  ShoppingBasket,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useFavorites } from '../context/FavoritesContext';
import { useCompareBasket } from '../context/CompareBasketContext';
import { formatKhr, formatUsd } from '../lib/format';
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
  const { add: addToBasket, remove: removeFromBasket, has: inBasket } = useCompareBasket();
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

  const ledgerPreview = (
    trending.data?.data?.filter((item) => item.minPriceUsd != null).slice(0, 4) ??
    search.data?.data
      ?.filter((item) => item.minPriceUsd != null)
      .slice(0, 4)
      .map((item) => ({
        id: item.id,
        slug: item.slug,
        nameEn: item.nameEn,
        nameKm: item.nameKm,
        imageUrl: item.imageUrl,
        minPriceUsd: item.minPriceUsd,
        minPriceKhr: item.minPriceKhr,
        shopCount: item.shopCount,
      })) ??
    []
  ).slice(0, 4);

  const gridClass =
    density === 'compact'
      ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7'
      : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6';

  return (
    <div className="space-y-8">
      {/* Asymmetric Split Market Ledger Hero */}
      <section className="grid gap-6 border-b border-[var(--border-hairline)] pb-8 lg:grid-cols-12 lg:items-center xl:gap-10">
        <div className="min-w-0 space-y-4 lg:col-span-7">
          {fx.data && (
            <div className="tabular inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              <span>
                1 USD = {Math.round(Number(fx.data.khrPerUsd)).toLocaleString('en-US')} ៛ · {fx.data.source} rate
              </span>
            </div>
          )}

          <div className="space-y-2.5">
            <h1 className="font-display text-3xl font-medium leading-[1.1] text-[var(--text-primary)] sm:text-4xl">
              {t(locale, 'heroTitle')}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">{t(locale, 'heroSubtitle')}</p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
              <Link
                to="/nearby"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--text-primary)]"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
                {t(locale, 'pillarVerified')}
              </Link>
              <Link
                to="/compare"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--text-primary)]"
              >
                <ShoppingBasket className="h-3.5 w-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
                {t(locale, 'pillarBasket')}
              </Link>
              <Link
                to="/merchant"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)]/40 hover:text-[var(--text-primary)]"
              >
                <QrCode className="h-3.5 w-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
                {t(locale, 'pillarKhqr')}
              </Link>
            </div>
          </div>

          <form onSubmit={onSubmit} className="max-w-2xl pt-1">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t(locale, 'searchPlaceholder')}
                  className="h-11 w-full min-w-0 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-10 pr-16 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors focus:border-[var(--accent)] focus:outline-none dark:shadow-none"
                />
                {input && (
                  <button
                    type="button"
                    onClick={() => {
                      setInput('');
                      updateParams((next) => next.delete('q'));
                    }}
                    className="absolute right-9 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBarcodeOpen(true)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--accent-ink)]"
                  aria-label="Lookup barcode"
                  title="Lookup by barcode"
                >
                  <ScanBarcode className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 items-center rounded-full bg-[#1A73E8] px-5 text-sm font-medium text-white transition-colors hover:bg-[#1558D6]"
              >
                {t(locale, 'search')}
              </button>
            </div>

            {!!trendingSearches.data?.data.length && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)]">{t(locale, 'trendingSearches')}:</span>
                {trendingSearches.data.data.slice(0, 5).map((item) => (
                  <button
                    key={item.query}
                    type="button"
                    onClick={() => {
                      setInput(item.query);
                      updateParams((next) => next.set('q', item.query));
                    }}
                    className="max-w-36 truncate rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                  >
                    {item.query}
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>

        {/* Product-World Moment: Live USD / KHR Market Ledger */}
        <div className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3 text-xs">
            <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              Live price ledger
            </span>
            <span className="tabular text-[var(--text-muted)]">USD · KHR</span>
          </div>

          {ledgerPreview.length > 0 ? (
            <div className="divide-y divide-[var(--border-hairline)]">
              {ledgerPreview.map((item) => (
                <Link
                  key={item.id}
                  to={`/products/${item.slug}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--bg-raised)]/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[var(--bg-raised)]">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {localizedName(locale, item.nameEn, item.nameKm)}
                      </div>
                      {item.shopCount != null && item.shopCount > 0 && (
                        <div className="tabular text-xs text-[var(--text-muted)]">
                          {item.shopCount} {t(locale, 'shops')}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tabular text-xs font-medium text-[var(--text-primary)]">{formatUsd(item.minPriceUsd)}</div>
                    <div className="tabular text-xs text-[var(--text-muted)]">{formatKhr(item.minPriceKhr)}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-6 text-xs text-[var(--text-muted)]">Loading live market rates</div>
          )}

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 px-4 py-2.5 text-xs">
            <span className="text-[var(--text-muted)]">Verified branch tags</span>
            <Link to="/nearby" className="inline-flex items-center gap-1 font-medium text-[var(--accent-ink)] hover:underline">
              Open shop map
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>

      {/* Category bar + Filter toggle + sort */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex min-w-0 items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() =>
                updateParams((next) => {
                  next.delete('categoryId');
                  next.delete('attrs');
                })
              }
              className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors ${
                !categoryId
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
                className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors ${
                  categoryId === cat.id
                    ? 'bg-[#1A73E8] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {localizedName(locale, cat.nameEn, cat.nameKm)}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
            <span className="tabular text-xs text-[var(--text-muted)]">{search.data ? `${total} ${t(locale, 'items')}` : ''}</span>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                showFilters || activeFilterCount > 0
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => updateParams((next) => next.set('sort', e.target.value))}
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="relevance">{t(locale, 'relevance')}</option>
              <option value="price">{t(locale, 'lowestPrice')}</option>
              <option value="newest">{t(locale, 'newest')}</option>
            </select>
          </div>
        </div>

        {/* Advanced filter drawer */}
        {showFilters && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 text-xs">
            <select
              aria-label="Filter by brand"
              value={brandId}
              onChange={(e) =>
                updateParams((next) => {
                  if (e.target.value) next.set('brandId', e.target.value);
                  else next.delete('brandId');
                })
              }
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 font-medium text-[var(--text-primary)]"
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
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 font-medium text-[var(--text-primary)]"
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
                  className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 font-medium text-[var(--text-primary)]"
                >
                  <option value="">{attr.labelEn}: Any</option>
                  {attr.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <label key={attr.id} className="inline-flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={parsedAttrs[attr.key] === true}
                    onChange={(e) => setAttrFilter(attr.key, e.target.checked ? true : undefined)}
                    className="accent-[#1A73E8]"
                  />
                  {attr.labelEn}
                </label>
              ),
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) =>
                  updateParams((next) => {
                    if (e.target.checked) next.set('available', '1');
                    else next.delete('available');
                  })
                }
                className="accent-[#1A73E8]"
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
                className="ml-auto font-medium text-[var(--accent-ink)] hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
      </section>

      {/* Product grid */}
      <section className="space-y-4">
        {q && <h2 className="truncate text-base font-medium text-[var(--text-primary)]">Results for &ldquo;{q}&rdquo;</h2>}

        {search.isLoading ? (
          <div className={gridClass}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-72 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]" />
            ))}
          </div>
        ) : search.isError ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-800 dark:text-amber-300">
            Could not load products. Check your connection or API server
          </div>
        ) : !search.data?.data.length ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--text-muted)]">
            No products found. Try a different search or filter
          </div>
        ) : (
          <>
            <div className={gridClass}>
              {search.data.data.map((p) => {
                const saved = isProductSaved(p.id);
                const added = inBasket(p.id);
                const cardPadding = density === 'compact' ? 'p-3' : 'p-4';
                return (
                  <div
                    key={p.id}
                    className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] transition-colors hover:border-[var(--accent)]/40"
                  >
                    <button
                      type="button"
                      onClick={() => toggleProduct({ id: p.id, slug: p.slug, nameEn: p.nameEn, nameKm: p.nameKm, imageUrl: p.imageUrl })}
                      aria-label={saved ? 'Remove from saved' : 'Save product'}
                      className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 text-[var(--text-muted)] transition-colors hover:text-rose-500"
                    >
                      <Heart className={`h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} strokeWidth={1.5} />
                    </button>

                    <Link to={`/products/${p.slug}${searchId ? `?searchId=${searchId}` : ''}`} className="flex flex-1 flex-col">
                      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[var(--bg-raised)]">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt={p.nameEn} loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-xs font-medium text-[var(--text-muted)]">No photo</span>
                        )}
                        {p.shopCount > 1 && (
                          <span className="tabular absolute bottom-2.5 left-2.5 rounded-md bg-zinc-900/80 px-2 py-0.5 text-xs font-medium text-white backdrop-blur-xs">
                            {p.shopCount} {t(locale, 'shops')}
                          </span>
                        )}
                      </div>

                      <div className={`min-w-0 flex-1 ${cardPadding} pb-2`}>
                        {p.brand && <div className="truncate text-xs font-medium text-[var(--accent-ink)]">{p.brand}</div>}
                        <h3 className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-ink)]">
                          {localizedName(locale, p.nameEn, p.nameKm)}
                        </h3>
                        {p.sizeLabel && <p className="mt-1 truncate text-xs text-[var(--text-muted)]">{p.sizeLabel}</p>}
                      </div>
                    </Link>

                    <div className={`${cardPadding} pt-0`}>
                      <div className="flex items-end justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                        <PriceTag priceUsd={p.minPriceUsd} priceKhr={p.minPriceKhr} size="sm" />
                        <button
                          type="button"
                          onClick={() =>
                            added
                              ? removeFromBasket(p.id)
                              : addToBasket({ id: p.id, slug: p.slug, nameEn: p.nameEn, nameKm: p.nameKm, imageUrl: p.imageUrl })
                          }
                          aria-label={added ? t(locale, 'inBasket') : t(locale, 'addToBasket')}
                          title={added ? t(locale, 'inBasket') : t(locale, 'addToBasket')}
                          className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                            added
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]'
                          }`}
                        >
                          {added ? (
                            <Check className="h-3 w-3" strokeWidth={2} />
                          ) : (
                            <ShoppingBasket className="h-3 w-3" strokeWidth={1.75} />
                          )}
                          <span>{added ? t(locale, 'inBasket') : '+'}</span>
                        </button>
                      </div>
                    </div>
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
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  Prev
                </button>
                <span className="tabular text-xs font-medium text-[var(--text-secondary)]">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => updateParams((next) => next.set('page', String(page + 1)), false)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Saved / Wishlist strip */}
      {savedProducts.length > 0 && (
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-medium text-[var(--text-primary)]">
              <Heart className="h-4 w-4 fill-rose-500 text-rose-500" strokeWidth={1.5} />
              Saved items ({savedProducts.length})
            </h2>
            <Link to="/saved" className="text-xs font-medium text-[var(--accent-ink)] hover:underline">
              View all saved
            </Link>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {savedProducts.slice(0, 8).map((item) => (
              <Link
                key={item.id}
                to={`/products/${item.slug}`}
                className="flex w-44 shrink-0 items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 transition-colors hover:bg-[var(--bg-raised)]/50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-raised)]">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  )}
                </span>
                <span className="line-clamp-2 text-xs font-medium text-[var(--text-primary)]">
                  {localizedName(locale, item.nameEn, item.nameKm)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Trending products */}
      {!!trending.data?.data.length && (
        <section className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-medium text-[var(--text-primary)]">{t(locale, 'trendingProducts')}</h2>
            <span className="tabular text-xs text-[var(--text-muted)]">Last 7 days</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {trending.data.data.slice(0, 4).map((item, idx) => (
              <Link
                key={item.id}
                to={`/products/${item.slug}`}
                className="group flex min-w-0 items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 transition-colors hover:bg-[var(--bg-raised)]/40"
              >
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-raised)]">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.nameEn} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  )}
                  <span className="tabular absolute left-1 top-1 rounded bg-zinc-900/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
                    {idx + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-ink)]">
                    {localizedName(locale, item.nameEn, item.nameKm)}
                  </div>
                  {item.minPriceUsd != null && (
                    <div className="mt-0.5">
                      <PriceTag priceUsd={item.minPriceUsd} priceKhr={item.minPriceKhr} size="sm" />
                    </div>
                  )}
                  <div className="tabular mt-0.5 truncate text-xs text-[var(--text-muted)]">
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
