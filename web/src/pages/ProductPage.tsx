import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, MapPin, MessageCircle, ShieldCheck, Star, Tag } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDistance, stockLabel } from '../lib/format';
import { localizedName, t } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import type { ChatRoom, ProductDetail, ProductOffer } from '../types/api';

export function ProductPage() {
  const { idOrSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { locale, user } = useAuth();
  const [sort, setSort] = useState<'price' | 'freshness'>('price');
  const [availableOnly, setAvailableOnly] = useState(false);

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
    return <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">Product not found.</div>;
  }

  const p = product.data;
  const searchId = searchParams.get('searchId');

  return (
    <div className="space-y-8">
      <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-3">
        <div className="aspect-square overflow-hidden rounded-xl bg-slate-100 flex items-center justify-center">
          {p.media[0]?.media.url ? (
            <img src={p.media[0].media.url} alt={p.nameEn} className="h-full w-full object-cover" />
          ) : (
            <Tag className="h-16 w-16 text-slate-300" />
          )}
        </div>

        <div className="space-y-4 md:col-span-2">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{localizedName(locale, p.category.nameEn, p.category.nameKm)}</span>
              {p.brand && <span>· {p.brand.name}</span>}
              {p.sizeLabel && <span>· {p.sizeLabel}</span>}
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{localizedName(locale, p.nameEn, p.nameKm)}</h1>
            {p.nameKm && locale !== 'KM' && <p className="text-sm text-slate-500">{p.nameKm}</p>}
          </div>

          {p.description && <p className="text-sm leading-relaxed text-slate-700">{p.description}</p>}

          {p.attributes && Object.keys(p.attributes).length > 0 && (
            <dl className="grid gap-2 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
              {Object.entries(p.attributes).map(([k, v]) => {
                const def = p.attributeDefinitions.find((d) => d.key === k);
                return (
                  <div key={k} className="flex justify-between gap-2 border-b border-slate-200/70 pb-1">
                    <dt className="text-slate-500">{def ? localizedName(locale, def.labelEn, def.labelKm) : k}</dt>
                    <dd className="font-medium text-slate-900">
                      {Array.isArray(v) ? v.join(', ') : String(v)}
                      {def?.unit ? ` ${def.unit}` : ''}
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
        </div>
      </div>

      {/* Price comparison list */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            {t(locale, 'comparePrices')}
            {offers.data ? <span className="ml-2 text-sm font-normal text-slate-500">({offers.data.data.length})</span> : null}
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
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700"
            >
              <option value="price">Lowest price</option>
              <option value="freshness">Recently updated</option>
            </select>
          </div>
        </div>

        {offers.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
            ))}
          </div>
        ) : !offers.data?.data.length ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No active shop offers for this product yet.
          </div>
        ) : (
          <div className="space-y-3">
            {offers.data.data.map((offer) => {
              const badge = stockLabel(offer.stockStatus);
              return (
                <div
                  key={offer.listingId}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/branches/${offer.branch.slug}`}
                        className="text-base font-semibold text-slate-900 hover:text-emerald-700"
                        onClick={() => {
                          // Record listing view when navigating from search results.
                          void api(`/listings/${offer.listingId}`, {
                            query: { source: searchId ? 'SEARCH' : 'DIRECT', searchId: searchId ?? undefined },
                          }).catch(() => {});
                        }}
                      >
                        {localizedName(locale, offer.branch.name, offer.branch.nameKm)}
                      </Link>
                      {offer.branch.verificationTier !== 'UNVERIFIED' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                          <ShieldCheck className="h-3 w-3" />
                          Verified
                        </span>
                      )}
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${badge.className}`}>
                        {badge.text}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {offer.branch.addressLine}
                        {offer.distanceM != null ? ` (${formatDistance(offer.distanceM)})` : ''}
                      </span>
                      {offer.branch.ratingCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-400" />
                          {offer.branch.ratingAvg} ({offer.branch.ratingCount})
                        </span>
                      )}
                      {offer.verifiedVotes > 0 && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {offer.verifiedVotes} verified
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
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
