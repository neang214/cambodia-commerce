import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { api, ApiError } from '../../lib/api';

interface ReportRow {
  id: string;
  targetType: 'USER' | 'BRANCH' | 'PRODUCT' | 'LISTING' | 'REVIEW' | 'MESSAGE';
  reason: string;
  details: string | null;
  status: string;
  priority: string;
  evidenceUrls?: string[];
  targetSnapshot: Record<string, unknown> | null;
  createdAt: string;
  reporter?: { displayName: string } | null;
}

const ACTION_FOR_TARGET: Record<ReportRow['targetType'], { action: string; label: string }> = {
  USER: { action: 'SUSPEND_USER', label: 'Suspend user' },
  BRANCH: { action: 'SUSPEND_BRANCH', label: 'Suspend shop' },
  PRODUCT: { action: 'REJECT_PRODUCT', label: 'Reject product' },
  LISTING: { action: 'DEACTIVATE_LISTING', label: 'Deactivate listing' },
  REVIEW: { action: 'HIDE_REVIEW', label: 'Hide review' },
  MESSAGE: { action: 'DELETE_MESSAGE', label: 'Delete message' },
};

function formatSnapshot(snapshot: Record<string, unknown> | null): { label: string; value: string }[] {
  if (!snapshot) return [];
  const entries: { label: string; value: string }[] = [];
  for (const [k, v] of Object.entries(snapshot)) {
    if (v == null || v === '') continue;
    if (typeof v === 'object' && !Array.isArray(v)) {
      const nested = Object.values(v as Record<string, unknown>)
        .filter((x) => x != null && x !== '')
        .join(' · ');
      if (nested) entries.push({ label: k, value: nested });
    } else {
      entries.push({ label: k, value: String(v) });
    }
  }
  return entries;
}

interface ModerationReportsTabProps {
  onToast: (msg: string) => void;
}

export function ModerationReportsTab({ onToast }: ModerationReportsTabProps) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'OPEN' | 'IN_REVIEW' | 'ACTION_TAKEN' | 'DISMISSED'>('OPEN');
  const [error, setError] = useState('');

  const reports = useQuery({
    queryKey: ['moderation', 'reports', status],
    queryFn: () => api<{ data: ReportRow[] }>('/moderation/reports', { query: { status, limit: 30 } }),
  });

  const resolve = useMutation({
    mutationFn: ({ id, action, dismiss }: { id: string; action: string; dismiss: boolean }) =>
      api(`/moderation/reports/${id}/resolve`, { method: 'POST', body: { action, dismiss } }),
    onSuccess: (_data, vars) => {
      setError('');
      onToast(vars.dismiss ? 'Report dismissed' : 'Moderation action applied');
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'reports'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not resolve report'),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as 'OPEN' | 'IN_REVIEW' | 'ACTION_TAKEN' | 'DISMISSED')}
          className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)]"
        >
          <option value="OPEN">Open reports</option>
          <option value="IN_REVIEW">In review</option>
          <option value="ACTION_TAKEN">Action taken</option>
          <option value="DISMISSED">Dismissed</option>
        </select>
        {error && <span className="text-xs text-rose-600 dark:text-rose-400">{error}</span>}
      </div>

      {reports.isLoading ? (
        <div className="h-32 rounded-xl bg-[var(--bg-raised)]" />
      ) : !reports.data?.data.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
          No reports in this queue
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
          {reports.data.data.map((r) => {
            const act = ACTION_FOR_TARGET[r.targetType];
            const open = r.status === 'OPEN' || r.status === 'IN_REVIEW';
            const snap = formatSnapshot(r.targetSnapshot);
            return (
              <div key={r.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[var(--text-primary)] px-2 py-0.5 text-xs font-medium text-[var(--bg-card)]">
                        {r.targetType}
                      </span>
                      <span className="text-sm font-medium text-[var(--text-primary)]">{r.reason.replace(/_/g, ' ')}</span>
                      {r.priority === 'HIGH' && (
                        <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                          High
                        </span>
                      )}
                    </div>
                    {r.details && <p className="text-xs text-[var(--text-secondary)]">Reporter note: {r.details}</p>}
                    <div className="text-xs text-[var(--text-muted)]">
                      Reported by {r.reporter?.displayName ?? 'User'} · {new Date(r.createdAt).toLocaleDateString()}
                    </div>
                  </div>

                  {open && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={resolve.isPending}
                        onClick={() => resolve.mutate({ id: r.id, action: act.action, dismiss: false })}
                        className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-700"
                      >
                        {act.label}
                      </button>
                      <button
                        type="button"
                        disabled={resolve.isPending}
                        onClick={() => resolve.mutate({ id: r.id, action: 'NONE', dismiss: true })}
                        className="h-8 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>

                {snap.length > 0 && (
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-3 py-2 text-xs">
                    <div className="mb-1 text-xs font-medium text-[var(--text-muted)]">Reported content</div>
                    <dl className="grid gap-1 sm:grid-cols-2">
                      {snap.map((item) => (
                        <div key={item.label} className="min-w-0">
                          <span className="font-medium text-[var(--text-secondary)]">{item.label}: </span>
                          <span className="break-words text-[var(--text-primary)]">{item.value}</span>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                {!!r.evidenceUrls?.length && (
                  <div className="flex flex-wrap gap-2">
                    {r.evidenceUrls.map((url, idx) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)]"
                      >
                        Evidence #{idx + 1}
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
