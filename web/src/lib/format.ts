import type { Currency, StockStatus } from '../types/api';

export function formatUsd(amount: string | number | null | undefined): string {
  if (amount == null) return '—';
  const n = typeof amount === 'string' ? Number(amount) : amount;
  if (Number.isNaN(n)) return '—';
  return `$${n.toFixed(2)}`;
}

export function formatKhr(amount: number | null | undefined): string {
  if (amount == null) return '—';
  return `${Math.round(amount).toLocaleString('en-US')} ៛`;
}

export function formatPrimaryPrice(
  usd: string | number | null | undefined,
  khr: number | null | undefined,
  preferred: Currency,
): { primary: string; secondary: string } {
  const u = formatUsd(usd);
  const k = formatKhr(khr);
  return preferred === 'KHR' ? { primary: k, secondary: u } : { primary: u, secondary: k };
}

export function formatDistance(metres: number | null | undefined): string {
  if (metres == null) return '';
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toFixed(1)} km`;
}

export function formatMinuteOfDay(minute: number): string {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function stockLabel(status: StockStatus): { text: string; className: string } {
  switch (status) {
    case 'IN_STOCK':
      return { text: 'In stock', className: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' };
    case 'LOW_STOCK':
      return { text: 'Low stock', className: 'bg-amber-50 text-amber-700 ring-amber-600/20' };
    case 'OUT_OF_STOCK':
      return { text: 'Out of stock', className: 'bg-rose-50 text-rose-700 ring-rose-600/20' };
    case 'PREORDER':
      return { text: 'Preorder', className: 'bg-sky-50 text-sky-700 ring-sky-600/20' };
    default:
      return { text: 'Check shop', className: 'bg-slate-100 text-slate-600 ring-slate-500/20' };
  }
}
