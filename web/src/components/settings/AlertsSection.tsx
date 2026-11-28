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
    <section className="space-y-3 rounded-xl border border-zinc-200/90 bg-white p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
        <Bell className="h-4 w-4 text-teal-700" />
        Price &amp; Stock Alerts ({alerts?.length ?? 0})
      </h2>
      {!alerts?.length ? (
        <p className="text-xs text-zinc-500">No active alerts. Open any product page to watch for price drops.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {alerts.map((a) => {
            const thumb = a.product.media?.[0]?.media.url;
            const isPaused = a.status === 'PAUSED';
            return (
              <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Link
                    to={`/products/${a.product.slug}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50"
                  >
                    {thumb ? (
                      <img src={thumb} alt={a.product.nameEn} className="h-full w-full object-cover" />
                    ) : (
                      <Tag className="h-4 w-4 text-zinc-300" />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link to={`/products/${a.product.slug}`} className="block truncate font-medium text-zinc-900 hover:text-teal-700">
                      {a.product.nameEn}
                    </Link>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                      <span>{a.type.replace('_', ' ')}</span>
                      <span>·</span>
                      <span className={isPaused ? 'text-amber-700' : 'text-teal-700 font-medium'}>{a.status}</span>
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
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
                      aria-label={isPaused ? 'Resume alert' : 'Pause alert'}
                      title={isPaused ? 'Resume alert' : 'Pause alert'}
                    >
                      {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(a.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete alert"
                  >
                    <Trash2 className="h-4 w-4" />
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
