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

  // Aggregate basket totals per shop branch.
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
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Basket Compare</h1>
          <p className="mt-1 text-sm text-zinc-500">Compare your shopping list across local shops to find the cheapest total.</p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={clear}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
          >
            Clear basket
          </button>
        )}
      </div>

      {!items.length ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center">
          <ShoppingBasket className="mx-auto h-10 w-10 text-zinc-300" />
          <p className="mt-3 text-sm text-zinc-500">
            Your compare basket is empty. Add products from the catalog to compare total shop prices.
          </p>
          <Link to="/" className="mt-4 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800">
            Browse catalog
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Items in basket */}
          <section className="space-y-3 lg:col-span-5">
            <h2 className="text-sm font-semibold text-zinc-900">Your items ({items.length})</h2>
            <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/90 bg-white">
              {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 p-3">
                  <Link to={`/products/${item.slug}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-100">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Tag className="h-4 w-4 text-zinc-300" />
                      )}
                    </span>
                    <span className="truncate text-xs font-semibold text-zinc-900 hover:text-teal-700">
                      {localizedName(locale, item.nameEn, item.nameKm)}
                    </span>
                  </Link>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={item.quantity}
                      onChange={(e) => setQty(item.id, Number(e.target.value))}
                      aria-label="Quantity"
                      className="tabular w-12 rounded-md border border-zinc-200 px-2 py-1 text-center text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Best shops */}
          <section className="space-y-3 lg:col-span-7">
            <h2 className="text-sm font-semibold text-zinc-900">Best shops for your basket</h2>
            {!rankedShops.length ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
                No shops currently have these items in stock.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/90 bg-white">
                {rankedShops.map((s, idx) => (
                  <div
                    key={s.branchId}
                    className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${idx === 0 ? 'border-l-2 border-l-teal-700' : ''}`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Store className="h-4 w-4 shrink-0 text-teal-700" />
                        <Link to={`/branches/${s.branchSlug}`} className="truncate text-sm font-semibold text-zinc-900 hover:text-teal-700">
                          {localizedName(locale, s.branchName, s.branchNameKm)}
                        </Link>
                        <span
                          className={`tabular rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            s.matched === items.length ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {s.matched}/{items.length} items
                        </span>
                      </div>
                      <p className="truncate text-xs text-zinc-500">{s.addressLine}</p>
                      {s.missingNames.length > 0 && (
                        <p className="truncate text-[11px] text-amber-700">Missing: {s.missingNames.join(', ')}</p>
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
