import { Plus } from 'lucide-react';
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
  ['branches', 'Branches'],
  ['promotions', 'Promotions'],
  ['team', 'Team'],
  ['verification', 'Verify'],
  ['new', '+ Business'],
] as const;

export function MerchantHeader({ tab, onTabChange, merchants, activeMerchantId, onSelectMerchant }: MerchantHeaderProps) {
  return (
    <div className="space-y-4 border-b border-zinc-200 pb-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight text-zinc-900">Merchant Center</h1>
            <p className="mt-1 truncate text-xs text-zinc-500 sm:text-sm">Manage shops, live prices, stock, and 7-day activity.</p>
          </div>
          <button
            type="button"
            onClick={() => onTabChange('new')}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 sm:hidden"
          >
            <Plus className="h-3.5 w-3.5" />
            Business
          </button>
        </div>

        <div className="no-scrollbar flex max-w-full overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 text-xs font-medium">
          {TABS.map(([tKey, label]) => (
            <button
              key={tKey}
              type="button"
              onClick={() => onTabChange(tKey)}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 transition-colors ${
                tab === tKey ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!!merchants?.length && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {merchants.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMerchant(m.id)}
              className={`flex min-w-0 items-center justify-between gap-2 rounded-lg border p-3 text-left transition-colors ${
                m.id === activeMerchantId ? 'border-teal-700 bg-white' : 'border-zinc-200 bg-white/70 hover:border-zinc-300 hover:bg-white'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-zinc-900">{m.businessName}</div>
                <div className="truncate text-[11px] text-zinc-500">{m.verificationTier.replace(/_/g, ' ')}</div>
              </div>
              <span className="tabular shrink-0 rounded-sm bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500">{m.status}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
