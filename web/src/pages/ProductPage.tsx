import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Award,
  Bell,
  Check,
  CheckCircle2,
  Flag,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  Tag,
  TrendingDown,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDistance, formatUsd, stockLabel } from '../lib/format';
import { localizedName, t } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import { PriceHistoryChart } from '../components/PriceHistoryChart';
import type { ChatRoom, PriceSnapshot, ProductDetail, ProductOffer } from '../types/api';

export function ProductPage() {
  const { idOrSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { locale, user } = useAuth();
  const [sort, setSort] = useState<'price' | 'freshness'>('price');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [alertSaved, setAlertSaved] = useState('');
  const [votedIds, setVotedIds] = useState<Record<string, string>>({});

  const product = useQuery({
    queryKey: ['product', idOrSlug],
    queryFn: () => api<ProductDetail>(`/products/${idOrSlug}`),
    enabled: Boolean(idOrSlug),
  });

  const offers = useQuery({
    queryKey: ['product', product.data?.id, 'prices', sort, availableOnly],
    queryFn: () =>
      api<{ data: ProductOffer[] }>(`/products/${product.data!.id}/prices`, {
        query: { sort, available: availableOnly ? 'true' : undefined },
        auth: false,
      }),
    enabled: Boolean(product.data?.id),
  });

  const cheapestListingId = offers.data?.data[0]?.listingId;

  const history = useQuery({
    queryKey: ['listing', cheapestListingId, 'history'],
    queryFn: () => api<{ data: PriceSnapshot[] }>(`/listings/${cheapestListingId}/price-history`, { auth: false }),
    enabled: Boolean(cheapestListingId),
  });

  const createAlert = useMutation({
    mutationFn: (type: 'PRICE_DROP' | 'RESTOCK') =>
      api('/me/alerts', { method: 'POST', body: { productId: product.data!.id, type } }),
    onSuccess: (_data, type) => {
      setAlertSaved(type === 'PRICE_DROP' ? 'Price-drop alert active' : 'Restock alert active');
      setTimeout(() => setAlertSaved(''), 3000);
    },
    onError: (err) => setAlertSaved(err instanceof ApiError ? err.message : 'Could not set alert'),
  });

  const votePrice = useMutation({
    mutationFn: ({ listingId, type }: { listingId: string; type: 'VERIFIED' | 'OUTDATED' }) =>
      api(`/listings/${listingId}/votes`, { method: 'POST', body: { type } }),
    onSuccess: (_data, vars) => {
      setVotedIds((prev) => ({ ...prev, [vars.listingId]: vars.type }));
    },
  });

  const startChat = async (branchId: string) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    const room = await api<ChatRoom>('/chat/rooms', { method: 'POST', body: { branchId } });
    navigate(`/chat?roomId=${room.id}`);
  };

  if (product.isLoading) {
    return <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />;
  }
  if (!product.data) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">Product not found.</div>;
  }

  const p = product.data;
  const searchId = searchParams.get('searchId');
  const offerList = offers.data?.data ?? [];
  const cheapest = offerList[0];
  const highestUsd = offerList.length > 1 ? Math.max(...offerList.map((o) => Number(o.finalPriceUsd))) : null;
  const savingsUsd = cheapest && highestUsd ? highestUsd - Number(cheapest.finalPriceUsd) : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 md:grid-cols-12">
        <div className="aspect-square overflow-hidden rounded-2xl bg-slate-100 flex items-center justify-center md:col-span-4">
          {p.media[0]?.media.url ? (
            <img src={p.media[0].media.url} alt={p.nameEn} className="h-full w-full object-cover" />
          ) : (
            <Tag className="h-16 w-16 text-slate-300" />
          )}
        </div>

        <div className="min-w-0 space-y-4 md:col-span-8">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                {localizedName(locale, p.category.nameEn, p.category.nameKm)}
              </span>
              {p.brand && <span>· {p.brand.name}</span>}
              {p.sizeLabel && <span>· {p.sizeLabel}</span>}
            </div>
            <h1 className="mt-1.5 text-xl font-bold leading-snug text-slate-900 sm:text-2xl">
              {localizedName(locale, p.nameEn, p.nameKm)}
            </h1>
            {p.nameKm && locale !== 'KM' && <p className="mt-0.5 text-sm text-slate-500">{p.nameKm}</p>}
          </div>

          {p.description && <p className="text-sm leading-relaxed text-slate-600">{p.description}</p>}

          {/* Best Price & Alert Callout */}
          {cheapest && (
            <div className="flex flex-col gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <Award className="h-4 w-4 text-emerald-600" />
                  Best price across {offerList.length} {offerList.length === 1 ? 'shop' : 'shops'}
                  {savingsUsd >= 0.05 && (
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      Save up to {formatUsd(savingsUsd)}
                    </span>
                  )}
                </div>
                <PriceTag
                  priceUsd={cheapest.finalPriceUsd}
                  priceKhr={cheapest.finalPriceKhr}
                  originalUsd={cheapest.priceUsd}
                  originalKhr={cheapest.priceKhr}
                  size="lg"
                />
                <div className="truncate text-xs text-slate-600">
                  at <span className="font-semibold text-slate-900">{localizedName(locale, cheapest.branch.name, cheapest.branch.nameKm)}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!user) return navigate('/auth');
                    createAlert.mutate('PRICE_DROP');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Track price drop
                </button>
                <button
                  type="button"
                  onClick={() => void startChat(cheapest.branch.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {t(locale, 'startChat')}
                </button>
              </div>
            </div>
          )}

          {alertSaved && (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white">
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              {alertSaved}
            </div>
          )}

          {history.data && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <TrendingDown className="h-3.5 w-3.5 text-emerald-600" />
                90-Day Price History
              </div>
              <PriceHistoryChart snapshots={history.data.data} />
            </div>
          )}
        </div>
      </div>

      {/* Price comparison list */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">
            {t(locale, 'comparePrices')}
            {offers.data ? <span className="ml-2 text-sm font-normal text-slate-500">({offerList.length})</span> : null}
          </h2>
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              In stock only
            </label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'price' | 'freshness')}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700"
            >
              <option value="price">Lowest price</option>
              <option value="freshness">Recently updated</option>
            </select>
          </div>
        </div>

        {offers.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        ) : !offerList.length ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No active shop offers for this product yet.
          </div>
        ) : (
          <div className="space-y-3">
            {offerList.map((offer, idx) => {
              const badge = stockLabel(offer.stockStatus);
              const voted = votedIds[offer.listingId];
              return (
                <div
                  key={offer.listingId}
                  className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-4 shadow-2xs sm:flex-row sm:items-center ${
                    idx === 0 ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {idx === 0 && (
                        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          Best Price
                        </span>
                      )}
                      <Link
                        to={`/branches/${offer.branch.slug}`}
                        className="min-w-0 truncate text-base font-semibold text-slate-900 hover:text-emerald-700"
                        onClick={() => {
                          void api(`/listings/${offer.listingId}`, {
                            query: { source: searchId ? 'SEARCH' : 'DIRECT', searchId: searchId ?? undefined },
                          }).catch(() => {});
                        }}
                      >
                        {localizedName(locale, offer.branch.name, offer.branch.nameKm)}
                      </Link>
                      {offer.branch.verificationTier !== 'UNVERIFIED' && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                          <ShieldCheck className="h-3 w-3" />
                          Verified
                        </span>
                      )}
                      <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${badge.className}`}>
                        {badge.text}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex min-w-0 items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{offer.branch.addressLine}</span>
                        {offer.distanceM != null ? ` (${formatDistance(offer.distanceM)})` : ''}
                      </span>
                      {offer.branch.ratingCount > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-400" />
                          {offer.branch.ratingAvg} ({offer.branch.ratingCount})
                        </span>
                      )}
                      {offer.verifiedVotes > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {offer.verifiedVotes} verified
                        </span>
                      )}
                    </div>

                    {/* Crowd price verification */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                      {voted ? (
                        <span className="text-emerald-700 font-medium">
                          Thanks! Marked as {voted.toLowerCase()}.
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) return navigate('/auth');
                              votePrice.mutate({ listingId: offer.listingId, type: 'VERIFIED' });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Price accurate
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) return navigate('/auth');
                              votePrice.mutate({ listingId: offer.listingId, type: 'OUTDATED' });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Flag className="h-3 w-3" />
                            Outdated
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                    <PriceTag
                      priceUsd={offer.finalPriceUsd}
                      priceKhr={offer.finalPriceKhr}
                      originalUsd={offer.priceUsd}
                      originalKhr={offer.priceKhr}
                      size="lg"
                    />
                    <button
                      type="button"
                      onClick={() => void startChat(offer.branch.id)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-600 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      <MessageCircle className="h-4 w-4" />
                      {t(locale, 'startChat')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
