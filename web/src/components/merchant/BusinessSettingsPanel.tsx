import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Building2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { ImagePicker } from '../ImagePicker';
import type { MerchantAccount } from '../../types/api';

interface MerchantDetail extends MerchantAccount {
  description: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  membership: { isOwner: boolean };
}

interface BusinessSettingsPanelProps {
  merchantId: string;
  onToast: (msg: string) => void;
  onCloseBusiness: (merchantId: string) => void;
  closing: boolean;
}

export function BusinessSettingsPanel({ merchantId, onToast, onCloseBusiness, closing }: BusinessSettingsPanelProps) {
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ['merchant', merchantId, 'detail'],
    queryFn: () => api<MerchantDetail>(`/merchants/${merchantId}`),
    enabled: Boolean(merchantId),
  });

  const [draft, setDraft] = useState<{
    id: string;
    businessName: string;
    businessNameKm: string;
    description: string;
    contactPhone: string;
    contactEmail: string;
    logo: { id: string; url: string } | null;
  } | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [error, setError] = useState('');

  const m = detail.data;
  const form =
    draft && draft.id === merchantId
      ? draft
      : {
          id: merchantId,
          businessName: m?.businessName ?? '',
          businessNameKm: m?.businessNameKm ?? '',
          description: m?.description ?? '',
          contactPhone: m?.contactPhone ?? '',
          contactEmail: m?.contactEmail ?? '',
          logo: null as { id: string; url: string } | null,
        };

  const setField = (patch: Partial<typeof form>) => setDraft({ ...form, ...patch });

  const save = useMutation({
    mutationFn: () =>
      api(`/merchants/${merchantId}`, {
        method: 'PATCH',
        body: {
          businessName: form.businessName.trim() || undefined,
          businessNameKm: form.businessNameKm.trim() || null,
          description: form.description.trim() || null,
          contactPhone: form.contactPhone.trim() || null,
          contactEmail: form.contactEmail.trim() || null,
          ...(form.logo ? { logoMediaId: form.logo.id } : {}),
        },
      }),
    onSuccess: () => {
      setError('');
      setDraft(null);
      onToast('Business profile saved');
      void queryClient.invalidateQueries({ queryKey: ['merchants', 'mine'] });
      void queryClient.invalidateQueries({ queryKey: ['merchant', merchantId, 'detail'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not update business profile'),
  });

  if (detail.isLoading) return <div className="h-48 rounded-xl bg-[var(--bg-raised)]" />;
  if (!m) return null;

  const isOwner = m.membership?.isOwner;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.businessName.trim()) return;
    save.mutate();
  };

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
        <div>
          <h2 className="flex items-center gap-2 text-base font-medium text-[var(--text-primary)]">
            <Building2 className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
            Business profile
          </h2>
          <p className="text-xs text-[var(--text-muted)]">Update your public storefront name, logo, description, and contact info</p>
        </div>

        {!isOwner ? (
          <p className="text-xs text-[var(--text-muted)]">Only the business owner can edit business profile details</p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">Business name (EN)</label>
                <input
                  required
                  value={form.businessName}
                  onChange={(e) => setField({ businessName: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">Business name (Khmer)</label>
                <input
                  value={form.businessNameKm}
                  onChange={(e) => setField({ businessNameKm: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">Contact phone</label>
                <input
                  value={form.contactPhone}
                  onChange={(e) => setField({ contactPhone: e.target.value })}
                  placeholder="012345678"
                  className="tabular h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">Contact email</label>
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => setField({ contactEmail: e.target.value })}
                  placeholder="shop@example.com"
                  className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setField({ description: e.target.value })}
                placeholder="Tell shoppers what you specialize in…"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <ImagePicker value={form.logo} onChange={(logo) => setField({ logo })} label="Replace business logo" />

            {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={save.isPending}
              className="h-9 rounded-full bg-[#1A73E8] px-5 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
            >
              {save.isPending ? 'Saving…' : 'Save business profile'}
            </button>
          </form>
        )}
      </section>

      {isOwner && (
        <section className="space-y-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" strokeWidth={1.75} />
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Close business</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Closing permanently deactivates all branches, listings, promotions, and staff access for {m.businessName}.
              </p>
            </div>
          </div>

          {!confirmClose ? (
            <button
              type="button"
              onClick={() => setConfirmClose(true)}
              className="h-8 rounded-full border border-rose-500/40 px-4 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
            >
              Close business…
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={closing}
                onClick={() => onCloseBusiness(merchantId)}
                className="h-8 rounded-full bg-rose-600 px-4 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {closing ? 'Closing…' : 'Confirm permanent closure'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClose(false)}
                className="h-8 rounded-full px-3 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
              >
                Cancel
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
