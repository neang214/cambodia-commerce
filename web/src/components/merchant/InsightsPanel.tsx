import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Eye, MessageSquare, Search, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatUsd } from '../../lib/format';
import { localizedName, t, tf } from '../../lib/i18n';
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
  hint?: string;
  value: number;
  valueClassName: string;
}

function KpiCard({ icon, label, hint, value, valueClassName }: KpiCardProps) {
  return (
    <div title={hint} className="min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 sm:p-4">
      <div className="flex items-start gap-1.5 text-[11px] font-medium leading-snug text-[var(--text-muted)] sm:text-xs">
        {icon}
        <span className="min-w-0">{label}</span>
      </div>
      <div className={`tabular mt-1 text-xl font-medium sm:text-2xl ${valueClassName}`}>{value}</div>
    </div>
  );
}

const card = 'min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4';

export function InsightsPanel({ insights, days = 7, onDaysChange, branchId = '', onBranchChange, branches }: InsightsPanelProps) {
  const { locale } = useAuth();
  const totalViews = insights.daily.reduce((s, d) => s + d.views, 0);
  const totalShares = insights.daily.reduce((s, d) => s + d.chatShares, 0);
  const maxDailyViews = Math.max(0, ...insights.daily.map((d) => d.views));
  // With a month of bars, label only every 5th day and skip the number on top so nothing overlaps.
  const showValues = insights.daily.length <= 7;
  const labelEvery = insights.daily.length <= 7 ? 1 : 5;
  const shortDate = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-medium text-[var(--text-primary)] sm:text-lg">
            <BarChart3 className="h-4 w-4 shrink-0 text-[var(--accent-ink)]" strokeWidth={1.5} />
            {t(locale, 'ins_title')}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">{tf(locale, 'ins_lastDays', { n: days })}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {branches && branches.length > 1 && onBranchChange && (
            <select
              aria-label={t(locale, 'ins_branchAria')}
              value={branchId}
              onChange={(e) => onBranchChange(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 font-medium text-[var(--text-primary)]"
            >
              <option value="">{t(locale, 'ins_allBranches')}</option>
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
                  {tf(locale, 'ins_daysShort', { n: d })}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <KpiCard
          icon={<Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />}
          label={t(locale, 'ins_views')}
          value={totalViews}
          valueClassName="text-[var(--text-primary)]"
        />
        <KpiCard
          icon={<MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />}
          label={t(locale, 'ins_sharedChat')}
          hint={t(locale, 'ins_sharedChatHint')}
          value={totalShares}
          valueClassName="text-[var(--text-primary)]"
        />
        <KpiCard
          icon={<TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />}
          label={t(locale, 'ins_aboveKpi')}
          value={insights.aboveMarket.length}
          valueClassName="text-amber-600 dark:text-amber-400"
        />
      </div>

      {/* Actions first: what shoppers wanted and could not find, and where prices are too high. */}
      <div className={card}>
        <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
          <Search className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.75} />
          {t(locale, 'ins_unmet')}
        </div>
        {!insights.unmetSearches.length ? (
          <p className="mt-2 text-xs text-[var(--text-muted)]">{t(locale, 'ins_noUnmet')}</p>
        ) : (
          <>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{t(locale, 'ins_unmetHint')}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {insights.unmetSearches.map((item) => (
                <span
                  key={item.query}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1 text-xs text-[var(--text-primary)]"
                >
                  <span>&ldquo;{item.query}&rdquo;</span>
                  <span className="tabular text-[11px] font-medium text-[var(--accent-ink)]">
                    {tf(locale, 'ins_shoppers', { n: item.visitors })}
                  </span>
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      <div className={card}>
        <h3 className="text-sm font-medium text-[var(--text-primary)]">{t(locale, 'ins_above')}</h3>
        {!insights.aboveMarket.length ? (
          <p className="mt-2 text-xs text-[var(--text-muted)]">{t(locale, 'ins_allCompetitive')}</p>
        ) : (
          <ul className="mt-2.5 divide-y divide-[var(--border-hairline)] text-sm">
            {insights.aboveMarket.slice(0, 6).map((item) => (
              <li
                key={item.listingId}
                className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0"
              >
                <span className="min-w-0 flex-1 basis-40 truncate text-[var(--text-primary)]" title={item.nameEn}>
                  {localizedName(locale, item.nameEn, item.nameKm)}
                </span>
                <span className="tabular shrink-0 whitespace-nowrap rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  {tf(locale, 'ins_vsMarket', { mine: formatUsd(item.priceUsd), low: formatUsd(item.marketLowUsd) })}
                </span>
                <Link
                  to="/merchant/listings"
                  className="shrink-0 text-xs font-medium text-[var(--accent-ink)] underline underline-offset-4"
                >
                  {t(locale, 'ins_editPrice')}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-1 text-sm">
          <h3 className="font-medium text-[var(--text-primary)]">{t(locale, 'ins_trend')}</h3>
          {maxDailyViews > 0 && (
            <span className="tabular text-xs text-[var(--text-muted)]">{tf(locale, 'ins_peak', { n: maxDailyViews })}</span>
          )}
        </div>
        {maxDailyViews === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">{t(locale, 'ins_noTrend')}</p>
        ) : (
          <div className="flex items-end gap-1 sm:gap-1.5">
            {insights.daily.map((d, i) => (
              <div
                key={d.date}
                className="flex min-w-0 flex-1 flex-col items-center gap-1"
                title={tf(locale, 'ins_barTip', { date: d.date, views: d.views, shares: d.chatShares })}
              >
                {showValues && <span className="tabular text-[10px] text-[var(--text-muted)]">{d.views}</span>}
                <div className="flex h-20 w-full items-end">
                  {/* A day with no views is drawn as a thin grey line, never as a bar that looks like views. */}
                  <div
                    style={{ height: d.views === 0 ? '2px' : `${Math.max(4, Math.round((d.views / maxDailyViews) * 100))}%` }}
                    className={`w-full rounded-t ${d.views === 0 ? 'bg-[var(--border-hairline)]' : 'bg-[#1A73E8]/85'}`}
                  />
                </div>
                <span className="tabular h-3 text-[10px] text-[var(--text-muted)]">{i % labelEvery === 0 ? shortDate(d.date) : ''}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={card}>
        <h3 className="text-sm font-medium text-[var(--text-primary)]">{t(locale, 'ins_top')}</h3>
        {!insights.topListings.length ? (
          <p className="mt-2 text-xs text-[var(--text-muted)]">{t(locale, 'ins_noViews')}</p>
        ) : (
          <ul className="mt-2.5 divide-y divide-[var(--border-hairline)] text-sm">
            {insights.topListings.slice(0, 6).map((item) => (
              <li key={item.listingId} className="flex min-w-0 items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]" title={item.nameEn}>
                  {localizedName(locale, item.nameEn, item.nameKm)}
                </span>
                <span className="tabular shrink-0 whitespace-nowrap text-xs font-medium text-[var(--text-muted)]">
                  {tf(locale, 'ins_viewsN', { n: item.views })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
