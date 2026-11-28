import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, MapPin, MessageCircle, Percent, Phone, Send, ShieldCheck, Star } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatMinuteOfDay, stockLabel } from '../lib/format';
import { localizedName, t } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import type { BranchDetail, BranchListingItem, BranchPromotion, BranchReview, ChatRoom } from '../types/api';

const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function BranchPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locale, user } = useAuth();
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewErr, setReviewErr] = useState('');

  const branch = useQuery({
    queryKey: ['branch', idOrSlug],
    queryFn: () => api<BranchDetail>(`/branches/${idOrSlug}`),
    enabled: Boolean(idOrSlug),
  });

  const branchId = branch.data?.id;

  const listings = useInfiniteQuery({
    queryKey: ['branch', branchId, 'listings'],
    queryFn: ({ pageParam }) =>
      api<{ data: BranchListingItem[]; nextCursor: string | null }>(`/branches/${branchId}/listings`, {
        auth: false,
        query: { limit: 20, cursor: pageParam ?? undefined },
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: Boolean(branchId),
  });
  const allListings = listings.data?.pages.flatMap((p) => p.data) ?? [];

  const promotions = useQuery({
    queryKey: ['branch', branchId, 'promotions'],
    queryFn: () => api<{ data: BranchPromotion[] }>(`/branches/${branchId}/promotions`, { auth: false }),
    enabled: Boolean(branchId),
  });

  const reviews = useQuery({
    queryKey: ['branch', branchId, 'reviews'],
    queryFn: () => api<{ data: BranchReview[] }>(`/branches/${branchId}/reviews`, { auth: false }),
    enabled: Boolean(branchId),
  });

  const submitReview = useMutation({
    mutationFn: () =>
      api(`/branches/${branchId}/reviews`, {
        method: 'POST',
        body: { rating, title: reviewTitle.trim() || undefined, body: reviewBody.trim() || undefined },
      }),
    onSuccess: () => {
      setReviewTitle('');
      setReviewBody('');
      setReviewErr('');
      queryClient.invalidateQueries({ queryKey: ['branch', branchId, 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['branch', idOrSlug] });
    },
    onError: (err) => setReviewErr(err instanceof ApiError ? err.message : 'Could not post review'),
  });

  const startChat = async () => {
    if (!branch.data) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    const room = await api<ChatRoom>('/chat/rooms', { method: 'POST', body: { branchId: branch.data.id } });
    navigate(`/chat?roomId=${room.id}`);
  };

  if (branch.isLoading) return <div className="h-64 animate-pulse rounded-md bg-[#EDE7DC]" />;
  if (!branch.data) {
    return <div className="rounded-md border border-[#E4DDD0] bg-white p-8 text-sm text-[#6B6258]">Shop not found.</div>;
  }

  const b = branch.data;

  const onPostReview = (e: FormEvent) => {
    e.preventDefault();
    if (!user) return navigate('/auth');
    submitReview.mutate();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-[#E4DDD0] bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#181614] sm:text-2xl">{localizedName(locale, b.name, b.nameKm)}</h1>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  b.isOpenNow ? 'bg-[#FBF2EE] text-[#B84A27]' : 'bg-[#F3EFE7] text-[#6B6258]'
                }`}
              >
                {b.isOpenNow ? t(locale, 'openNow') : t(locale, 'closed')}
              </span>
              {b.verificationTier !== 'UNVERIFIED' && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {b.verificationTier.replace(/_/g, ' ')}
                </span>
              )}
            </div>
            <p className="flex items-start gap-1.5 text-sm text-[#6B6258]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#8C8275]" />
              <span className="min-w-0 break-words">{b.addressLine}</span>
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#6B6258]">
              {b.phone && (
                <a href={`tel:${b.phone}`} className="inline-flex items-center gap-1 hover:text-[#B84A27]">
                  <Phone className="h-3.5 w-3.5" />
                  {b.phone}
                </a>
              )}
              {b.telegramUrl && (
                <a
                  href={b.telegramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sky-600 hover:underline"
                >
                  <Send className="h-3.5 w-3.5" />
                  Telegram
                </a>
              )}
              {b.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-400" />
                  {b.ratingAvg} ({b.ratingCount} reviews)
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void startChat()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-[#B84A27] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#973B1D]"
          >
            <MessageCircle className="h-4 w-4" />
            {t(locale, 'startChat')}
          </button>
        </div>

        {b.hours.length > 0 && (
          <div className="mt-5 border-t border-[#EFEAE0] pt-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#6B6258]">
              <Clock className="h-3.5 w-3.5" />
              Opening hours (Phnom Penh time)
            </h2>
            <div className="flex flex-wrap gap-1.5 text-xs text-[#3D3730]">
              {b.hours.map((h, i) => (
                <span key={i} className="rounded-lg bg-[#FAF8F4] px-2.5 py-1 ring-1 ring-slate-200/80">
                  <strong>{DAYS[h.dayOfWeek]}</strong> {formatMinuteOfDay(h.openMinute)}–{formatMinuteOfDay(h.closeMinute)}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Active Promotions */}
      {!!promotions.data?.data.length && (
        <section className="grid gap-3 sm:grid-cols-2">
          {promotions.data.data.map((promo) => (
            <div
              key={promo.id}
              className="flex min-w-0 items-center gap-3 rounded-md border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-amber-500 text-white">
                <Percent className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-[#181614]">{localizedName(locale, promo.title, promo.titleKm)}</div>
                <div className="truncate text-xs text-amber-800">
                  {promo.type === 'PERCENTAGE' && promo.percentOff ? `${promo.percentOff}% off` : ''}
                  {promo.type === 'FIXED_USD' && promo.amountOffUsd ? `$${promo.amountOffUsd} off` : ''}
                  {promo.type === 'FIXED_KHR' && promo.amountOffKhr ? `${promo.amountOffKhr.toLocaleString()} ៛ off` : ''}
                  {' · '}Ends {new Date(promo.endsAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Products */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#181614]">Products at this shop</h2>
        {listings.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-md bg-[#EDE7DC]" />
            ))}
          </div>
        ) : !allListings.length ? (
          <div className="rounded-md border border-[#E4DDD0] bg-white p-8 text-center text-sm text-[#6B6258]">No active listings yet.</div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {allListings.map((l) => {
                const badge = stockLabel(l.stockStatus);
                return (
                  <Link
                    key={l.id}
                    to={`/products/${l.product.slug}`}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-md border border-[#E4DDD0] bg-white p-4 transition hover:border-[#D9A796]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-[#181614]">
                        {localizedName(locale, l.product.nameEn, l.product.nameKm)}
                      </div>
                      <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${badge.className}`}>
                        {badge.text}
                      </span>
                    </div>
                    <div className="shrink-0">
                      <PriceTag
                        priceUsd={l.finalPriceUsd}
                        priceKhr={l.finalPriceKhr}
                        originalUsd={l.priceUsd}
                        originalKhr={l.priceKhr}
                        size="sm"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
            {listings.hasNextPage && (
              <div className="text-center">
                <button
                  type="button"
                  disabled={listings.isFetchingNextPage}
                  onClick={() => void listings.fetchNextPage()}
                  className="rounded-md border border-[#E4DDD0] bg-white px-5 py-2 text-xs font-semibold text-[#3D3730] hover:bg-[#FAF8F4] disabled:opacity-50"
                >
                  {listings.isFetchingNextPage ? 'Loading…' : 'Load more products'}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Customer Reviews */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-3 lg:col-span-7">
          <h2 className="text-lg font-bold text-[#181614]">Customer Reviews ({reviews.data?.data.length ?? 0})</h2>
          {!reviews.data?.data.length ? (
            <div className="rounded-md border border-[#E4DDD0] bg-white p-6 text-sm text-[#6B6258]">
              No reviews yet. Be the first to review this shop.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.data.data.map((rev) => (
                <div key={rev.id} className="rounded-md border border-[#E4DDD0] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[#181614]">{rev.author.displayName}</span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400" />
                      {rev.rating}.0
                    </span>
                  </div>
                  {rev.title && <div className="mt-1 text-sm font-medium text-[#181614]">{rev.title}</div>}
                  {rev.body && <p className="mt-1 text-xs leading-relaxed text-[#6B6258]">{rev.body}</p>}
                  {rev.merchantReply && (
                    <div className="mt-3 rounded-md bg-[#FAF8F4] p-3 text-xs text-[#3D3730]">
                      <span className="font-semibold text-[#181614]">Shop reply:</span> {rev.merchantReply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={onPostReview}
          className="min-w-0 space-y-3 rounded-md border border-[#E4DDD0] bg-white p-5 lg:col-span-5 lg:self-start"
        >
          <h3 className="text-sm font-bold text-[#181614]">Write a review</h3>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} className="p-1" aria-label={`Rate ${n} stars`}>
                <Star className={`h-5 w-5 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-[#B8AEA0]'}`} />
              </button>
            ))}
          </div>
          <input
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            placeholder="Headline (optional)"
            className="w-full rounded-md border border-[#E4DDD0] px-3 py-2 text-sm focus:border-[#B84A27] focus:outline-none"
          />
          <textarea
            value={reviewBody}
            onChange={(e) => setReviewBody(e.target.value)}
            rows={3}
            placeholder="Share price accuracy, product authenticity, or service…"
            className="w-full rounded-md border border-[#E4DDD0] px-3 py-2 text-sm focus:border-[#B84A27] focus:outline-none"
          />
          {reviewErr && <p className="text-xs text-rose-600">{reviewErr}</p>}
          <button
            type="submit"
            disabled={submitReview.isPending}
            className="w-full rounded-md bg-[#181614] py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitReview.isPending ? 'Posting…' : 'Submit review'}
          </button>
        </form>
      </section>
    </div>
  );
}
