import { Link } from 'react-router-dom';
import { Bell, Trash2 } from 'lucide-react';
import type { StockAlertItem } from '../../types/api';

interface AlertsSectionProps {
  alerts: StockAlertItem[] | undefined;
  onDelete: (id: string) => void;
}

export function AlertsSection({ alerts, onDelete }: AlertsSectionProps) {
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
        <Bell className="h-4 w-4 text-emerald-600" />
        Price &amp; Stock Alerts ({alerts?.length ?? 0})
      </h2>
      {!alerts?.length ? (
        <p className="text-xs text-slate-500">No active alerts. Open any product page to watch for price drops.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {alerts.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <Link to={`/products/${a.product.slug}`} className="block truncate font-medium text-slate-900 hover:text-emerald-700">
                  {a.product.nameEn}
                </Link>
                <div className="truncate text-xs text-slate-500">
                  {a.type.replace('_', ' ')} · {a.status}
                  {a.targetPriceUsd
                    ? ` · Target $${a.targetPriceUsd}`
                    : a.targetPriceKhr
                      ? ` · Target ${a.targetPriceKhr.toLocaleString()} ៛`
                      : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDelete(a.id)}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Delete alert"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
