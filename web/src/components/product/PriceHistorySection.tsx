import { t } from '../../lib/i18n';
import { PriceHistoryChart } from '../PriceHistoryChart';
import type { Locale, PriceSnapshot } from '../../types/api';

interface PriceHistorySectionProps {
  locale: Locale;
  snapshots: PriceSnapshot[] | undefined;
}

/** Sits below the shop list so the hero stays short and the shops are reached sooner. */
export function PriceHistorySection({ locale, snapshots }: PriceHistorySectionProps) {
  if (!snapshots || snapshots.length === 0) return null;
  return (
    <section className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:p-5">
      <h2 className="text-sm font-medium text-[var(--text-primary)]">{t(locale, 'prod_history')}</h2>
      <PriceHistoryChart snapshots={snapshots} />
    </section>
  );
}
