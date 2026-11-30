import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, MapPin, X } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { formatKhr, formatUsd } from '../../lib/format';
import type { Currency } from '../../types/api';

interface SavedLocation {
  id: string;
  label: string;
  addressText?: string | null;
}

interface AlertModalProps {
  productId: string;
  productName: string;
  currentPriceUsd?: number;
  currentPriceKhr?: number;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}

export function AlertModal({ productId, productName, currentPriceUsd, currentPriceKhr, onClose, onSuccess }: AlertModalProps) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<'PRICE_DROP' | 'TARGET_PRICE' | 'RESTOCK'>('PRICE_DROP');
  const [targetCurrency, setTargetCurrency] = useState<Currency>('USD');
  const [targetPrice, setTargetPrice] = useState(currentPriceUsd ? String(Math.max(1, Number((currentPriceUsd * 0.9).toFixed(2)))) : '');
  const [savedLocationId, setSavedLocationId] = useState('');
  const [maxDistanceM, setMaxDistanceM] = useState('5000');
  const [error, setError] = useState('');

  const locations = useQuery({
    queryKey: ['me', 'locations'],
    queryFn: () => api<{ data: SavedLocation[] }>('/me/locations'),
    staleTime: 60_000,
  });

  const submit = useMutation({
    mutationFn: () =>
      api('/me/alerts', {
        method: 'POST',
        body: {
          productId,
          type,
          ...(type === 'TARGET_PRICE' ? { targetCurrency, targetPrice: Number(targetPrice) } : {}),
          ...(savedLocationId ? { savedLocationId, maxDistanceM: Number(maxDistanceM) || 5000 } : {}),
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['me', 'alerts'] });
      onSuccess(
        type === 'TARGET_PRICE'
          ? `Target alert set (${targetCurrency === 'KHR' ? formatKhr(Number(targetPrice)) : formatUsd(Number(targetPrice))})`
          : type === 'RESTOCK'
            ? 'Restock alert active'
            : 'Price-drop alert active',
      );
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not save alert'),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (type === 'TARGET_PRICE' && (!targetPrice || Number(targetPrice) <= 0)) {
      setError('Enter a target price above 0.');
      return;
    }
    setError('');
    submit.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-none">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <Bell className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-sm font-medium text-[var(--text-primary)]">Create price or stock alert</h2>
              <p className="line-clamp-1 text-xs text-[var(--text-muted)]">{productName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-1">
            {(['PRICE_DROP', 'TARGET_PRICE', 'RESTOCK'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setType(opt)}
                className={`h-8 rounded-md font-medium transition-colors ${
                  type === opt
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt === 'PRICE_DROP' ? 'Any drop' : opt === 'TARGET_PRICE' ? 'Target price' : 'Back in stock'}
              </button>
            ))}
          </div>

          {type === 'TARGET_PRICE' && (
            <div className="space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3">
              <label className="block font-medium text-[var(--text-secondary)]">
                Notify when price drops to or below:
                {currentPriceUsd !== undefined && (
                  <span className="ml-1 text-[var(--text-muted)]">
                    (Best: {formatUsd(currentPriceUsd)}
                    {currentPriceKhr ? ` / ${formatKhr(currentPriceKhr)}` : ''})
                  </span>
                )}
              </label>
              <div className="flex gap-2">
                <select
                  value={targetCurrency}
                  onChange={(e) => {
                    const nextCur = e.target.value as Currency;
                    setTargetCurrency(nextCur);
                    if (nextCur === 'KHR' && currentPriceKhr) {
                      setTargetPrice(String(Math.round((currentPriceKhr * 0.9) / 100) * 100));
                    } else if (nextCur === 'USD' && currentPriceUsd) {
                      setTargetPrice(String(Math.max(1, Number((currentPriceUsd * 0.9).toFixed(2)))));
                    }
                  }}
                  className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 font-medium text-[var(--text-primary)]"
                >
                  <option value="USD">USD ($)</option>
                  <option value="KHR">KHR (៛)</option>
                </select>
                <input
                  type="number"
                  step={targetCurrency === 'USD' ? '0.01' : '100'}
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(e.target.value)}
                  placeholder={targetCurrency === 'USD' ? '25.00' : '100000'}
                  className="tabular h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
          )}

          {locations.data && locations.data.data.length > 0 && (
            <div className="space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3">
              <label className="flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                <MapPin className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
                Filter by saved neighborhood (optional)
              </label>
              <div className="flex gap-2">
                <select
                  value={savedLocationId}
                  onChange={(e) => setSavedLocationId(e.target.value)}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-[var(--text-primary)]"
                >
                  <option value="">Anywhere in Cambodia</option>
                  {locations.data.data.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label}
                    </option>
                  ))}
                </select>
                {savedLocationId && (
                  <select
                    value={maxDistanceM}
                    onChange={(e) => setMaxDistanceM(e.target.value)}
                    className="h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-[var(--text-primary)]"
                  >
                    <option value="2000">2 km</option>
                    <option value="5000">5 km</option>
                    <option value="10000">10 km</option>
                    <option value="25000">25 km</option>
                  </select>
                )}
              </div>
            </div>
          )}

          {error && <p className="font-medium text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[var(--border-hairline)] px-3 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submit.isPending}
              className="h-9 rounded-lg bg-[#0F766E] px-4 font-medium text-white hover:bg-[#0D5E57] disabled:opacity-50"
            >
              {submit.isPending ? 'Saving…' : 'Activate alert'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
