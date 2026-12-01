import type { Currency, Locale, StockStatus } from '../types/api';
import { t } from './i18n';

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

export function stockLabel(status: StockStatus, locale: Locale = 'EN'): { text: string; className: string } {
  switch (status) {
    case 'IN_STOCK':
      return {
        text: t(locale, 'prod_stockIn'),
        className: 'bg-emerald-600/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
      };
    case 'LOW_STOCK':
      return { text: t(locale, 'prod_stockLow'), className: 'bg-amber-600/10 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300' };
    case 'OUT_OF_STOCK':
      return { text: t(locale, 'prod_stockOut'), className: 'bg-rose-600/10 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300' };
    case 'PREORDER':
      return { text: t(locale, 'prod_stockPre'), className: 'bg-sky-600/10 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300' };
    default:
      return { text: t(locale, 'prod_stockCheck'), className: 'bg-zinc-500/10 text-zinc-700 dark:bg-zinc-400/15 dark:text-zinc-300' };
  }
}
