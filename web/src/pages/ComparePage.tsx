import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { ShoppingBasket, Store, Tag, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCompareBasket } from '../context/CompareBasketContext';
import { localizedName } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import type { ProductOffer } from '../types/api';

interface ShopBasketTotal {
  branchId: string;
  branchName: string;
  branchNameKm: string | null;
  branchSlug: string;
  addressLine: string;
  matched: number;
  totalUsd: number;
  totalKhr: number;
  missingNames: string[];
}

export function ComparePage() {
  const { locale } = useAuth();
  const { items, setQty, remove, clear } = useCompareBasket();

  const offerQueries = useQueries({
    queries: items.map((item) => ({
      queryKey: ['product', item.slug, 'prices', 'price', true],
      queryFn: () =>
        api<{ data: ProductOffer[] }>(`/products/${item.slug}/prices`, {
          auth: false,
          query: { sort: 'price', available: 'true' },
        }),
    })),
  });

  const byBranch = new Map<string, ShopBasketTotal & { seen: Set<string> }>();
  items.forEach((item, idx) => {
    const offers = offerQueries[idx]?.data?.data ?? [];
    for (const offer of offers) {
      const b = offer.branch;
      let entry = byBranch.get(b.id);
      if (!entry) {
        entry = {
          branchId: b.id,
          branchName: b.name,
          branchNameKm: b.nameKm,
          branchSlug: b.slug,
          addressLine: b.addressLine,
          matched: 0,
          totalUsd: 0,
          totalKhr: 0,
          missingNames: [],
          seen: new Set(),
        };
        byBranch.set(b.id, entry);
      }
      if (!entry.seen.has(item.id)) {
        entry.seen.add(item.id);
        entry.matched += 1;
        entry.totalUsd += Number(offer.finalPriceUsd) * item.quantity;
        entry.totalKhr += offer.finalPriceKhr * item.quantity;
      }
    }
  });

  const rankedShops: ShopBasketTotal[] = [...byBranch.values()]
    .map(({ seen, ...rest }) => ({
      ...rest,
      missingNames: items.filter((i) => !seen.has(i.id)).map((i) => localizedName(locale, i.nameEn, i.nameKm)),
    }))
    .sort((a, b) => b.matched - a.matched || a.totalUsd - b.totalUsd)
    .slice(0, 10);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[var(--text-primary)]">Basket compare</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Compare your shopping list across local shops to find the lowest total
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={clear}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
          >
            Clear basket
          </button>
        )}
      </div>

      {!items.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
          <ShoppingBasket className="mx-auto h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.5} />
          <p className="mt-3 text-sm text-[var(--text-muted)]">Add products from the catalog to compare total prices across shops</p>
          <Link
            to="/"
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#0F766E] px-5 text-xs font-medium text-white hover:bg-[#0D5E57]"
          >
            Browse catalog
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-3 lg:col-span-5">
            <h2 className="text-sm font-medium text-[var(--text-primary)]">Your items ({items.length})</h2>
            <ul className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
              {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 p-3">
                  <Link to={`/products/${item.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-raised)]">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      )}
                    </span>
                    <span className="truncate text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]">
                      {localizedName(locale, item.nameEn, item.nameKm)}
                    </span>
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={item.quantity}
                      onChange={(e) => setQty(item.id, Number(e.target.value))}
                      aria-label="Quantity"
                      className="tabular h-8 w-12 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-center text-xs text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      className="rounded-md p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 lg:col-span-7">
            <h2 className="text-sm font-medium text-[var(--text-primary)]">Best shops for your basket</h2>
            {!rankedShops.length ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-muted)]">
                No shops currently have these items in stock
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
                {rankedShops.map((s, idx) => (
                  <div
                    key={s.branchId}
                    className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                      idx === 0 ? 'border-l-2 border-l-[var(--accent)]' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Store className="h-4 w-4 shrink-0 text-[var(--accent-ink)]" strokeWidth={1.5} />
                        <Link
                          to={`/branches/${s.branchSlug}`}
                          className="truncate text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]"
                        >
                          {localizedName(locale, s.branchName, s.branchNameKm)}
                        </Link>
                        <span
                          className={`tabular rounded-md px-2 py-0.5 text-xs font-medium ${
                            s.matched === items.length
                              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {s.matched}/{items.length} items
                        </span>
                      </div>
                      <p className="truncate text-xs text-[var(--text-muted)]">{s.addressLine}</p>
                      {s.missingNames.length > 0 && (
                        <p className="truncate text-xs text-amber-700 dark:text-amber-300">Missing: {s.missingNames.join(', ')}</p>
                      )}
                    </div>
                    <PriceTag priceUsd={s.totalUsd.toFixed(2)} priceKhr={s.totalKhr} size="lg" />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
