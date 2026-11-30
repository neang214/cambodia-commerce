import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ExternalLink, X } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { formatUsd } from '../../lib/format';

interface PriceVoteRow {
  id: string;
  type: 'VERIFIED' | 'OUTDATED' | 'WRONG_PRICE' | 'OUT_OF_STOCK';
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  reportedPriceUsd: string | null;
  note: string | null;
  photoMediaId?: string | null;
  createdAt: string;
  user: { id: string; displayName: string };
  listing: {
    id: string;
    priceUsd: string;
    product: { nameEn: string; slug: string };
    branch: { id: string; name: string };
  };
}

interface ModerationPriceVotesTabProps {
  onToast: (msg: string) => void;
}

export function ModerationPriceVotesTab({ onToast }: ModerationPriceVotesTabProps) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'PENDING' | 'ACCEPTED' | 'REJECTED'>('PENDING');
  const [error, setError] = useState('');

  const votes = useQuery({
    queryKey: ['moderation', 'price-votes', status],
    queryFn: () => api<{ data: PriceVoteRow[] }>('/moderation/price-votes', { query: { status, limit: 30 } }),
  });

  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'ACCEPTED' | 'REJECTED' }) =>
      api(`/moderation/price-votes/${id}`, { method: 'POST', body: { decision } }),
    onSuccess: (_data, vars) => {
      setError('');
      onToast(vars.decision === 'ACCEPTED' ? 'Price dispute accepted' : 'Price dispute rejected');
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'price-votes'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not review price vote'),
  });

  const openPhoto = async (mediaId: string) => {
    try {
      const { url } = await api<{ url: string }>(`/media/${mediaId}/url`);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not open proof photo');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as 'PENDING' | 'ACCEPTED' | 'REJECTED')}
          className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)]"
        >
          <option value="PENDING">Pending disputes</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="REJECTED">Rejected</option>
        </select>
        {error && <span className="text-xs text-rose-600 dark:text-rose-400">{error}</span>}
      </div>

      {votes.isLoading ? (
        <div className="h-32 rounded-xl bg-[var(--bg-raised)]" />
      ) : !votes.data?.data.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
          No {status.toLowerCase()} price reports
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
          {votes.data.data.map((v) => (
            <div key={v.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    {v.type.replace(/_/g, ' ')}
                  </span>
                  <span className="truncate text-sm font-medium text-[var(--text-primary)]">{v.listing.product.nameEn}</span>
                  <span className="text-xs text-[var(--text-muted)]">· {v.listing.branch.name}</span>
                </div>
                <div className="tabular text-xs text-[var(--text-secondary)]">
                  Listed price: {formatUsd(v.listing.priceUsd)}
                  {v.reportedPriceUsd ? ` · Reported: ${formatUsd(v.reportedPriceUsd)}` : ''}
                </div>
                {v.note && <p className="text-xs text-[var(--text-secondary)]">&ldquo;{v.note}&rdquo;</p>}
                <div className="text-xs text-[var(--text-muted)]">
                  Reported by {v.user.displayName} · {new Date(v.createdAt).toLocaleDateString()}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {v.photoMediaId && (
                  <button
                    type="button"
                    onClick={() => void openPhoto(v.photoMediaId!)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                  >
                    Photo
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                )}
                {status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      disabled={decide.isPending}
                      onClick={() => decide.mutate({ id: v.id, decision: 'ACCEPTED' })}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6]"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={decide.isPending}
                      onClick={() => decide.mutate({ id: v.id, decision: 'REJECTED' })}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/40 px-3 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
