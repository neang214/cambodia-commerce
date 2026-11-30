import { Link } from 'react-router-dom';
import { Bell, Pause, Play, Tag, Trash2 } from 'lucide-react';
import type { StockAlertItem } from '../../types/api';

interface AlertsSectionProps {
  alerts: StockAlertItem[] | undefined;
  onToggle?: (id: string, next: 'ACTIVE' | 'PAUSED') => void;
  onDelete: (id: string) => void;
}

export function AlertsSection({ alerts, onToggle, onDelete }: AlertsSectionProps) {
  return (
    <section className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
      <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
        <Bell className="h-4 w-4 text-[var(--accent-ink)]" strokeWidth={1.5} />
        Price &amp; stock alerts ({alerts?.length ?? 0})
      </h2>
      {!alerts?.length ? (
        <p className="text-xs text-[var(--text-muted)]">No active alerts. Open any product page to watch for price drops</p>
      ) : (
        <ul className="divide-y divide-[var(--border-hairline)]">
          {alerts.map((a) => {
            const thumb = a.product.media?.[0]?.media.url;
            const isPaused = a.status === 'PAUSED';
            return (
              <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Link
                    to={`/products/${a.product.slug}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)]"
                  >
                    {thumb ? (
                      <img src={thumb} alt={a.product.nameEn} className="h-full w-full object-cover" />
                    ) : (
                      <Tag className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/products/${a.product.slug}`}
                      className="block truncate font-medium text-[var(--text-primary)] hover:text-[var(--accent-ink)]"
                    >
                      {a.product.nameEn}
                    </Link>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <span>{a.type.replace('_', ' ')}</span>
                      <span>·</span>
                      <span className={isPaused ? 'text-amber-600 dark:text-amber-400' : 'font-medium text-[var(--accent-ink)]'}>
                        {a.status}
                      </span>
                      {a.targetPriceUsd ? (
                        <span className="tabular">· Target ${a.targetPriceUsd}</span>
                      ) : a.targetPriceKhr ? (
                        <span className="tabular">· Target {a.targetPriceKhr.toLocaleString()} ៛</span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {onToggle && (a.status === 'ACTIVE' || a.status === 'PAUSED') && (
                    <button
                      type="button"
                      onClick={() => onToggle(a.id, isPaused ? 'ACTIVE' : 'PAUSED')}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                      aria-label={isPaused ? 'Resume alert' : 'Pause alert'}
                      title={isPaused ? 'Resume alert' : 'Pause alert'}
                    >
                      {isPaused ? <Play className="h-4 w-4" strokeWidth={1.5} /> : <Pause className="h-4 w-4" strokeWidth={1.5} />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(a.id)}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                    aria-label="Delete alert"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
