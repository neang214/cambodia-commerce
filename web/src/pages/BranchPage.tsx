import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Clock,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Pencil,
  Percent,
  Phone,
  Reply,
  Send,
  Share2,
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
import { ImagePicker } from '../components/ImagePicker';
import { PriceTag } from '../components/PriceTag';
import { ReportModal } from '../components/ReportModal';
import { ShopPayQr } from '../components/ShopPayQr';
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
  const [reviewPhoto, setReviewPhoto] = useState<{ id: string; url: string } | null>(null);
  const [receiptPhoto, setReceiptPhoto] = useState<{ id: string; url: string } | null>(null);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [reviewErr, setReviewErr] = useState('');
  const [chatErr, setChatErr] = useState('');
  const [reportTarget, setReportTarget] = useState<{ type: 'BRANCH' | 'REVIEW'; id: string; name: string } | null>(null);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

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
    mutationFn: () => {
      const body = {
        rating,
        title: reviewTitle.trim() || undefined,
        body: reviewBody.trim() || undefined,
        mediaIds: reviewPhoto ? [reviewPhoto.id] : [],
        receiptMediaIds: receiptPhoto ? [receiptPhoto.id] : [],
      };
      return editingReviewId
        ? api(`/reviews/${editingReviewId}`, { method: 'PUT', body })
        : api(`/branches/${branchId}/reviews`, { method: 'POST', body });
    },
    onSuccess: () => {
      setEditingReviewId(null);
      setRating(5);
      setReviewTitle('');
      setReviewBody('');
      setReviewPhoto(null);
      setReceiptPhoto(null);
      setReviewErr('');
      queryClient.invalidateQueries({ queryKey: ['branch', branchId, 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['branch', idOrSlug] });
    },
    onError: (err) => setReviewErr(err instanceof ApiError ? err.message : 'Could not save review'),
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

  if (branch.isLoading) return <div className="h-64 rounded-xl bg-[var(--bg-raised)]" />;
  if (!branch.data) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-sm text-[var(--text-muted)]">
        Shop not found
      </div>
    );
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
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]">
              {b.merchant.logoUrl ? (
                <img src={b.merchant.logoUrl} alt={b.name} className="h-full w-full object-cover" />
              ) : (
                <Store className="h-6 w-6 text-[var(--text-muted)]" strokeWidth={1.5} />
              )}
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-medium text-[var(--text-primary)] sm:text-2xl">
                  {localizedName(locale, b.name, b.nameKm)}
                </h1>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${
                    b.isOpenNow ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'bg-[var(--bg-raised)] text-[var(--text-muted)]'
                  }`}
                >
                  {b.isOpenNow ? t(locale, 'openNow') : t(locale, 'closed')}
                </span>
                {b.verificationTier !== 'UNVERIFIED' && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--bg-raised)] px-2 py-0.5 text-xs font-medium text-[var(--accent-ink)]">
                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {b.verificationTier.replace(/_/g, ' ')}
                  </span>
                )}
              </div>
              <p className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                <span className="min-w-0 break-words">{b.addressLine}</span>
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
                {b.phone && (
                  <a href={`tel:${b.phone}`} className="tabular inline-flex items-center gap-1.5 hover:text-[var(--accent-ink)]">
                    <Phone className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {b.phone}
                  </a>
                )}
                {b.telegramUrl && (
                  <a
                    href={b.telegramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[var(--accent-ink)] hover:underline"
                  >
                    <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Telegram
                  </a>
                )}
                {b.ratingCount > 0 && (
                  <span className="tabular inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" strokeWidth={1.5} />
                    {b.ratingAvg} ({b.ratingCount} reviews)
                  </span>
                )}
              </div>
              {b.khqrPayload && <ShopPayQr payload={b.khqrPayload} shopName={b.name} />}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void startChat()}
                className="inline-flex h-9 flex-1 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#1A73E8] px-4 text-xs font-medium text-white hover:bg-[#1558D6] sm:flex-none"
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.5} />
                {t(locale, 'startChat')}
              </button>
              <button
                type="button"
                onClick={() => toggleBranch({ id: b.id, slug: b.slug, name: b.name, nameKm: b.nameKm })}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] transition-colors hover:text-rose-500"
                aria-label="Save shop"
                title="Save shop"
              >
                <Heart className={`h-4 w-4 ${isBranchSaved(b.id) ? 'fill-rose-500 text-rose-500' : ''}`} strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={async () => {
                  const url = window.location.href;
                  if (navigator.share) {
                    try {
                      await navigator.share({ title: b.name, url });
                      return;
                    } catch {
                      // Fall back to clipboard copy if user cancels or share fails.
                    }
                  }
                  try {
                    await navigator.clipboard.writeText(url);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  } catch {
                    // Ignore clipboard failures in restricted contexts.
                  }
                }}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] transition-colors hover:text-[var(--accent-ink)]"
                aria-label={copiedLink ? t(locale, 'brLinkCopied') : t(locale, 'brShareShop')}
                title={copiedLink ? t(locale, 'brLinkCopied') : t(locale, 'brShareShop')}
              >
                {copiedLink ? (
                  <Check className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.75} />
                ) : (
                  <Share2 className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
              <button
                type="button"
                onClick={() => (user ? setReportTarget({ type: 'BRANCH', id: b.id, name: b.name }) : navigate('/auth'))}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-muted)] transition-colors hover:text-rose-500"
                aria-label="Report shop"
                title="Report shop"
              >
                <Flag className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            {chatErr && <p className="text-xs text-rose-600 dark:text-rose-400">{chatErr}</p>}
          </div>
        </div>

        {b.hours.length > 0 && (
          <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
            <h2 className="mb-2 flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
              <Clock className="h-4 w-4" strokeWidth={1.5} />
              Opening hours (Phnom Penh time)
            </h2>
            <div className="flex flex-wrap gap-2 text-xs text-[var(--text-secondary)]">
              {b.hours.map((h, i) => (
                <span key={i} className="tabular rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-2.5 py-1">
                  <span className="font-medium text-[var(--text-primary)]">{DAYS[h.dayOfWeek]}</span> {formatMinuteOfDay(h.openMinute)}–
                  {formatMinuteOfDay(h.closeMinute)}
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
              className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--border-hairline)] border-l-2 border-l-amber-500 bg-[var(--bg-card)] p-4"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Percent className="h-4 w-4" strokeWidth={1.5} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                  {localizedName(locale, promo.title, promo.titleKm)}
                </div>
                <div className="truncate text-xs text-[var(--text-muted)]">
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
        <h2 className="text-lg font-medium text-[var(--text-primary)]">Products at this shop</h2>
        {listings.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-[var(--bg-raised)]" />
            ))}
          </div>
        ) : !allListings.length ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
            No active listings yet
          </div>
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
                    className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 transition-colors hover:border-[var(--accent)]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg-raised)]">
                        {thumb ? (
                          <img src={thumb} alt={l.product.nameEn} loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-ink)]">
                          {localizedName(locale, l.product.nameEn, l.product.nameKm)}
                        </div>
                        <span className={`mt-1 inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${badge.className}`}>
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
                  className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)] disabled:opacity-50"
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
          <h2 className="text-lg font-medium text-[var(--text-primary)]">Customer reviews ({reviews.data?.data.length ?? 0})</h2>
          {!reviews.data?.data.length ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 text-sm text-[var(--text-muted)]">
              No reviews yet. Be the first to review this shop
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.data.data.map((rev) => (
                <div key={rev.id} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[var(--text-primary)]">{rev.author.displayName}</span>
                      {rev.authenticityBadge !== 'NONE' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-ink)]">
                          <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
                          {rev.authenticityBadge.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="tabular inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-400" strokeWidth={1.5} />
                        {rev.rating}.0
                      </span>
                      {user?.id === rev.author.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReviewId(rev.id);
                              setRating(rev.rating);
                              setReviewTitle(rev.title ?? '');
                              setReviewBody(rev.body ?? '');
                            }}
                            aria-label="Edit my review"
                            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteReview.mutate(rev.id)}
                            aria-label="Delete my review"
                            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            user
                              ? setReportTarget({ type: 'REVIEW', id: rev.id, name: `review by ${rev.author.displayName}` })
                              : navigate('/auth')
                          }
                          aria-label="Report review"
                          title="Report review"
                          className="rounded-md p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Flag className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </div>
                  {rev.title && <div className="mt-1 text-sm font-medium text-[var(--text-primary)]">{rev.title}</div>}
                  {rev.body && <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{rev.body}</p>}
                  {!!rev.media?.length && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {rev.media.map((m) => (
                        <a key={m.media.url} href={m.media.url} target="_blank" rel="noreferrer">
                          <img
                            src={m.media.url}
                            alt="Review photo"
                            className="h-14 w-14 rounded-lg border border-[var(--border-hairline)] object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                  {rev.merchantReply && (
                    <div className="mt-3 rounded-lg bg-[var(--bg-raised)] p-3 text-xs text-[var(--text-secondary)]">
                      <span className="font-medium text-[var(--text-primary)]">Shop reply:</span> {rev.merchantReply}
                    </div>
                  )}
                  {canReplyReviews && replyingId !== rev.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingId(rev.id);
                        setReplyDraft(rev.merchantReply ?? '');
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-ink)] hover:underline"
                    >
                      <Reply className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {rev.merchantReply ? 'Edit reply' : 'Reply as shop'}
                    </button>
                  )}
                  {canReplyReviews && replyingId === rev.id && (
                    <div className="mt-3 flex gap-2">
                      <input
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder="Write your shop reply"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!replyDraft.trim() || replyToReview.isPending}
                        onClick={() => replyToReview.mutate({ reviewId: rev.id, reply: replyDraft.trim() })}
                        className="h-8 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
                      >
                        Send
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyingId(null)}
                        className="h-8 rounded-lg px-2 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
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
          className="min-w-0 space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 lg:col-span-5 lg:self-start"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">{editingReviewId ? 'Edit your review' : 'Write a review'}</h3>
            {editingReviewId && (
              <button
                type="button"
                onClick={() => {
                  setEditingReviewId(null);
                  setReviewTitle('');
                  setReviewBody('');
                  setReviewPhoto(null);
                  setReceiptPhoto(null);
                }}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} className="p-1" aria-label={`Rate ${n} stars`}>
                <Star
                  className={`h-5 w-5 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-[var(--text-muted)]/40'}`}
                  strokeWidth={1.5}
                />
              </button>
            ))}
          </div>
          <input
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            placeholder="Headline (optional)"
            className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
          <textarea
            value={reviewBody}
            onChange={(e) => setReviewBody(e.target.value)}
            rows={3}
            placeholder="Share price accuracy, product authenticity, or service"
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
          <ImagePicker value={reviewPhoto} onChange={setReviewPhoto} label="Public product photo (optional)" />
          <ImagePicker value={receiptPhoto} onChange={setReceiptPhoto} visibility="PRIVATE" label="Private receipt proof (optional)" />
          {reviewErr && <p className="text-xs text-rose-600 dark:text-rose-400">{reviewErr}</p>}
          <button
            type="submit"
            disabled={submitReview.isPending}
            className="h-9 w-full rounded-lg bg-[var(--text-primary)] text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
          >
            {submitReview.isPending ? 'Saving…' : editingReviewId ? 'Update review' : 'Submit review'}
          </button>
        </form>
      </section>
      {reportTarget && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          targetName={reportTarget.name}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
}
