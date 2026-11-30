import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Reply, ShieldCheck, Star } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { BranchReview } from '../../types/api';

interface MerchantReviewRow extends BranchReview {
  branch: { id: string; name: string; nameKm: string | null; slug: string };
}

interface MerchantReviewsPanelProps {
  merchantId: string;
  onToast: (msg: string) => void;
}

export function MerchantReviewsPanel({ merchantId, onToast }: MerchantReviewsPanelProps) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'unreplied' | 'all'>('unreplied');
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [error, setError] = useState('');

  const reviews = useQuery({
    queryKey: ['merchants', merchantId, 'reviews', filter],
    queryFn: () => api<{ data: MerchantReviewRow[] }>(`/merchants/${merchantId}/reviews`, { query: { filter, limit: 50 } }),
    enabled: Boolean(merchantId),
  });

  const sendReply = useMutation({
    mutationFn: ({ reviewId, reply }: { reviewId: string; reply: string }) =>
      api(`/reviews/${reviewId}/reply`, { method: 'PUT', body: { reply } }),
    onSuccess: () => {
      setReplyingId(null);
      setReplyDraft('');
      setError('');
      onToast('Reply posted');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'reviews'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not post reply'),
  });

  return (
    <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-medium text-[var(--text-primary)]">
            <MessageSquare className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
            Customer reviews
          </h2>
          <p className="text-xs text-[var(--text-muted)]">Respond to shopper feedback across all your storefronts</p>
        </div>

        <div className="flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 text-xs font-medium">
          {(
            [
              ['unreplied', 'Needs reply'],
              ['all', 'All reviews'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1 transition-colors ${
                filter === key
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {reviews.isError ? (
        <p className="text-xs text-[var(--text-muted)]">You need REPLY_REVIEWS permission to view and reply to reviews</p>
      ) : reviews.isLoading ? (
        <div className="h-32 rounded-xl bg-[var(--bg-raised)]" />
      ) : !reviews.data?.data.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 p-8 text-center text-sm text-[var(--text-muted)]">
          {filter === 'unreplied' ? 'All customer reviews have been answered' : 'No reviews published yet'}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)]">
          {reviews.data.data.map((rev) => (
            <div key={rev.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">{rev.author.displayName}</span>
                  <Link
                    to={`/branches/${rev.branch.slug}`}
                    className="rounded-full bg-[var(--bg-raised)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-ink)]"
                  >
                    {rev.branch.name}
                  </Link>
                  {rev.authenticityBadge !== 'NONE' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-ink)]">
                      <ShieldCheck className="h-3 w-3" strokeWidth={1.75} />
                      {rev.authenticityBadge.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="tabular inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                    <Star className="h-3.5 w-3.5 fill-amber-400" strokeWidth={1.5} />
                    {rev.rating}.0
                  </span>
                  <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                </div>
              </div>

              {rev.title && <div className="text-sm font-medium text-[var(--text-primary)]">{rev.title}</div>}
              {rev.body && <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{rev.body}</p>}

              {rev.merchantReply && (
                <div className="rounded-lg bg-[var(--bg-raised)] p-3 text-xs text-[var(--text-secondary)]">
                  <span className="font-medium text-[var(--text-primary)]">Your reply:</span> {rev.merchantReply}
                </div>
              )}

              {replyingId === rev.id ? (
                <div className="flex gap-2 pt-1">
                  <input
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder="Write your shop reply…"
                    className="h-8 min-w-0 flex-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!replyDraft.trim() || sendReply.isPending}
                    onClick={() => sendReply.mutate({ reviewId: rev.id, reply: replyDraft.trim() })}
                    className="h-8 rounded-full bg-[#1A73E8] px-3.5 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
                  >
                    Send
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyingId(null)}
                    className="h-8 rounded-full px-2.5 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setReplyingId(rev.id);
                    setReplyDraft(rev.merchantReply ?? '');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-ink)] hover:underline"
                >
                  <Reply className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {rev.merchantReply ? 'Edit reply' : 'Reply as shop'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
