import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ExternalLink, FileText, X } from 'lucide-react';
import { api, ApiError } from '../../lib/api';

interface VerificationItem {
  id: string;
  type: string;
  status: string;
  submitterNote: string | null;
  createdAt: string;
  merchant: { id: string; businessName: string; status: string };
  branch?: { id: string; name: string } | null;
  documents: { id: string; type: string; mediaId: string }[];
}

interface ModerationVerificationsTabProps {
  onToast: (msg: string) => void;
}

export function ModerationVerificationsTab({ onToast }: ModerationVerificationsTabProps) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [error, setError] = useState('');

  const requests = useQuery({
    queryKey: ['moderation', 'verifications', status],
    queryFn: () => api<{ data: VerificationItem[] }>('/moderation/verifications', { query: { status, limit: 30 } }),
  });

  const decide = useMutation({
    mutationFn: ({ id, next }: { id: string; next: 'APPROVED' | 'REJECTED' | 'NEEDS_MORE_INFO' }) =>
      api(`/moderation/verifications/${id}/decide`, { method: 'POST', body: { status: next } }),
    onSuccess: (_data, vars) => {
      setError('');
      onToast(`Verification marked ${vars.next.toLowerCase().replace(/_/g, ' ')}`);
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'verifications'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Decision failed'),
  });

  const openDocument = async (mediaId: string) => {
    try {
      const { url } = await api<{ url: string }>(`/media/${mediaId}/url`);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not open document');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as 'PENDING' | 'APPROVED' | 'REJECTED')}
          className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)]"
        >
          <option value="PENDING">Pending review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        {error && <span className="text-xs text-rose-600 dark:text-rose-400">{error}</span>}
      </div>

      {requests.isLoading ? (
        <div className="h-32 rounded-xl bg-[var(--bg-raised)]" />
      ) : !requests.data?.data.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
          No {status.toLowerCase()} verification requests
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
          {requests.data.data.map((r) => (
            <div key={r.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">
                    {r.merchant.businessName}
                    {r.branch ? ` · ${r.branch.name}` : ''}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {r.type.replace(/_/g, ' ')} · Submitted {new Date(r.createdAt).toLocaleDateString()}
                  </div>
                  {r.submitterNote && <p className="mt-1 text-xs text-[var(--text-secondary)]">&ldquo;{r.submitterNote}&rdquo;</p>}
                </div>

                {status === 'PENDING' && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={decide.isPending}
                      onClick={() => decide.mutate({ id: r.id, next: 'APPROVED' })}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6]"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={decide.isPending}
                      onClick={() => decide.mutate({ id: r.id, next: 'NEEDS_MORE_INFO' })}
                      className="h-8 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                    >
                      More info
                    </button>
                    <button
                      type="button"
                      disabled={decide.isPending}
                      onClick={() => decide.mutate({ id: r.id, next: 'REJECTED' })}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/40 px-3 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Reject
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {r.documents.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => void openDocument(d.mediaId)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-ink)]"
                  >
                    <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {d.type.replace(/_/g, ' ')}
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
