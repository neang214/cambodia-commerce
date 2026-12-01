import { Bell, MessageCircle } from 'lucide-react';
import { formatUsd } from '../../lib/format';
import { localizedName, t, tf } from '../../lib/i18n';
import { PriceTag } from '../PriceTag';
import type { Locale, ProductOffer } from '../../types/api';

interface BestPriceCalloutProps {
  locale: Locale;
  cheapest: ProductOffer;
  offerCount: number;
  savingsUsd: number;
  onTrackPriceDrop: () => void;
  onStartChat: (branchId: string) => void;
}

export function BestPriceCallout({ locale, cheapest, offerCount, savingsUsd, onTrackPriceDrop, onStartChat }: BestPriceCalloutProps) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">
            {offerCount === 1 ? t(locale, 'prod_lowestOne') : tf(locale, 'prod_lowestAcross', { n: offerCount })}
          </span>
          {savingsUsd >= 0.05 && (
            <span className="tabular rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-ink)]">
              {tf(locale, 'prod_savePrice', { amt: formatUsd(savingsUsd) })}
            </span>
          )}
        </div>
        <PriceTag
          priceUsd={cheapest.finalPriceUsd}
          priceKhr={cheapest.finalPriceKhr}
          originalUsd={cheapest.priceUsd}
          originalKhr={cheapest.priceKhr}
          size="lg"
        />
        <div className="truncate text-xs text-[var(--text-muted)]">
          {t(locale, 'prod_at')}{' '}
          <span className="font-medium text-[var(--text-primary)]">
            {localizedName(locale, cheapest.branch.name, cheapest.branch.nameKm)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onTrackPriceDrop}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
        >
          <Bell className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
          {t(locale, 'prod_priceAlert')}
        </button>
        <button
          type="button"
          onClick={() => onStartChat(cheapest.branch.id)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1A73E8] px-4 text-xs font-medium text-white transition-colors hover:bg-[#1558D6]"
        >
          <MessageCircle className="h-4 w-4" strokeWidth={1.5} />
          {t(locale, 'startChat')}
        </button>
      </div>
    </div>
  );
}
