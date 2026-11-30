import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { formatPrimaryPrice } from '../lib/format';

interface PriceTagProps {
  priceUsd: string | number | null | undefined;
  priceKhr: number | null | undefined;
  originalUsd?: string | number | null;
  originalKhr?: number | null;
  size?: 'sm' | 'md' | 'lg';
}

export function PriceTag({ priceUsd, priceKhr, originalUsd, originalKhr, size = 'md' }: PriceTagProps) {
  const { currency } = useAuth();
  const { showSecondaryCurrency } = usePreferences();
  const current = formatPrimaryPrice(priceUsd, priceKhr, currency);
  const hasDiscount = originalUsd != null && priceUsd != null && Number(originalUsd) > Number(priceUsd);
  const orig = hasDiscount ? formatPrimaryPrice(originalUsd, originalKhr, currency) : null;

  const primaryClass = size === 'lg' ? 'text-xl font-medium' : size === 'sm' ? 'text-sm font-medium' : 'text-base font-medium';

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-baseline gap-2">
        <span className={`tabular ${primaryClass} truncate text-[var(--text-primary)]`}>{current.primary}</span>
        {orig && <span className="tabular truncate text-xs text-[var(--text-muted)] line-through">{orig.primary}</span>}
      </div>
      {showSecondaryCurrency && <span className="tabular truncate text-xs text-[var(--text-muted)]">{current.secondary}</span>}
    </div>
  );
}
