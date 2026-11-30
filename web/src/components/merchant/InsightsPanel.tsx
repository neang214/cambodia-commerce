import type { ReactNode } from 'react';
import { BarChart3, Eye, MessageSquare, TrendingUp } from 'lucide-react';
import { formatUsd } from '../../lib/format';
import type { MerchantInsights } from '../../types/api';

interface InsightsPanelProps {
  insights: MerchantInsights;
}

interface KpiCardProps {
  icon: ReactNode;
  label: string;
  value: number;
  valueClassName: string;
}

function KpiCard({ icon, label, value, valueClassName }: KpiCardProps) {
  return (
    <div className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 p-3 sm:p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className={`tabular mt-1 truncate text-xl font-medium sm:text-2xl ${valueClassName}`}>{value}</div>
    </div>
  );
}

export function InsightsPanel({ insights }: InsightsPanelProps) {
  const totalViews = insights.daily.reduce((s, d) => s + d.views, 0);
  const totalShares = insights.daily.reduce((s, d) => s + d.chatShares, 0);
  const aboveMarketCount = insights.aboveMarket.length;

  return (
    <section className="min-w-0 space-y-4 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-medium text-[var(--text-primary)] sm:text-lg">
          <BarChart3 className="h-4 w-4 shrink-0 text-[var(--accent-ink)]" strokeWidth={1.5} />
          <span className="truncate">7-day insights (since {insights.since})</span>
        </h2>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <KpiCard
          icon={<Eye className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />}
          label="Views"
          value={totalViews}
          valueClassName="text-[var(--text-primary)]"
        />
        <KpiCard
          icon={<MessageSquare className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />}
          label="Chat shares"
          value={totalShares}
          valueClassName="text-[var(--text-primary)]"
        />
        <KpiCard
          icon={<TrendingUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />}
          label="Above market"
          value={aboveMarketCount}
          valueClassName="text-amber-600 dark:text-amber-400"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 p-4">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">Top listings</h3>
          {!insights.topListings.length ? (
            <p className="mt-2 text-xs text-[var(--text-muted)]">No views recorded yet</p>
          ) : (
            <ul className="mt-2.5 space-y-2 text-sm">
              {insights.topListings.slice(0, 6).map((item) => (
                <li key={item.listingId} className="flex min-w-0 items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]" title={item.nameEn}>
                    {item.nameEn}
                  </span>
                  <span className="tabular shrink-0 whitespace-nowrap text-xs font-medium text-[var(--text-muted)]">
                    {item.views} views
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 p-4">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">Priced above market</h3>
          {!insights.aboveMarket.length ? (
            <p className="mt-2 text-xs text-[var(--text-muted)]">All your active listings are competitively priced</p>
          ) : (
            <ul className="mt-2.5 space-y-2 text-sm">
              {insights.aboveMarket.slice(0, 6).map((item) => (
                <li key={item.listingId} className="flex min-w-0 items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]" title={item.nameEn}>
                    {item.nameEn}
                  </span>
                  <span className="tabular shrink-0 whitespace-nowrap rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    {formatUsd(item.priceUsd)} vs {formatUsd(item.marketLowUsd)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
