import type { ReactNode } from 'react';
import { BarChart3, Eye, MessageSquare, Search, TrendingUp } from 'lucide-react';
import { formatUsd } from '../../lib/format';
import type { MerchantBranch, MerchantInsights } from '../../types/api';

interface InsightsPanelProps {
  insights: MerchantInsights;
  days?: 7 | 30;
  onDaysChange?: (days: 7 | 30) => void;
  branchId?: string;
  onBranchChange?: (branchId: string) => void;
  branches?: MerchantBranch[];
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

export function InsightsPanel({ insights, days = 7, onDaysChange, branchId = '', onBranchChange, branches }: InsightsPanelProps) {
  const totalViews = insights.daily.reduce((s, d) => s + d.views, 0);
  const totalShares = insights.daily.reduce((s, d) => s + d.chatShares, 0);
  const aboveMarketCount = insights.aboveMarket.length;
  const maxDailyViews = Math.max(1, ...insights.daily.map((d) => d.views));

  return (
    <section className="min-w-0 space-y-4 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-medium text-[var(--text-primary)] sm:text-lg">
          <BarChart3 className="h-4 w-4 shrink-0 text-[var(--accent-ink)]" strokeWidth={1.5} />
          <span className="truncate">
            {days}-day insights (since {insights.since})
          </span>
        </h2>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {branches && branches.length > 1 && onBranchChange && (
            <select
              aria-label="Filter insights by branch"
              value={branchId}
              onChange={(e) => onBranchChange(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 font-medium text-[var(--text-primary)]"
            >
              <option value="">All branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          {onDaysChange && (
            <div className="flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5 font-medium">
              {([7, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onDaysChange(d)}
                  className={`rounded-full px-2.5 py-0.5 transition-colors ${
                    days === d
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          )}
        </div>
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

      {insights.daily.length > 0 && (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 p-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-muted)]">Daily views trend</span>
            <span className="tabular text-[var(--text-muted)]">Peak: {maxDailyViews} views/day</span>
          </div>
          <div className="flex h-20 items-end gap-1.5">
            {insights.daily.map((d) => {
              const pct = Math.max(8, Math.round((d.views / maxDailyViews) * 100));
              return (
                <div
                  key={d.date}
                  className="group flex min-w-0 flex-1 flex-col items-center gap-1"
                  title={`${d.date}: ${d.views} views, ${d.chatShares} shares`}
                >
                  <div className="flex h-16 w-full items-end">
                    <div
                      style={{ height: `${pct}%` }}
                      className="w-full rounded-t bg-[#1A73E8]/85 transition-colors group-hover:bg-[#1A73E8]"
                    />
                  </div>
                  <span className="tabular hidden text-[10px] text-[var(--text-muted)] sm:block">{d.date.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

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

      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 p-4">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
          <Search className="h-3.5 w-3.5 text-[var(--accent-ink)]" strokeWidth={1.75} />
          Unmet local demand in your districts
        </div>
        {!insights.unmetSearches.length ? (
          <p className="mt-2 text-xs text-[var(--text-muted)]">No missed searches recorded in your district yet</p>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {insights.unmetSearches.map((item) => (
              <span
                key={item.query}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 text-xs text-[var(--text-primary)]"
              >
                <span>&ldquo;{item.query}&rdquo;</span>
                <span className="tabular text-[11px] font-medium text-[var(--accent-ink)]">{item.visitors} shoppers</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
