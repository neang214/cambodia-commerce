import { useAuth } from '../context/AuthContext';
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
  const current = formatPrimaryPrice(priceUsd, priceKhr, currency);
  const hasDiscount =
    originalUsd != null && priceUsd != null && Number(originalUsd) > Number(priceUsd);
  const orig = hasDiscount ? formatPrimaryPrice(originalUsd, originalKhr, currency) : null;

  const primaryClass =
    size === 'lg' ? 'text-xl font-bold' : size === 'sm' ? 'text-sm font-semibold' : 'text-base font-bold';

  return (
    <div className="flex flex-col">
      <div className="flex items-baseline gap-2">
        <span className={`${primaryClass} text-emerald-700`}>{current.primary}</span>
        {orig && <span className="text-xs text-slate-400 line-through">{orig.primary}</span>}
      </div>
      <span className="text-xs text-slate-500">{current.secondary}</span>
    </div>
  );
}
