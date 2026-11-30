import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { ImagePicker } from '../ImagePicker';
import type { MerchantBranch } from '../../types/api';

interface VerificationRow {
  id: string;
  type: string;
  status: string;
  submitterNote: string | null;
  reviewNote: string | null;
  createdAt: string;
}

interface VerificationPanelProps {
  merchantId: string;
  branches: MerchantBranch[] | undefined;
  onToast: (msg: string) => void;
}

export function VerificationPanel({ merchantId, branches, onToast }: VerificationPanelProps) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<'MERCHANT_IDENTITY' | 'BUSINESS_LICENSE' | 'BRANCH_LOCATION'>('BUSINESS_LICENSE');
  const [branchId, setBranchId] = useState('');
  const [docType, setDocType] = useState('BUSINESS_REGISTRATION');
  const [doc, setDoc] = useState<{ id: string; url: string } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const requests = useQuery({
    queryKey: ['merchants', merchantId, 'verifications'],
    queryFn: () => api<{ data: VerificationRow[] }>(`/merchants/${merchantId}/verifications`),
    enabled: Boolean(merchantId),
  });

  const submit = useMutation({
    mutationFn: () => {
      if (!doc) throw new Error('Upload a verification document first');
      return api('/verifications', {
        method: 'POST',
        body: {
          type,
          merchantId,
          branchId: type === 'BRANCH_LOCATION' ? branchId || branches?.[0]?.id : undefined,
          submitterNote: note.trim() || undefined,
          documents: [{ mediaId: doc.id, type: docType }],
        },
      });
    },
    onSuccess: () => {
      setDoc(null);
      setNote('');
      setError('');
      onToast('Verification request submitted');
      void queryClient.invalidateQueries({ queryKey: ['merchants', merchantId, 'verifications'] });
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof Error ? err.message : 'Submission failed'),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate();
  };

  return (
    <section className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-base font-medium text-[var(--text-primary)]">
          <ShieldCheck className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
          Business &amp; store verification
        </h2>
        <p className="text-xs text-[var(--text-muted)]">Upload private documents for moderator review to earn verified badges</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as 'MERCHANT_IDENTITY' | 'BUSINESS_LICENSE' | 'BRANCH_LOCATION')}
            className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="BUSINESS_LICENSE">Business License</option>
            <option value="MERCHANT_IDENTITY">Owner Identity (ID / Passport)</option>
            <option value="BRANCH_LOCATION">Storefront / Branch Location</option>
          </select>

          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="BUSINESS_REGISTRATION">Business Registration</option>
            <option value="TAX_CERTIFICATE">Tax Certificate</option>
            <option value="NATIONAL_ID">National ID</option>
            <option value="PASSPORT">Passport</option>
            <option value="STORE_PHOTO">Storefront Photo</option>
          </select>
        </div>

        {type === 'BRANCH_LOCATION' && !!branches?.length && (
          <select
            value={branchId || branches[0]?.id}
            onChange={(e) => setBranchId(e.target.value)}
            className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                Branch: {b.name}
              </option>
            ))}
          </select>
        )}

        <ImagePicker value={doc} onChange={setDoc} visibility="PRIVATE" label="Private verification document" />

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Notes for reviewer (optional)"
          className="h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-primary)]"
        />

        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <button
          type="submit"
          disabled={submit.isPending}
          className="h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)] hover:opacity-90 disabled:opacity-50"
        >
          {submit.isPending ? 'Submitting…' : 'Submit for review'}
        </button>
      </form>

      {!!requests.data?.data.length && (
        <ul className="divide-y divide-[var(--border-hairline)]">
          {requests.data.data.map((r) => (
            <li key={r.id} className="py-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--text-primary)]">{r.type.replace(/_/g, ' ')}</span>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                    r.status === 'APPROVED'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                      : r.status === 'REJECTED'
                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {r.status.replace(/_/g, ' ')}
                </span>
              </div>
              {r.reviewNote && <p className="mt-1 text-[var(--text-secondary)]">Reviewer note: {r.reviewNote}</p>}
              <div className="tabular mt-0.5 text-[var(--text-muted)]">Submitted {new Date(r.createdAt).toLocaleDateString()}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
