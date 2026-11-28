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

  const primaryClass =
    size === 'lg' ? 'text-xl font-bold' : size === 'sm' ? 'text-sm font-bold' : 'text-base font-bold';

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-baseline gap-1.5">
        <span className={`${primaryClass} truncate text-emerald-700`}>{current.primary}</span>
        {orig && <span className="truncate text-xs text-slate-400 line-through">{orig.primary}</span>}
      </div>
      {showSecondaryCurrency && <span className="truncate text-[11px] text-slate-500">{current.secondary}</span>}
    </div>
  );
}
