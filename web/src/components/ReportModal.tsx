import { useState, type FormEvent } from 'react';
import { Flag, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { ImagePicker } from './ImagePicker';

interface ReportModalProps {
  targetType: 'USER' | 'BRANCH' | 'PRODUCT' | 'LISTING' | 'REVIEW' | 'MESSAGE';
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
  const [reason, setReason] = useState<string>(
    targetType === 'REVIEW' || targetType === 'MESSAGE' || targetType === 'USER' ? 'INAPPROPRIATE_CONTENT' : 'WRONG_PRICE',
  );
  const [details, setDetails] = useState('');
  const [evidence, setEvidence] = useState<{ id: string; url: string } | null>(null);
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
        body: {
          targetType,
          targetId,
          reason,
          details: details.trim() || undefined,
          ...(evidence ? { evidenceMediaIds: [evidence.id] } : {}),
        },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit report');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-none">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <Flag className="h-4 w-4 text-rose-500" strokeWidth={1.5} />
            Report {targetName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {done ? (
          <div className="space-y-4 pt-4 text-center">
            <p className="text-sm text-[var(--text-secondary)]">Thank you. Our moderation team will review your report</p>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-card)]"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3 pt-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-xs font-medium text-[var(--text-primary)]"
              >
                {REASONS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">Details (optional)</label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe what is wrong"
                className="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </div>

            <ImagePicker value={evidence} onChange={setEvidence} label="Attach screenshot / photo (optional)" />

            {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-9 rounded-lg bg-rose-600 px-4 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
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
