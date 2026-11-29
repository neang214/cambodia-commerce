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

  if (branches.isLoading) return <div className="px-4 py-2 text-xs text-zinc-400">Loading branches…</div>;
  const rows = branches.data?.data ?? [];
  if (!rows.length) return <div className="px-4 py-2 text-xs text-zinc-400">No branches created yet.</div>;

  return (
    <div className="mt-2 space-y-2 border-t border-zinc-100 pt-2">
      {rows.map((b) => (
        <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-xs">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-semibold text-zinc-800">
              <Store className="h-3.5 w-3.5 text-teal-700" />
              {b.name}
              <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">{b.status}</span>
            </div>
            <div className="truncate text-[11px] text-zinc-500">{b.addressLine}</div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={b.verificationTier}
              onChange={(e) => patchBranch.mutate({ id: b.id, verificationTier: e.target.value as VerificationTier })}
              className="rounded border border-zinc-200 bg-white px-2 py-1 text-[11px]"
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
              className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                b.status === 'SUSPENDED'
                  ? 'bg-teal-700 text-white hover:bg-teal-800'
                  : 'border border-rose-200 text-rose-700 hover:bg-rose-50'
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
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === s ? 'bg-zinc-900 text-white' : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {merchants.isLoading ? (
        <div className="h-32 animate-pulse rounded-xl bg-zinc-200/70" />
      ) : !rows.length ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
          No {statusFilter.toLowerCase()} merchants right now.
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/90 bg-white">
          {rows.map((m) => {
            const expanded = expandedId === m.id;
            return (
              <div key={m.id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : m.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-50"
                      title="Inspect branches"
                    >
                      {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    {m.logoUrl ? (
                      <img src={m.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-zinc-200 object-cover" />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50">
                        <Building2 className="h-4 w-4 text-zinc-400" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-zinc-900">{m.businessName}</div>
                      <div className="text-xs text-zinc-500">
                        Slug: <span className="font-mono">{m.slug}</span> · Tier: {m.verificationTier}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap shrink-0 items-center gap-2">
                    <select
                      value={m.verificationTier}
                      onChange={(e) => updateMerchant.mutate({ id: m.id, verificationTier: e.target.value as VerificationTier })}
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium"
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
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                    )}
                    {m.status !== 'SUSPENDED' && m.status !== 'CLOSED' && (
                      <button
                        type="button"
                        disabled={updateMerchant.isPending}
                        onClick={() => updateMerchant.mutate({ id: m.id, status: 'SUSPENDED' })}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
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
