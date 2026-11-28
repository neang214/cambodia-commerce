import { useState, type FormEvent } from 'react';
import { Flag, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';

interface ReportModalProps {
  targetType: 'BRANCH' | 'PRODUCT' | 'LISTING' | 'REVIEW';
  targetId: string;
  targetName: string;
  onClose: () => void;
}

const REASONS = [
  ['WRONG_PRICE', 'Wrong or misleading price'],
  ['FAKE_LISTING', 'Fake listing or shop'],
  ['COUNTERFEIT', 'Counterfeit product'],
  ['EXPIRED_PRODUCT', 'Expired product'],
  ['SCAM', 'Suspected scam'],
  ['SPAM', 'Spam'],
  ['INAPPROPRIATE_CONTENT', 'Inappropriate content'],
  ['OTHER', 'Other'],
] as const;

export function ReportModal({ targetType, targetId, targetName, onClose }: ReportModalProps) {
  const [reason, setReason] = useState<string>('WRONG_PRICE');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/reports', {
        method: 'POST',
        body: { targetType, targetId, reason, details: details.trim() || undefined },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit report');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
            <Flag className="h-4 w-4 text-rose-600" />
            Report {targetName}
          </h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="space-y-4 pt-4 text-center">
            <p className="text-sm text-zinc-700">Thank you. Our moderation team will review your report.</p>
            <button type="button" onClick={onClose} className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white">
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3 pt-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-900"
              >
                {REASONS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">Details (optional)</label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe what is wrong…"
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? 'Submitting…' : 'Submit report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
