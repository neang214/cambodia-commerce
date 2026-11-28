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
    <div className="min-w-0 rounded-xl bg-slate-50 p-3 sm:p-4">
      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className={`mt-1 truncate text-lg font-bold sm:text-2xl ${valueClassName}`}>{value}</div>
    </div>
  );
}

export function InsightsPanel({ insights }: InsightsPanelProps) {
  const totalViews = insights.daily.reduce((s, d) => s + d.views, 0);
  const totalShares = insights.daily.reduce((s, d) => s + d.chatShares, 0);
  const aboveMarketCount = insights.aboveMarket.length;

  return (
    <section className="min-w-0 space-y-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
          <BarChart3 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span className="truncate">7-Day Insights (since {insights.since})</span>
        </h2>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <KpiCard
          icon={<Eye className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
          label="Views"
          value={totalViews}
          valueClassName="text-slate-900"
        />
        <KpiCard
          icon={<MessageSquare className="h-3.5 w-3.5 shrink-0 text-sky-600" />}
          label="Chat Shares"
          value={totalShares}
          valueClassName="text-slate-900"
        />
        <KpiCard
          icon={<TrendingUp className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
          label="Above Market"
          value={aboveMarketCount}
          valueClassName="text-amber-700"
        />
      </div>

      {/* Insights lists — strictly min-w-0 + overflow-hidden so text truncates cleanly on mobile */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0 overflow-hidden rounded-xl bg-slate-50 p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Top listings</h3>
          {!insights.topListings.length ? (
            <p className="mt-2 text-xs text-slate-500">No views recorded yet.</p>
          ) : (
            <ul className="mt-2.5 space-y-2 text-sm">
              {insights.topListings.slice(0, 6).map((item) => (
                <li key={item.listingId} className="flex min-w-0 items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 truncate text-slate-800" title={item.nameEn}>
                    {item.nameEn}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-xs font-medium text-slate-500">{item.views} views</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 overflow-hidden rounded-xl bg-slate-50 p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Priced above market</h3>
          {!insights.aboveMarket.length ? (
            <p className="mt-2 text-xs text-slate-500">All your active listings are competitively priced.</p>
          ) : (
            <ul className="mt-2.5 space-y-2 text-sm">
              {insights.aboveMarket.slice(0, 6).map((item) => (
                <li key={item.listingId} className="flex min-w-0 items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 truncate text-slate-800" title={item.nameEn}>
                    {item.nameEn}
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-100/80 px-2 py-0.5 text-xs font-semibold text-amber-800">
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
