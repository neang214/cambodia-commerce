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
    <section className="space-y-5 rounded-xl border border-zinc-200/90 bg-white p-5 sm:p-6">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-zinc-900">
          <ShieldCheck className="h-4 w-4 text-teal-700" />
          Business &amp; Store Verification
        </h2>
        <p className="text-xs text-zinc-500">Upload private documents for moderator review to earn Verified badges.</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as 'MERCHANT_IDENTITY' | 'BUSINESS_LICENSE' | 'BRANCH_LOCATION')}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="BUSINESS_LICENSE">Business License</option>
            <option value="MERCHANT_IDENTITY">Owner Identity (ID / Passport)</option>
            <option value="BRANCH_LOCATION">Storefront / Branch Location</option>
          </select>

          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium"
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
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium"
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
          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs"
        />

        {error && <p className="text-xs text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={submit.isPending}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          {submit.isPending ? 'Submitting…' : 'Submit for review'}
        </button>
      </form>

      {!!requests.data?.data.length && (
        <ul className="divide-y divide-zinc-100">
          {requests.data.data.map((r) => (
            <li key={r.id} className="py-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-900">{r.type.replace(/_/g, ' ')}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    r.status === 'APPROVED'
                      ? 'bg-teal-50 text-teal-700'
                      : r.status === 'REJECTED'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {r.status.replace(/_/g, ' ')}
                </span>
              </div>
              {r.reviewNote && <p className="mt-1 text-zinc-600">Reviewer note: {r.reviewNote}</p>}
              <div className="tabular mt-0.5 text-zinc-400">Submitted {new Date(r.createdAt).toLocaleDateString()}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
