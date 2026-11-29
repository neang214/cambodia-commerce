import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Percent,
  Phone,
  Reply,
  Send,
  ShieldCheck,
  Star,
  Store,
  Tag,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { formatMinuteOfDay, stockLabel } from '../lib/format';
import { localizedName, t } from '../lib/i18n';
import { PriceTag } from '../components/PriceTag';
import { ReportModal } from '../components/ReportModal';
import type { BranchDetail, BranchListingItem, BranchPromotion, BranchReview, ChatRoom } from '../types/api';

const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function BranchPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locale, user } = useAuth();
  const { isBranchSaved, toggleBranch } = useFavorites();
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewErr, setReviewErr] = useState('');
  const [chatErr, setChatErr] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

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

  const deleteReview = useMutation({
    mutationFn: (reviewId: string) => api(`/reviews/${reviewId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branch', branchId, 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['branch', idOrSlug] });
    },
  });

  const replyToReview = useMutation({
    mutationFn: ({ reviewId, reply }: { reviewId: string; reply: string }) =>
      api(`/reviews/${reviewId}/reply`, { method: 'PUT', body: { reply } }),
    onSuccess: () => {
      setReplyingId(null);
      setReplyDraft('');
      queryClient.invalidateQueries({ queryKey: ['branch', branchId, 'reviews'] });
    },
    onError: (err) => setReviewErr(err instanceof ApiError ? err.message : 'Could not send reply'),
  });

  const startChat = async () => {
    if (!branch.data) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    setChatErr('');
    try {
      const room = await api<ChatRoom>('/chat/rooms', { method: 'POST', body: { branchId: branch.data.id } });
      navigate(`/chat?roomId=${room.id}`);
    } catch (err) {
      setChatErr(err instanceof ApiError ? err.message : 'Could not start chat');
    }
  };

  if (branch.isLoading) return <div className="h-64 animate-pulse rounded-md bg-zinc-200/70" />;
  if (!branch.data) {
    return <div className="rounded-xl border border-zinc-200/90 bg-white p-8 text-sm text-zinc-500">Shop not found.</div>;
  }

  const b = branch.data;
  const canReplyReviews = Boolean(
    user?.memberships.some(
      (m) =>
        m.merchantId === b.merchantId &&
        m.status === 'ACTIVE' &&
        m.permissions.includes('REPLY_REVIEWS') &&
        (m.allBranches || m.branchAccess.some((ba) => ba.branchId === b.id)),
    ),
  );

  const onPostReview = (e: FormEvent) => {
    e.preventDefault();
    if (!user) return navigate('/auth');
    submitReview.mutate();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
              {b.merchant.logoUrl ? (
                <img src={b.merchant.logoUrl} alt={b.name} className="h-full w-full object-cover" />
              ) : (
                <Store className="h-6 w-6 text-zinc-400" />
              )}
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl">{localizedName(locale, b.name, b.nameKm)}</h1>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    b.isOpenNow ? 'bg-teal-50 text-teal-700' : 'bg-zinc-100 text-zinc-500'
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
              <p className="flex items-start gap-1.5 text-sm text-zinc-500">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                <span className="min-w-0 break-words">{b.addressLine}</span>
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
                {b.phone && (
                  <a href={`tel:${b.phone}`} className="inline-flex items-center gap-1 hover:text-teal-700">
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
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:items-end">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void startChat()}
                className="inline-flex flex-1 shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 sm:flex-none"
              >
                <MessageCircle className="h-4 w-4" />
                {t(locale, 'startChat')}
              </button>
              <button
                type="button"
                onClick={() => toggleBranch({ id: b.id, slug: b.slug, name: b.name, nameKm: b.nameKm })}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Save shop"
                title="Save shop"
              >
                <Heart className={`h-4 w-4 ${isBranchSaved(b.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => (user ? setReportOpen(true) : navigate('/auth'))}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Report shop"
                title="Report shop"
              >
                <Flag className="h-4 w-4" />
              </button>
            </div>
            {chatErr && <p className="text-xs text-rose-600">{chatErr}</p>}
          </div>
        </div>

        {b.hours.length > 0 && (
          <div className="mt-5 border-t border-zinc-100 pt-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <Clock className="h-3.5 w-3.5" />
              Opening hours (Phnom Penh time)
            </h2>
            <div className="flex flex-wrap gap-1.5 text-xs text-zinc-700">
              {b.hours.map((h, i) => (
                <span key={i} className="rounded-lg bg-zinc-50 px-2.5 py-1 ring-1 ring-slate-200/80">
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
                <div className="truncate text-sm font-bold text-zinc-900">{localizedName(locale, promo.title, promo.titleKm)}</div>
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
        <h2 className="text-lg font-bold text-zinc-900">Products at this shop</h2>
        {listings.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-md bg-zinc-200/70" />
            ))}
          </div>
        ) : !allListings.length ? (
          <div className="rounded-xl border border-zinc-200/90 bg-white p-8 text-center text-sm text-zinc-500">No active listings yet.</div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {allListings.map((l) => {
                const badge = stockLabel(l.stockStatus);
                const thumb = l.product.media?.[0]?.media.url;
                return (
                  <Link
                    key={l.id}
                    to={`/products/${l.product.slug}`}
                    className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border border-zinc-200/90 bg-white p-3.5 transition hover:border-teal-300"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-100 bg-zinc-50">
                        {thumb ? (
                          <img src={thumb} alt={l.product.nameEn} loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <Tag className="h-4 w-4 text-zinc-300" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-zinc-900 group-hover:text-teal-700">
                          {localizedName(locale, l.product.nameEn, l.product.nameKm)}
                        </div>
                        <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${badge.className}`}>
                          {badge.text}
                        </span>
                      </div>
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
                  className="rounded-xl border border-zinc-200/90 bg-white px-5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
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
          <h2 className="text-lg font-bold text-zinc-900">Customer Reviews ({reviews.data?.data.length ?? 0})</h2>
          {!reviews.data?.data.length ? (
            <div className="rounded-xl border border-zinc-200/90 bg-white p-6 text-sm text-zinc-500">
              No reviews yet. Be the first to review this shop.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.data.data.map((rev) => (
                <div key={rev.id} className="rounded-xl border border-zinc-200/90 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-zinc-900">{rev.author.displayName}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400" />
                        {rev.rating}.0
                      </span>
                      {user?.id === rev.author.id && (
                        <button
                          type="button"
                          onClick={() => deleteReview.mutate(rev.id)}
                          aria-label="Delete my review"
                          className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {rev.title && <div className="mt-1 text-sm font-medium text-zinc-900">{rev.title}</div>}
                  {rev.body && <p className="mt-1 text-xs leading-relaxed text-zinc-500">{rev.body}</p>}
                  {rev.merchantReply && (
                    <div className="mt-3 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-700">
                      <span className="font-semibold text-zinc-900">Shop reply:</span> {rev.merchantReply}
                    </div>
                  )}
                  {canReplyReviews && replyingId !== rev.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingId(rev.id);
                        setReplyDraft(rev.merchantReply ?? '');
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                    >
                      <Reply className="h-3 w-3" />
                      {rev.merchantReply ? 'Edit reply' : 'Reply as shop'}
                    </button>
                  )}
                  {canReplyReviews && replyingId === rev.id && (
                    <div className="mt-2.5 flex gap-2">
                      <input
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder="Write your shop reply…"
                        className="min-w-0 flex-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!replyDraft.trim() || replyToReview.isPending}
                        onClick={() => replyToReview.mutate({ reviewId: rev.id, reply: replyDraft.trim() })}
                        className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        Send
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyingId(null)}
                        className="rounded-lg px-2 py-1.5 text-xs text-zinc-500 hover:bg-zinc-100"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={onPostReview}
          className="min-w-0 space-y-3 rounded-xl border border-zinc-200/90 bg-white p-5 lg:col-span-5 lg:self-start"
        >
          <h3 className="text-sm font-bold text-zinc-900">Write a review</h3>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} className="p-1" aria-label={`Rate ${n} stars`}>
                <Star className={`h-5 w-5 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-300'}`} />
              </button>
            ))}
          </div>
          <input
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            placeholder="Headline (optional)"
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
          />
          <textarea
            value={reviewBody}
            onChange={(e) => setReviewBody(e.target.value)}
            rows={3}
            placeholder="Share price accuracy, product authenticity, or service…"
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
          />
          {reviewErr && <p className="text-xs text-rose-600">{reviewErr}</p>}
          <button
            type="submit"
            disabled={submitReview.isPending}
            className="w-full rounded-md bg-zinc-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitReview.isPending ? 'Posting…' : 'Submit review'}
          </button>
        </form>
      </section>
      {reportOpen && <ReportModal targetType="BRANCH" targetId={b.id} targetName={b.name} onClose={() => setReportOpen(false)} />}
    </div>
  );
}
