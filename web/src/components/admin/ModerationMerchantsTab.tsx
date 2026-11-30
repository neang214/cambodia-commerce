import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Check, ChevronDown, ChevronRight, ShieldAlert, Store } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { MerchantAccount, MerchantBranch, VerificationTier } from '../../types/api';

const STATUS_OPTIONS = ['PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED'] as const;
const TIERS: VerificationTier[] = ['UNVERIFIED', 'PHONE_VERIFIED', 'DOCUMENT_VERIFIED', 'SITE_VERIFIED'];

function MerchantBranchesDrawer({ merchantId, onToast }: { merchantId: string; onToast: (msg: string) => void }) {
  const queryClient = useQueryClient();
  const branches = useQuery({
    queryKey: ['merchants', merchantId, 'branches'],
    queryFn: () => api<{ data: MerchantBranch[] }>(`/merchants/${merchantId}/branches`),
  });

  const patchBranch = useMutation({
    mutationFn: ({ id, status, verificationTier }: { id: string; status?: 'ACTIVE' | 'SUSPENDED'; verificationTier?: VerificationTier }) =>
      api(`/moderation/branches/${id}`, { method: 'PATCH', body: { status, verificationTier } }),
    onSuccess: () => {
      onToast('Branch moderation state updated');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'branches'] });
    },
    onError: (err) => onToast(err instanceof ApiError ? err.message : 'Failed to update branch'),
  });

  if (branches.isLoading) return <div className="px-4 py-2 text-xs text-[var(--text-muted)]">Loading branches…</div>;
  const rows = branches.data?.data ?? [];
  if (!rows.length) return <div className="px-4 py-2 text-xs text-[var(--text-muted)]">No branches created yet</div>;

  return (
    <div className="mt-2 space-y-2 border-t border-[var(--border-hairline)] pt-2">
      {rows.map((b) => (
        <div
          key={b.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-3 py-2 text-xs"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
              <Store className="h-3.5 w-3.5 text-[var(--accent-ink)]" strokeWidth={1.5} />
              {b.name}
              <span className="rounded bg-[var(--bg-card)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                {b.status}
              </span>
            </div>
            <div className="truncate text-xs text-[var(--text-muted)]">{b.addressLine}</div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={b.verificationTier}
              onChange={(e) => patchBranch.mutate({ id: b.id, verificationTier: e.target.value as VerificationTier })}
              className="h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 text-xs text-[var(--text-primary)]"
            >
              {TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {tier}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => patchBranch.mutate({ id: b.id, status: b.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED' })}
              className={`h-8 rounded-md px-2.5 text-xs font-medium ${
                b.status === 'SUSPENDED'
                  ? 'bg-[#1A73E8] text-white hover:bg-[#1558D6]'
                  : 'border border-rose-500/40 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400'
              }`}
            >
              {b.status === 'SUSPENDED' ? 'Reinstate' : 'Suspend'}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ModerationMerchantsTab({ onToast }: { onToast: (msg: string) => void }) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('PENDING');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const merchants = useQuery({
    queryKey: ['moderation', 'merchants', statusFilter],
    queryFn: () => api<{ data: MerchantAccount[] }>('/moderation/merchants', { query: { status: statusFilter } }),
  });

  const updateMerchant = useMutation({
    mutationFn: ({
      id,
      status,
      verificationTier,
    }: {
      id: string;
      status?: 'PENDING' | 'ACTIVE' | 'SUSPENDED';
      verificationTier?: VerificationTier;
    }) => api(`/moderation/merchants/${id}`, { method: 'PATCH', body: { status, verificationTier } }),
    onSuccess: () => {
      onToast('Merchant status updated');
      void queryClient.invalidateQueries({ queryKey: ['moderation', 'merchants'] });
    },
    onError: (err) => onToast(err instanceof ApiError ? err.message : 'Could not update merchant'),
  });

  const rows = merchants.data?.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_OPTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
              statusFilter === s
                ? 'bg-[var(--text-primary)] text-[var(--bg-card)]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {merchants.isLoading ? (
        <div className="h-32 rounded-xl bg-[var(--bg-raised)]" />
      ) : !rows.length ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center text-sm text-[var(--text-muted)]">
          No {statusFilter.toLowerCase()} merchants right now
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
          {rows.map((m) => {
            const expanded = expandedId === m.id;
            return (
              <div key={m.id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : m.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] hover:bg-[var(--bg-raised)]"
                      title="Inspect branches"
                    >
                      {expanded ? (
                        <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </button>
                    {m.logoUrl ? (
                      <img
                        src={m.logoUrl}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-lg border border-[var(--border-hairline)] object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]">
                        <Building2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">{m.businessName}</div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Slug: <span className="font-mono">{m.slug}</span> · Tier: {m.verificationTier}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap shrink-0 items-center gap-2">
                    <select
                      value={m.verificationTier}
                      onChange={(e) => updateMerchant.mutate({ id: m.id, verificationTier: e.target.value as VerificationTier })}
                      className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                    >
                      {TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      ))}
                    </select>
                    {m.status !== 'ACTIVE' && (
                      <button
                        type="button"
                        disabled={updateMerchant.isPending}
                        onClick={() => updateMerchant.mutate({ id: m.id, status: 'ACTIVE' })}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1A73E8] px-3 text-xs font-medium text-white hover:bg-[#1558D6]"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Approve
                      </button>
                    )}
                    {m.status !== 'SUSPENDED' && m.status !== 'CLOSED' && (
                      <button
                        type="button"
                        disabled={updateMerchant.isPending}
                        onClick={() => updateMerchant.mutate({ id: m.id, status: 'SUSPENDED' })}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/40 px-3 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Suspend
                      </button>
                    )}
                  </div>
                </div>

                {expanded && <MerchantBranchesDrawer merchantId={m.id} onToast={onToast} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
