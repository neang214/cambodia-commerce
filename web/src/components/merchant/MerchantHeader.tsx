import type { MerchantTab } from '../../hooks/useMerchantCenter';
import type { MerchantAccount } from '../../types/api';

interface MerchantHeaderProps {
  tab: MerchantTab;
  onTabChange: (tab: MerchantTab) => void;
  merchants: MerchantAccount[] | undefined;
  activeMerchantId: string;
  onSelectMerchant: (id: string) => void;
}

const TABS = [
  ['insights', 'Insights'],
  ['listings', 'Prices & Stock'],
  ['new', 'New Business'],
] as const;

export function MerchantHeader({ tab, onTabChange, merchants, activeMerchantId, onSelectMerchant }: MerchantHeaderProps) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">Merchant Center</h1>
          <p className="truncate text-xs text-slate-500 sm:text-sm">Manage your shops, live prices, stock, and 7-day insights.</p>
        </div>

        <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
          {TABS.map(([tKey, label]) => (
            <button
              key={tKey}
              type="button"
              onClick={() => onTabChange(tKey)}
              className={`rounded-lg px-3 py-1.5 transition ${
                tab === tKey ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Business cards */}
      {!!merchants?.length && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {merchants.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMerchant(m.id)}
              className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                m.id === activeMerchantId
                  ? 'border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-200'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-slate-900">{m.businessName}</div>
                <div className="truncate text-[11px] text-slate-500">{m.verificationTier.replace(/_/g, ' ')}</div>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">{m.status}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
