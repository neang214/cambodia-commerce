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
      setError('Enter an 8 to 14 digit barcode (EAN-8, UPC-A, EAN-13, or GTIN-14).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const product = await api<{ slug: string }>(`/products/barcode/${cleaned}`, { auth: false });
      onClose();
      navigate(`/products/${product.slug}`);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'No product found with this barcode.' : 'Lookup failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
            <ScanBarcode className="h-4 w-4 text-teal-700" />
            Barcode Lookup
          </h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3 pt-4">
          <p className="text-xs text-zinc-500">Enter a product barcode number to jump directly to its price comparison page.</p>
          <input
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. 8850123456789"
            inputMode="numeric"
            className="tabular w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm tracking-wider text-zinc-900 focus:border-teal-600 focus:outline-none"
          />
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !code.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              {busy ? 'Looking up…' : 'Find product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
