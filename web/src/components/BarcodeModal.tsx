import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanBarcode, Search, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';

interface BarcodeModalProps {
  onClose: () => void;
}

export function BarcodeModal({ onClose }: BarcodeModalProps) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/\s+/g, '');
    if (!/^\d{8,14}$/.test(cleaned)) {
      setError('Enter an 8 to 14 digit barcode (EAN-8, UPC-A, EAN-13, or GTIN-14)');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const product = await api<{ slug: string }>(`/products/barcode/${cleaned}`, { auth: false });
      onClose();
      navigate(`/products/${product.slug}`);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'No product found with this barcode' : 'Lookup failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-none">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <ScanBarcode className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
            Barcode lookup
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3 pt-4">
          <p className="text-xs text-[var(--text-muted)]">Enter an 8 to 14 digit barcode to open its price comparison page</p>
          <input
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="8850123456789"
            inputMode="numeric"
            className="tabular h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !code.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1A73E8] px-4 text-xs font-medium text-white hover:bg-[#1558D6] disabled:opacity-50"
            >
              <Search className="h-4 w-4" strokeWidth={1.5} />
              {busy ? 'Looking up…' : 'Find product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
