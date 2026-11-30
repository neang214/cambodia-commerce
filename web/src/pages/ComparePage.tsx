import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { MessageCircle, ShoppingBasket, Store, Tag, Trash2, Truck } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCompareBasket } from '../context/CompareBasketContext';
import { formatPrimaryPrice } from '../lib/format';
import { localizedName } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import type { ChatRoom, ProductOffer } from '../types/api';

type Fulfillment = 'PICKUP' | 'DELIVERY';

interface MatchedBasketLine {
  name: string;
  quantity: number;
  unitPriceUsd: string;
  unitPriceKhr: number;
}

interface ShopBasketTotal {
  branchId: string;
  branchName: string;
  branchNameKm: string | null;
  branchSlug: string;
  addressLine: string;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFeeUsd: number;
  deliveryFeeKhr: number;
  matched: number;
  subtotalUsd: number;
  subtotalKhr: number;
  lines: MatchedBasketLine[];
  missingNames: string[];
}

export function ComparePage() {
  const navigate = useNavigate();
  const { locale, user, currency } = useAuth();
  const { items, setQty, remove, clear } = useCompareBasket();
  const [fulfillment, setFulfillment] = useState<Fulfillment>('PICKUP');
  const [note, setNote] = useState('');
  const [sendingBranchId, setSendingBranchId] = useState<string | null>(null);
  const [chatErr, setChatErr] = useState('');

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
          deliveryEnabled: b.deliveryEnabled,
          pickupEnabled: b.pickupEnabled,
          deliveryFeeUsd: b.deliveryFeeUsd ? Number(b.deliveryFeeUsd) : 0,
          deliveryFeeKhr: b.deliveryFeeKhr ?? 0,
          matched: 0,
          subtotalUsd: 0,
          subtotalKhr: 0,
          lines: [],
          missingNames: [],
          seen: new Set(),
        };
        byBranch.set(b.id, entry);
      }
      if (!entry.seen.has(item.id)) {
        entry.seen.add(item.id);
        entry.matched += 1;
        entry.subtotalUsd += Number(offer.finalPriceUsd) * item.quantity;
        entry.subtotalKhr += offer.finalPriceKhr * item.quantity;
        entry.lines.push({
          name: localizedName(locale, item.nameEn, item.nameKm),
          quantity: item.quantity,
          unitPriceUsd: offer.finalPriceUsd,
          unitPriceKhr: offer.finalPriceKhr,
        });
      }
    }
  });

  const effectiveTotal = (shop: ShopBasketTotal) => {
    const addDelivery = fulfillment === 'DELIVERY' && shop.deliveryEnabled;
    return {
      usd: shop.subtotalUsd + (addDelivery ? shop.deliveryFeeUsd : 0),
      khr: shop.subtotalKhr + (addDelivery ? shop.deliveryFeeKhr : 0),
    };
  };

  const rankedShops: ShopBasketTotal[] = [...byBranch.values()]
    .map(({ seen, ...rest }) => ({
      ...rest,
      missingNames: items.filter((i) => !seen.has(i.id)).map((i) => localizedName(locale, i.nameEn, i.nameKm)),
    }))
    .sort((a, b) => {
      if (fulfillment === 'DELIVERY' && a.deliveryEnabled !== b.deliveryEnabled) {
        return a.deliveryEnabled ? -1 : 1;
      }
      return b.matched - a.matched || effectiveTotal(a).usd - effectiveTotal(b).usd;
    })
    .slice(0, 10);

  const sendBasketToShop = async (shop: ShopBasketTotal) => {
    if (!user) {
      navigate('/auth?redirect=/compare');
      return;
    }
    setSendingBranchId(shop.branchId);
    setChatErr('');
    try {
      const room = await api<ChatRoom>('/chat/rooms', { method: 'POST', body: { branchId: shop.branchId } });
      const totals = effectiveTotal(shop);
      const formattedTotal = formatPrimaryPrice(totals.usd.toFixed(2), totals.khr, currency).primary;
      const linesText = shop.lines
        .map((line) => `• ${line.name} × ${line.quantity} (${formatPrimaryPrice(line.unitPriceUsd, line.unitPriceKhr, currency).primary})`)
        .join('\n');
      const modeLabel = fulfillment === 'DELIVERY' ? 'Delivery requested' : 'In-store pickup';
      const body = [
        `Basket quote request (${modeLabel}):`,
        linesText,
        `Estimated total: ${formattedTotal}`,
        ...(note.trim() ? [`Note: ${note.trim()}`] : []),
      ].join('\n');

      await api(`/chat/rooms/${room.id}/messages`, {
        method: 'POST',
        body: { clientMessageId: crypto.randomUUID(), type: 'TEXT', body },
      });
      navigate(`/chat?roomId=${room.id}`);
    } catch (err) {
      setChatErr(err instanceof ApiError ? err.message : 'Could not send basket message');
      setSendingBranchId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-[var(--text-primary)]">Basket compare</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Compare your shopping list across local shops to find the lowest total and message them directly
          </p>
        </div>
        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 text-xs font-medium">
              {(['PICKUP', 'DELIVERY'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFulfillment(mode)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition-colors ${
                    fulfillment === mode
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {mode === 'DELIVERY' && <Truck className="h-3.5 w-3.5" strokeWidth={1.5} />}
                  {mode === 'PICKUP' ? 'Pickup' : 'Delivery'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={clear}
              className="h-8 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
            >
              Clear basket
            </button>
          </div>
        )}
      </div>

      {!items.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-10 text-center">
          <ShoppingBasket className="mx-auto h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.5} />
          <p className="mt-3 text-sm text-[var(--text-muted)]">Add products from the catalog to compare total prices across shops</p>
          <Link
            to="/"
            className="mt-4 inline-flex h-9 items-center rounded-full bg-[#1A73E8] px-5 text-xs font-medium text-white hover:bg-[#1558D6]"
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
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">Optional note for shop</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Pickup time, delivery district, or questions…"
                className="mt-1.5 h-9 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </section>

          <section className="space-y-3 lg:col-span-7">
            <h2 className="text-sm font-medium text-[var(--text-primary)]">Best shops for your basket</h2>
            {chatErr && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-400">
                {chatErr}
              </div>
            )}
            {!rankedShops.length ? (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-muted)]">
                No shops currently have these items in stock
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
                {rankedShops.map((s, idx) => {
                  const total = effectiveTotal(s);
                  const unavailableForMode = fulfillment === 'DELIVERY' ? !s.deliveryEnabled : !s.pickupEnabled;
                  return (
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
                          {fulfillment === 'DELIVERY' && s.deliveryEnabled && s.deliveryFeeUsd > 0 && (
                            <span className="tabular text-[11px] text-[var(--text-muted)]">+${s.deliveryFeeUsd.toFixed(2)} delivery</span>
                          )}
                          {unavailableForMode && (
                            <span className="text-[11px] text-amber-700 dark:text-amber-300">No {fulfillment.toLowerCase()}</span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[var(--text-muted)]">{s.addressLine}</p>
                        {s.missingNames.length > 0 && (
                          <p className="truncate text-xs text-amber-700 dark:text-amber-300">Missing: {s.missingNames.join(', ')}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                        <PriceTag priceUsd={total.usd.toFixed(2)} priceKhr={total.khr} size="lg" />
                        <button
                          type="button"
                          disabled={sendingBranchId === s.branchId}
                          onClick={() => void sendBasketToShop(s)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1A73E8] px-3.5 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
                        >
                          <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {sendingBranchId === s.branchId ? 'Sending…' : 'Send to chat'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
